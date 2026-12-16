export function weatherIcon(code, icon) {
  if (icon?.endsWith('n')) {
    if (code === 800) return '🌙';
    if ([801, 802].includes(code)) return '☁️';
  }
  if (code === 800) return '☀️';
  if ([801, 802].includes(code)) return '🌤️';
  if ([803, 804].includes(code)) return '☁️';
  if ([701, 711, 721, 731, 741, 751, 761, 762, 771, 781].includes(code)) return '🌫️';
  if ([300, 301, 302, 310, 311, 312, 313, 314, 321, 500, 501, 502, 503, 504, 511, 520, 521, 522, 531].includes(code)) return '🌧️';
  if ([600, 601, 602, 611, 612, 613, 615, 616, 620, 621, 622].includes(code)) return '❄️';
  if ([200, 201, 202, 210, 211, 212, 221, 230, 231, 232].includes(code)) return '⛈️';
  return '🌡️';
}

export function convertTemp(celsius, unit = 'C') {
  if (celsius === null || celsius === undefined || !Number.isFinite(celsius)) return null;
  return unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
}

export function formatTemp(celsius, unit = 'C') {
  const val = convertTemp(celsius, unit);
  return val === null ? '—' : `${Math.round(val)}`;
}

export function formatWind(kmh, unit = 'C') {
  if (kmh === null || kmh === undefined || !Number.isFinite(kmh)) return '—';
  if (unit === 'F') {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh * 10) / 10} km/h`;
}

export function displayValue(value, suffix = '') {
  return value === null || value === undefined ? '—' : `${Math.round(value * 10) / 10}${suffix}`;
}

export function windCompass(deg) {
  if (typeof deg !== 'number' || !Number.isFinite(deg)) return '';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function dayName(dateString, index) {
  if (index === 0) return 'Today';
  return new Date(`${dateString}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
}

export function fullDayLabel(dateString, index) {
  const date = new Date(`${dateString}T12:00:00`);
  const formatted = date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  return index === 0 ? `Today · ${formatted}` : formatted;
}

export function localClock(timezoneOffset) {
  if (typeof timezoneOffset !== 'number') return 'LOCAL TIME';
  const local = new Date(Date.now() + timezoneOffset * 1000);
  return `${local.toUTCString().slice(17, 22)} LOCAL`;
}

export function formatTime(unix, offset) {
  if (!unix) return '—';
  return new Date((unix + (offset || 0)) * 1000).toISOString().slice(11, 16);
}

export function formatHourLabel(unix, offset) {
  if (!unix) return '—';
  const hours = new Date((unix + (offset || 0)) * 1000).getUTCHours();
  if (hours === 0) return '12 AM';
  if (hours === 12) return '12 PM';
  return hours > 12 ? `${hours - 12} PM` : `${hours} AM`;
}

export function daylightStats(sunrise, sunset) {
  if (!sunrise || !sunset || sunset <= sunrise) {
    return { progress: 50, isDay: true, durationLabel: '—' };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const total = sunset - sunrise;
  const elapsed = nowSec - sunrise;
  const progress = Math.max(0, Math.min(100, Math.round((elapsed / total) * 100)));
  const isDay = nowSec >= sunrise && nowSec <= sunset;
  const hrs = Math.floor(total / 3600);
  const mins = Math.round((total % 3600) / 60);
  return {
    progress,
    isDay,
    durationLabel: `${hrs}h ${mins}m daylight`
  };
}

export function aqiMeta(aqi) {
  const levels = {
    1: { label: 'Good', tone: 'good', tip: 'Air is clean and crisp — ideal for outdoor exercise.' },
    2: { label: 'Fair', tone: 'fair', tip: 'Acceptable air quality for most outdoor activities.' },
    3: { label: 'Moderate', tone: 'moderate', tip: 'Sensitive groups should consider limiting prolonged exertion.' },
    4: { label: 'Poor', tone: 'poor', tip: 'Everyone may experience effects; reduce intense outdoor activity.' },
    5: { label: 'Very Poor', tone: 'very-poor', tip: 'Health alert: stay indoors when possible and keep windows closed.' }
  };
  return levels[aqi] || { label: 'Unavailable', tone: 'neutral', tip: 'Air quality readings are currently unavailable.' };
}

export function weatherMood(code, icon) {
  if (icon?.endsWith('n')) return 'night';
  if (code >= 200 && code < 600) return 'rain';
  if (code >= 600 && code < 700) return 'snow';
  if (code === 800) return 'clear';
  return 'clouds';
}

export function buildWeatherTips(current, hourly = []) {
  if (!current) return [];
  const tips = [];
  const nextRain = hourly.slice(0, 4).some(slot => (slot.pop ?? 0) >= 45);
  if ((current.precipitation ?? 0) > 0 || nextRain || (current.weather_code >= 200 && current.weather_code < 600)) {
    tips.push({ icon: '☂️', text: 'Rain likely — carry an umbrella' });
  }
  if ((current.temperature ?? 20) >= 32) {
    tips.push({ icon: '💧', text: 'Warm conditions — stay hydrated' });
  } else if ((current.temperature ?? 20) <= 10) {
    tips.push({ icon: '🧥', text: 'Chilly air — layer up outdoors' });
  }
  if ((current.wind_speed ?? 0) >= 28) {
    tips.push({ icon: '💨', text: 'Breezy winds — secure light items' });
  }
  if ((current.humidity ?? 0) >= 80) {
    tips.push({ icon: '🌫️', text: 'High humidity — feels muggier' });
  }
  if (!tips.length) {
    tips.push({ icon: '✨', text: 'Pleasant conditions for stepping out' });
  }
  return tips.slice(0, 3);
}
