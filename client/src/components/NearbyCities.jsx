import { formatTemp, formatWind, weatherIcon } from '../utils/weather';

export default function NearbyCities({
  cities,
  loading,
  error,
  anchorLabel,
  unit,
  activeCityName,
  savedCities,
  onSelectCity,
  onToggleSaveCity,
  onRefresh,
  hasUserCoords,
  anchorMode,
  onToggleAnchorMode
}) {
  const savedSet = new Set(savedCities.map(item => item.toLowerCase()));

  return (
    <section className="nearby-section" aria-label="Nearby cities live weather">
      <div className="section-heading nearby-heading">
        <div>
          <p className="section-label">ALWAYS-ON LOCAL RADAR</p>
          <h2>Nearby cities weather</h2>
          <p className="muted">
            Showing live conditions around <strong>{anchorLabel || 'your area'}</strong> · Click any city to explore
          </p>
        </div>

        <div className="nearby-actions">
          {hasUserCoords && (
            <div className="anchor-toggle" role="group" aria-label="Nearby center mode">
              <button
                type="button"
                className={anchorMode === 'city' ? 'active' : ''}
                onClick={() => onToggleAnchorMode('city')}
              >
                Searched city
              </button>
              <button
                type="button"
                className={anchorMode === 'user' ? 'active' : ''}
                onClick={() => onToggleAnchorMode('user')}
              >
                My location
              </button>
            </div>
          )}
          <button
            type="button"
            className="ghost-btn"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh nearby cities"
          >
            <span className={loading ? 'spin' : ''}>↻</span> Refresh
          </button>
        </div>
      </div>

      {error && !loading && (
        <div className="nearby-empty">
          <span>{error}</span>
          <button type="button" className="ghost-btn" onClick={onRefresh}>Try again</button>
        </div>
      )}

      {loading && cities.length === 0 ? (
        <div className="nearby-grid">
          {[0, 1, 2, 3, 4, 5].map(idx => (
            <div className="nearby-card skeleton" key={idx} aria-hidden="true">
              <div className="skeleton-line wide" />
              <div className="skeleton-line short" />
              <div className="skeleton-line mid" />
            </div>
          ))}
        </div>
      ) : (
        !error && cities.length > 0 && (
          <div className="nearby-grid">
            {cities.map(item => {
              const isCurrent = activeCityName?.toLowerCase() === item.name.toLowerCase();
              const isSaved = savedSet.has(item.name.toLowerCase());
              return (
                <article
                  key={`${item.id || item.name}-${item.lat}-${item.lon}`}
                  className={`nearby-card ${isCurrent ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="nearby-card-trigger"
                    onClick={() => onSelectCity(item)}
                  >
                    <div className="nearby-top">
                      <div>
                        <h3>{item.name}</h3>
                        <span className="nearby-dist">
                          {item.distance_km} km away{item.country ? ` · ${item.country}` : ''}
                        </span>
                      </div>
                      <span className="nearby-icon" aria-hidden="true">
                        {weatherIcon(item.weather_code, item.icon)}
                      </span>
                    </div>

                    <div className="nearby-bottom">
                      <div className="nearby-temp">
                        {formatTemp(item.temperature, unit)}°<small>{unit}</small>
                      </div>
                      <div className="nearby-meta">
                        <span className="nearby-desc">{item.description}</span>
                        <span className="nearby-stats">
                          💧 {item.humidity ?? '—'}% · 💨 {formatWind(item.wind_speed, unit)}
                        </span>
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`nearby-pin ${isSaved ? 'pinned' : ''}`}
                    onClick={() => onToggleSaveCity(item.name)}
                    title={isSaved ? `Unpin ${item.name}` : `Pin ${item.name}`}
                    aria-label={isSaved ? `Unpin ${item.name}` : `Pin ${item.name}`}
                  >
                    {isSaved ? '★' : '☆'}
                  </button>
                </article>
              );
            })}
          </div>
        )
      )}

      {!loading && !error && cities.length === 0 && (
        <div className="nearby-empty">No nearby weather stations returned for this area.</div>
      )}
    </section>
  );
}
