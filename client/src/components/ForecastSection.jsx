import { useState } from 'react';
import {
  dayName,
  formatHourLabel,
  formatTemp,
  formatWind,
  fullDayLabel,
  weatherIcon
} from '../utils/weather';

export default function ForecastSection({ daily = [], forecastNote, timezoneOffset = 0, unit = 'C' }) {
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  if (!daily.length) return null;

  const safeIndex = Math.min(selectedDayIndex, daily.length - 1);
  const selectedDay = daily[safeIndex];

  return (
    <section className="forecast-section" aria-label="5-day forecast">
      <div className="section-heading">
        <div>
          <p className="section-label">PLAN AHEAD · CLICK A DAY TO INSPECT</p>
          <h2>5-day forecast</h2>
        </div>
        <span className="forecast-tag">NEXT {daily.length} DAYS</span>
      </div>

      <div className="forecast-list">
        {daily.map((day, index) => {
          const isSelected = index === safeIndex;
          return (
            <button
              type="button"
              className={`forecast-day ${isSelected ? 'selected' : ''}`}
              key={day.date}
              onClick={() => setSelectedDayIndex(index)}
              aria-pressed={isSelected}
            >
              <div className="day">{dayName(day.date, index)}</div>
              <div className="day-icon" aria-hidden="true">{weatherIcon(day.weather_code, day.icon)}</div>
              <div className="day-desc">{day.description}</div>
              <div className="day-rain">☔ {day.precipitation_probability ?? 0}%</div>
              <div className="temps">
                <span>{formatTemp(day.max_temp, unit)}°</span>
                <span className="low">{formatTemp(day.min_temp, unit)}°</span>
              </div>
            </button>
          );
        })}
      </div>

      {selectedDay?.slots?.length > 0 && (
        <div className="day-breakdown">
          <div className="day-breakdown-head">
            <strong>{fullDayLabel(selectedDay.date, safeIndex)}</strong>
            <span className="muted">
              {selectedDay.description} · Peak rain chance {selectedDay.precipitation_probability ?? 0}%
            </span>
          </div>
          <div className="day-slots">
            {selectedDay.slots.map(slot => (
              <div className="day-slot" key={slot.dt}>
                <span className="slot-time">{formatHourLabel(slot.dt, timezoneOffset)}</span>
                <span className="slot-icon" aria-hidden="true">{weatherIcon(slot.weather_code, slot.icon)}</span>
                <strong className="slot-temp">{formatTemp(slot.temp, unit)}°{unit}</strong>
                <span className="slot-meta">☔ {slot.pop}% · 💨 {formatWind(slot.wind_speed, unit)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {forecastNote && <p className="muted">{forecastNote}</p>}
    </section>
  );
}
