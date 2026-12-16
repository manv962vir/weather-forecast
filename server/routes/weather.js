const express = require('express');
const axios = require('axios');
const router = express.Router();

const GEO_URL = 'https://api.openweathermap.org/geo/1.0/direct';
const REVERSE_GEO_URL = 'https://api.openweathermap.org/geo/1.0/reverse';
const CURRENT_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';
const FIND_URL = 'https://api.openweathermap.org/data/2.5/find';
const AIR_POLLUTION_URL = 'https://api.openweathermap.org/data/2.5/air_pollution';

const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000;

function cachedGet(url, params) {
  const key = `${url}?${new URLSearchParams(params).toString()}`;
  const now = Date.now();
  const found = cache.get(key);
  if (found && found.expires > now) return Promise.resolve(found.data);

  return axios.get(url, { params, timeout: 25000 })
    .then(response => {
      cache.set(key, { data: response.data, expires: now + CACHE_TTL });
      return response.data;
    });
}

function numberOrNull(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(value * 10) / 10 : null;
}

function capitalize(text, fallback = 'Weather conditions unavailable') {
  if (!text || typeof text !== 'string') return fallback;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = deg => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function parseCoords(query) {
  if (query.lat === undefined || query.lon === undefined) return null;
  const lat = Number(query.lat);
  const lon = Number(query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { invalid: true };
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return { invalid: true };
  return { lat, lon };
}

function handleOpenWeatherError(error, res) {
  const status = error.response?.status;
  const providerMessage = error.response?.data?.message;
  // Log the provider status and message, never the API key or full request URL.
  console.error('OpenWeather request failed:', status || error.code || 'network error', providerMessage || error.message);

  if (status === 401) {
    return res.status(502).json({ error: 'OpenWeather rejected the API key. Verify the key configured in the server environment and confirm it is active.' });
  }
  if (status === 429) {
    return res.status(503).json({ error: 'OpenWeather usage limit reached. Please try again later.' });
  }
  if (error.code === 'ECONNABORTED') {
    return res.status(504).json({ error: 'The weather service took too long to respond. Please try again.' });
  }
  return res.status(502).json({ error: 'Could not retrieve weather data. Please try again later.' });
}

function formatHourlySlot(item) {
  const weather = (item.weather || [{}])[0];
  return {
    dt: item.dt,
    temp: numberOrNull(item.main?.temp),
    feels_like: numberOrNull(item.main?.feels_like),
    humidity: item.main?.humidity ?? null,
    wind_speed: numberOrNull((item.wind?.speed || 0) * 3.6),
    pop: typeof item.pop === 'number' ? Math.round(item.pop * 100) : 0,
    weather_code: weather.id ?? null,
    description: capitalize(weather.description),
    icon: weather.icon ?? null
  };
}

function formatAirQuality(airData) {
  const entry = airData?.list?.[0];
  if (!entry) return null;
  const c = entry.components || {};
  return {
    aqi: entry.main?.aqi ?? null,
    components: {
      pm2_5: numberOrNull(c.pm2_5),
      pm10: numberOrNull(c.pm10),
      no2: numberOrNull(c.no2),
      o3: numberOrNull(c.o3),
      so2: numberOrNull(c.so2),
      co: numberOrNull(c.co)
    }
  };
}

router.get('/suggest', async (req, res) => {
  const query = String(req.query.q || '').trim();
  const apiKey = process.env.OPENWEATHER_API_KEY;

  if (query.length < 2) return res.json({ suggestions: [] });
  if (query.length > 80) return res.status(400).json({ error: 'Search query is too long.' });
  if (!apiKey) return res.status(503).json({ error: 'Weather service is not configured.' });

  try {
    const locations = await cachedGet(GEO_URL, { q: query, limit: 5, appid: apiKey });
    const seen = new Set();
    const suggestions = [];
    for (const loc of locations) {
      const label = [loc.name, loc.state, loc.country].filter(Boolean).join('|').toLowerCase();
      if (seen.has(label)) continue;
      seen.add(label);
      suggestions.push({
        name: loc.name,
        state: loc.state || null,
        country: loc.country || null,
        lat: loc.lat,
        lon: loc.lon
      });
    }
    res.json({ suggestions });
  } catch (error) {
    handleOpenWeatherError(error, res);
  }
});

router.get('/nearby', async (req, res) => {
  const coords = parseCoords(req.query);
  const exclude = String(req.query.exclude || '').trim().toLowerCase();
  const apiKey = process.env.OPENWEATHER_API_KEY;

  if (!coords || coords.invalid) {
    return res.status(400).json({ error: 'Valid lat and lon coordinates are required.' });
  }
  if (!apiKey) {
    return res.status(503).json({ error: 'Weather service is not configured.' });
  }

  try {
    const findData = await cachedGet(FIND_URL, {
      lat: coords.lat,
      lon: coords.lon,
      cnt: 14,
      units: 'metric',
      appid: apiKey
    });

    const seen = new Set();
    const cities = [];
    for (const item of (findData.list || [])) {
      const name = (item.name || '').trim();
      if (!name) continue;
      const key = `${name.toLowerCase()}|${item.sys?.country || ''}`;
      if (seen.has(key)) continue;

      const itemLat = item.coord?.lat;
      const itemLon = item.coord?.lon;
      if (typeof itemLat !== 'number' || typeof itemLon !== 'number') continue;

      const distanceKm = haversineKm(coords.lat, coords.lon, itemLat, itemLon);
      if (exclude && name.toLowerCase() === exclude && distanceKm < 15) continue;
      if (distanceKm < 2) continue;

      seen.add(key);
      const weather = (item.weather || [{}])[0];
      cities.push({
        id: item.id,
        name,
        country: item.sys?.country || null,
        lat: itemLat,
        lon: itemLon,
        distance_km: distanceKm,
        temperature: numberOrNull(item.main?.temp),
        feels_like: numberOrNull(item.main?.feels_like),
        humidity: item.main?.humidity ?? null,
        wind_speed: numberOrNull((item.wind?.speed || 0) * 3.6),
        weather_code: weather.id ?? null,
        description: capitalize(weather.description),
        icon: weather.icon ?? null
      });
    }

    cities.sort((a, b) => a.distance_km - b.distance_km);
    res.json({
      center: { lat: coords.lat, lon: coords.lon },
      cities: cities.slice(0, 6)
    });
  } catch (error) {
    handleOpenWeatherError(error, res);
  }
});

router.get('/', async (req, res) => {
  const coords = parseCoords(req.query);
  const city = String(req.query.city || '').trim();
  const apiKey = process.env.OPENWEATHER_API_KEY;

  if (coords?.invalid) {
    return res.status(400).json({ error: 'Invalid location coordinates.' });
  }
  if (!coords) {
    if (!city) return res.status(400).json({ error: 'Please enter a city name.' });
    if (city.length > 80) return res.status(400).json({ error: 'City name is too long.' });
  }
  if (!apiKey) {
    console.error('OPENWEATHER_API_KEY is not configured.');
    return res.status(503).json({ error: 'Weather service is not configured. Add OPENWEATHER_API_KEY to the server environment.' });
  }

  try {
    let place;
    if (coords) {
      const reversed = await cachedGet(REVERSE_GEO_URL, {
        lat: coords.lat,
        lon: coords.lon,
        limit: 1,
        appid: apiKey
      }).catch(() => []);
      place = reversed[0] || { lat: coords.lat, lon: coords.lon, name: null, state: null, country: null };
    } else {
      const locations = await cachedGet(GEO_URL, { q: city, limit: 1, appid: apiKey });
      if (!locations.length) {
        return res.status(404).json({ error: `We could not find "${city}". Check the spelling and try again.` });
      }
      place = locations[0];
    }

    const common = { lat: place.lat, lon: place.lon, units: 'metric', appid: apiKey };

    const [currentData, forecastData, airResult] = await Promise.all([
      cachedGet(CURRENT_URL, common),
      cachedGet(FORECAST_URL, common),
      cachedGet(AIR_POLLUTION_URL, { lat: place.lat, lon: place.lon, appid: apiKey })
        .then(data => ({ status: 'fulfilled', value: data }))
        .catch(() => ({ status: 'rejected' }))
    ]);

    const currentWeather = (currentData.weather || [{}])[0];
    const main = currentData.main || {};
    const wind = currentData.wind || {};
    const rain = currentData.rain || {};
    const current = {
      temperature: numberOrNull(main.temp),
      feels_like: numberOrNull(main.feels_like),
      temp_min: numberOrNull(main.temp_min),
      temp_max: numberOrNull(main.temp_max),
      humidity: main.humidity ?? null,
      pressure: main.pressure ?? null,
      visibility: typeof currentData.visibility === 'number' ? numberOrNull(currentData.visibility / 1000) : null,
      clouds: currentData.clouds?.all ?? null,
      wind_speed: numberOrNull((wind.speed || 0) * 3.6),
      wind_deg: wind.deg ?? null,
      precipitation: numberOrNull(rain['1h'] ?? rain['3h'] ?? 0),
      weather_code: currentWeather.id ?? null,
      description: capitalize(currentWeather.description),
      icon: currentWeather.icon ?? null,
      sunrise: currentData.sys?.sunrise ?? null,
      sunset: currentData.sys?.sunset ?? null
    };

    const timezoneOffset = forecastData.city?.timezone ?? currentData.timezone ?? 0;
    const forecastList = forecastData.list || [];
    const hourly = forecastList.slice(0, 8).map(formatHourlySlot);

    // Group OpenWeather's 3-hour forecast records into local calendar days.
    const groups = new Map();
    for (const item of forecastList) {
      const date = new Date((item.dt + timezoneOffset) * 1000).toISOString().slice(0, 10);
      if (!groups.has(date)) groups.set(date, []);
      groups.get(date).push(item);
    }

    const daily = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, entries]) => {
      const temps = entries.map(x => x.main?.temp).filter(x => typeof x === 'number');
      const representative = entries.reduce((best, item) => {
        const hour = new Date((item.dt + timezoneOffset) * 1000).getUTCHours();
        const bestHour = new Date((best.dt + timezoneOffset) * 1000).getUTCHours();
        return Math.abs(hour - 12) < Math.abs(bestHour - 12) ? item : best;
      }, entries[0]);
      const weather = (representative.weather || [{}])[0];
      const pops = entries.map(x => x.pop).filter(x => typeof x === 'number');
      return {
        date,
        weather_code: weather.id ?? null,
        description: capitalize(weather.description),
        icon: weather.icon ?? null,
        max_temp: temps.length ? numberOrNull(Math.max(...temps)) : null,
        min_temp: temps.length ? numberOrNull(Math.min(...temps)) : null,
        precipitation_probability: pops.length ? Math.round(Math.max(...pops) * 100) : 0,
        slots: entries.map(formatHourlySlot)
      };
    });

    res.json({
      location: {
        name: place.name || currentData.name || city || 'Current location',
        admin1: place.state || null,
        country: place.country || currentData.sys?.country || null,
        lat: place.lat,
        lon: place.lon,
        timezone_offset: timezoneOffset
      },
      current,
      air_quality: airResult.status === 'fulfilled' ? formatAirQuality(airResult.value) : null,
      hourly,
      daily,
      units: { temperature: '°C', wind_speed: 'km/h' },
      updated: new Date((currentData.dt || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      forecast_note: 'OpenWeather standard forecast provides up to five days in 3-hour intervals. Daily highs and lows are calculated from those intervals.'
    });
  } catch (error) {
    handleOpenWeatherError(error, res);
  }
});

module.exports = router;
