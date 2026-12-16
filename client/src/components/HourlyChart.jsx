import { useState } from 'react';
import {
  convertTemp,
  formatHourLabel,
  formatTemp,
  formatWind,
  weatherIcon
} from '../utils/weather';

export default function HourlyChart({ hourly = [], timezoneOffset = 0, unit = 'C' }) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (!hourly.length) return null;

  const safeIdx = Math.min(selectedIdx, hourly.length - 1);
  const activeSlot = hourly[safeIdx];

  const temps = hourly.map(slot => convertTemp(slot.temp, unit)).filter(v => v !== null);
  const minT = temps.length ? Math.min(...temps) : 0;
  const maxT = temps.length ? Math.max(...temps) : 1;
  const span = Math.max(1, maxT - minT);

  const width = 680;
  const height = 148;
  const padX = 28;
  const padTop = 26;
  const padBottom = 26;
  const usableW = width - padX * 2;
  const usableH = height - padTop - padBottom;

  const points = hourly.map((slot, index) => {
    const val = convertTemp(slot.temp, unit) ?? minT;
    const x = hourly.length === 1 ? width / 2 : padX + (index / (hourly.length - 1)) * usableW;
    const y = padTop + (1 - (val - minT) / span) * usableH;
    return { x, y, slot, index };
  });

  const linePath = points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padBottom + 10).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padBottom + 10).toFixed(1)} Z`;

  return (
    <section className="hourly-section" aria-label="Next 24 hours forecast">
      <div className="section-heading">
        <div>
          <p className="section-label">TIMELINE · NEXT 24 HOURS</p>
          <h2>Hourly outlook</h2>
        </div>
        <div className="hourly-highlight-pill">
          <span>{formatHourLabel(activeSlot.dt, timezoneOffset)}</span>
          <strong>{formatTemp(activeSlot.temp, unit)}°{unit}</strong>
          <span>· ☔ {activeSlot.pop}%</span>
          <span>· 💨 {formatWind(activeSlot.wind_speed, unit)}</span>
        </div>
      </div>

      <div className="hourly-card">
        <div className="hourly-chart-wrap">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="hourly-svg"
            role="img"
            aria-label="24 hour temperature trend"
          >
            <defs>
              <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4263eb" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#4263eb" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            <path d={areaPath} fill="url(#tempFill)" />
            <path d={linePath} fill="none" stroke="#4263eb" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />

            {points.map(pt => {
              const isSelected = pt.index === safeIdx;
              return (
                <g
                  key={pt.slot.dt}
                  className="chart-point"
                  onClick={() => setSelectedIdx(pt.index)}
                  onMouseEnter={() => setSelectedIdx(pt.index)}
                >
                  {isSelected && (
                    <line
                      x1={pt.x}
                      y1={padTop - 8}
                      x2={pt.x}
                      y2={height - padBottom + 10}
                      stroke="rgba(66, 99, 235, 0.25)"
                      strokeDasharray="3 3"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 6.5 : 4}
                    fill={isSelected ? '#4263eb' : '#ffffff'}
                    stroke="#4263eb"
                    strokeWidth="2.5"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 11}
                    textAnchor="middle"
                    className={`chart-temp-label ${isSelected ? 'active' : ''}`}
                  >
                    {formatTemp(pt.slot.temp, unit)}°
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="hourly-pills">
          {hourly.map((slot, idx) => (
            <button
              type="button"
              key={slot.dt}
              className={`hourly-pill ${idx === safeIdx ? 'active' : ''}`}
              onClick={() => setSelectedIdx(idx)}
            >
              <span className="hourly-time">{idx === 0 ? 'Next' : formatHourLabel(slot.dt, timezoneOffset)}</span>
              <span className="hourly-icon" aria-hidden="true">{weatherIcon(slot.weather_code, slot.icon)}</span>
              <strong className="hourly-temp">{formatTemp(slot.temp, unit)}°</strong>
              <span className="hourly-pop">☔ {slot.pop}%</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
