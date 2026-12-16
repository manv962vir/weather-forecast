import { useCallback, useEffect, useState } from 'react';
import ForecastSection from './components/ForecastSection';
import HourlyChart from './components/HourlyChart';
import NearbyCities from './components/NearbyCities';
import SearchBar from './components/SearchBar';
import {
  buildWeatherTips,
  displayValue,
  formatTemp,
  formatTime,
  formatWind,
  localClock,
  weatherIcon,
  weatherMood
} from './utils/weather';

const STORAGE_KEYS = {
  UNIT: 'skycast_unit',
  SAVED: 'skycast_saved_cities',
  RECENT: 'skycast_recent_cities'
};

function readStoredList(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [city, setCity] = useState('Chandigarh');
  const [weather, setWeather] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);

  const [unit, setUnit] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.UNIT) === 'F' ? 'F' : 'C';
    } catch {
      return 'C';
    }
  });
  const [savedCities, setSavedCities] = useState(() => readStoredList(STORAGE_KEYS.SAVED));
  const [recentCities, setRecentCities] = useState(() => readStoredList(STORAGE_KEYS.RECENT));

  const [nearbyCities, setNearbyCities] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [anchorMode, setAnchorMode] = useState('city');

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.UNIT, unit); } catch {}
  }, [unit]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedCities)); } catch {}
  }, [savedCities]);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(recentCities)); } catch {}
  }, [recentCities]);

  const recordRecent = useCallback(name => {
    if (!name) return;
    setRecentCities(prev => [
      name,
      ...prev.filter(item => item.toLowerCase() !== name.toLowerCase())
    ].slice(0, 5));
  }, []);

  const fetchNearby = useCallback(async (lat, lon, excludeName = '') => {
    if (typeof lat !== 'number' || typeof lon !== 'number') return;
    setNearbyLoading(true);
    setNearbyError('');
    try {
      const params = new URLSearchParams({
        lat: String(lat),
        lon: String(lon),
        exclude: excludeName || ''
      });
      const response = await fetch(`/api/weather/nearby?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load nearby cities.');
      setNearbyCities(data.cities || []);
    } catch (error) {
      setNearbyError(error.message || 'Unable to load nearby cities right now.');
    } finally {
      setNearbyLoading(false);
    }
  }, []);

  const loadWeatherByUrl = useCallback(async (url, { updateInput = true } = {}) => {
    setMessage('');
    setLoading(true);
    try {
      const response = await fetch(url);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load weather.');
      setWeather(data);
      if (updateInput && data.location?.name) {
        setCity(data.location.name);
      }
      if (data.location?.name) {
        recordRecent(data.location.name);
      }
    } catch (error) {
      setMessage(error.message || 'Unable to load weather. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [recordRecent]);

  function searchWeather(event) {
    event?.preventDefault();
    const query = city.trim();
    if (!query) {
      setMessage('Please enter a city name first.');
      return;
    }
    loadWeatherByUrl(`/api/weather?city=${encodeURIComponent(query)}`);
  }

  function handleSelectSuggestion(item) {
    setCity(item.name);
    loadWeatherByUrl(`/api/weather?lat=${item.lat}&lon=${item.lon}`);
  }

  function handleSelectQuickCity(name) {
    setCity(name);
    loadWeatherByUrl(`/api/weather?city=${encodeURIComponent(name)}`);
  }

  function handleSelectNearbyCity(item) {
    setCity(item.name);
    loadWeatherByUrl(`/api/weather?lat=${item.lat}&lon=${item.lon}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setMessage('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setMessage('');
    navigator.geolocation.getCurrentPosition(
      pos => {
        const coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUserCoords(coords);
        setAnchorMode('user');
        setLocating(false);
        loadWeatherByUrl(`/api/weather?lat=${coords.lat}&lon=${coords.lon}`);
      },
      err => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setMessage('Location permission was denied. You can still search any city above.');
        } else {
          setMessage('Unable to detect your location. Please search a city manually.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function toggleSaveCity(name) {
    if (!name) return;
    setSavedCities(prev => {
      const exists = prev.some(item => item.toLowerCase() === name.toLowerCase());
      if (exists) {
        return prev.filter(item => item.toLowerCase() !== name.toLowerCase());
      }
      return [name, ...prev].slice(0, 8);
    });
  }

  function removeSavedCity(name) {
    setSavedCities(prev => prev.filter(item => item.toLowerCase() !== name.toLowerCase()));
  }

  // Initial weather load
  useEffect(() => {
    loadWeatherByUrl(`/api/weather?city=${encodeURIComponent('Chandigarh')}`, { updateInput: false });
  }, [loadWeatherByUrl]);

  // Keep nearby cities weather always up to date when location or anchor mode changes
  useEffect(() => {
    if (anchorMode === 'user' && userCoords) {
      fetchNearby(userCoords.lat, userCoords.lon, weather?.location?.name || '');
    } else if (weather?.location?.lat !== undefined && weather?.location?.lon !== undefined) {
      fetchNearby(weather.location.lat, weather.location.lon, weather.location.name);
    }
  }, [
    anchorMode,
    userCoords,
    weather?.location?.lat,
    weather?.location?.lon,
    weather?.location?.name,
    fetchNearby
  ]);

  const current = weather?.current;
  const location = weather?.location;
  const offset = location?.timezone_offset;
  const isCurrentSaved = Boolean(
    location?.name && savedCities.some(item => item.toLowerCase() === location.name.toLowerCase())
  );
  const tips = buildWeatherTips(current, weather?.hourly);
  const mood = current ? weatherMood(current.weather_code, current.icon) : 'clear';
  const anchorLabel = anchorMode === 'user' && userCoords
    ? 'your current location'
    : (location?.name || 'Chandigarh');

  function handleRefreshNearby() {
    if (anchorMode === 'user' && userCoords) {
      fetchNearby(userCoords.lat, userCoords.lon, location?.name || '');
    } else if (location?.lat !== undefined && location?.lon !== undefined) {
      fetchNearby(location.lat, location.lon, location.name);
    }
  }

  return (
    <div className={`app-bg mood-${mood}`}>
      <div className="page-shell">
        <header className="topbar">
          <a className="brand" href="/" aria-label="SkyCast home">
            <span className="brand-icon">✦</span> skycast
          </a>
          <div className="topbar-right">
            <span className="top-note">WEATHER, MADE SIMPLE</span>
            <div className="unit-toggle" role="group" aria-label="Temperature unit">
              <button
                type="button"
                className={unit === 'C' ? 'active' : ''}
                onClick={() => setUnit('C')}
              >
                °C
              </button>
              <button
                type="button"
                className={unit === 'F' ? 'active' : ''}
                onClick={() => setUnit('F')}
              >
                °F
              </button>
            </div>
          </div>
        </header>

        <main>
          <section className="intro">
            <p className="eyebrow">YOUR DAILY WEATHER COMPANION</p>
            <h1>Find your <span>forecast.</span></h1>
            <p className="subtitle">Clear skies or rainy days, know what’s coming next — plus live weather nearby.</p>

            <SearchBar
              city={city}
              onCityChange={setCity}
              onSearchSubmit={searchWeather}
              onSelectSuggestion={handleSelectSuggestion}
              onUseMyLocation={handleUseMyLocation}
              loading={loading}
              locating={locating}
              savedCities={savedCities}
              recentCities={recentCities}
              activeCityName={location?.name}
              onSelectQuickCity={handleSelectQuickCity}
              onRemoveSavedCity={removeSavedCity}
            />
          </section>

          {message && (
            <div className="message" role="status" aria-live="polite">{message}</div>
          )}

          {weather && current && (
            <section className="weather-content">
              <div className="current-card">
                <div className="current-top">
                  <div>
                    <p className="section-label">CURRENT WEATHER</p>
                    <div className="city-title-row">
                      <h2>{location.name || 'Unknown location'}</h2>
                      <button
                        type="button"
                        className={`save-city-btn ${isCurrentSaved ? 'saved' : ''}`}
                        onClick={() => toggleSaveCity(location.name)}
                        aria-pressed={isCurrentSaved}
                        title={isCurrentSaved ? 'Remove from saved cities' : 'Pin city to quick bar'}
                      >
                        {isCurrentSaved ? '★ Saved' : '☆ Save'}
                      </button>
                    </div>
                    <p className="muted">
                      {[location.admin1, location.country].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <div className="current-badges">
                    <div className="date-pill">{localClock(offset)}</div>
                    <button
                      type="button"
                      className="refresh-pill"
                      onClick={() => loadWeatherByUrl(`/api/weather?lat=${location.lat}&lon=${location.lon}`, { updateInput: false })}
                      disabled={loading}
                      title="Refresh current weather"
                    >
                      ↻ Refresh
                    </button>
                  </div>
                </div>

                <div className="current-main">
                  <div className="temperature-wrap">
                    <div className="weather-icon" aria-hidden="true">
                      {weatherIcon(current.weather_code, current.icon)}
                    </div>
                    <div>
                      <div className="temperature">
                        <span>{formatTemp(current.temperature, unit)}</span>
                        <sup>°{unit}</sup>
                      </div>
                      <p className="weather-description">{current.description}</p>
                    </div>
                  </div>
                  <div className="feels-block">
                    <span className="muted">FEELS LIKE</span>
                    <strong>{formatTemp(current.feels_like, unit)}°{unit}</strong>
                    {current.temp_min !== null && current.temp_max !== null && (
                      <small className="range-note">
                        H {formatTemp(current.temp_max, unit)}° · L {formatTemp(current.temp_min, unit)}°
                      </small>
                    )}
                  </div>
                </div>

                {tips.length > 0 && (
                  <div className="tips-strip" aria-label="Weather tips">
                    {tips.map(tip => (
                      <span className="tip-pill" key={tip.text}>
                        <span aria-hidden="true">{tip.icon}</span> {tip.text}
                      </span>
                    ))}
                  </div>
                )}

                <div className="details-grid">
                  <div className="detail-item">
                    <span className="detail-icon">◉</span>
                    <div><small>HUMIDITY</small><strong>{displayValue(current.humidity, '%')}</strong></div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-icon">≋</span>
                    <div><small>WIND SPEED</small><strong>{formatWind(current.wind_speed, unit)}</strong></div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-icon">☂</span>
                    <div><small>PRECIPITATION</small><strong>{displayValue(current.precipitation, ' mm')}</strong></div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-icon">🌅</span>
                    <div><small>SUNRISE</small><strong>{formatTime(current.sunrise, offset)}</strong></div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-icon">🌇</span>
                    <div><small>SUNSET</small><strong>{formatTime(current.sunset, offset)}</strong></div>
                  </div>
                </div>

                <p className="updated">
                  Weather data by OpenWeather · Updated {weather.updated ? new Date(weather.updated).toLocaleString() : 'recently'}
                </p>
              </div>

              <NearbyCities
                cities={nearbyCities}
                loading={nearbyLoading}
                error={nearbyError}
                anchorLabel={anchorLabel}
                unit={unit}
                activeCityName={location?.name}
                savedCities={savedCities}
                onSelectCity={handleSelectNearbyCity}
                onToggleSaveCity={toggleSaveCity}
                onRefresh={handleRefreshNearby}
                hasUserCoords={Boolean(userCoords)}
                anchorMode={anchorMode}
                onToggleAnchorMode={setAnchorMode}
              />

              <HourlyChart
                hourly={weather.hourly}
                timezoneOffset={offset}
                unit={unit}
              />

              <ForecastSection
                daily={weather.daily}
                forecastNote={weather.forecast_note}
                timezoneOffset={offset}
                unit={unit}
              />
            </section>
          )}

          {!weather && !loading && (
            <section className="welcome-card">
              <div className="welcome-art">☁</div>
              <h2>Your forecast starts here</h2>
              <p>Search for a city or tap Near me to see current weather, nearby cities, and the 5-day outlook.</p>
            </section>
          )}
        </main>

        <footer>
          <span>© 2026 SkyCast</span>
          <span>Weather data by <a href="https://openweathermap.org/" target="_blank" rel="noreferrer">OpenWeather</a></span>
          <span>GitHub: <a href="https://github.com/manv962vir" target="_blank" rel="noreferrer">manv962vir</a></span>
        </footer>
      </div>
    </div>
  );
}
