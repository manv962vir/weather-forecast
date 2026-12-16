import { useEffect, useRef, useState } from 'react';

export default function SearchBar({
  city,
  onCityChange,
  onSearchSubmit,
  onSelectSuggestion,
  onUseMyLocation,
  loading,
  locating,
  savedCities,
  recentCities,
  activeCityName,
  onSelectQuickCity,
  onRemoveSavedCity
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const wrapperRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    const query = city.trim();
    if (query.length < 2) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/weather/suggest?q=${encodeURIComponent(query)}`, {
          signal: controller.signal
        });
        if (!res.ok) return;
        const data = await res.json();
        const items = data.suggestions || [];
        setSuggestions(items);
        setHighlightIndex(-1);
        setOpen(items.length > 0);
      } catch (err) {
        if (err.name !== 'AbortError') setSuggestions([]);
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [city]);

  function chooseSuggestion(item) {
    skipNextFetchRef.current = true;
    setOpen(false);
    setSuggestions([]);
    onSelectSuggestion(item);
  }

  function handleKeyDown(event) {
    if (!open || !suggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightIndex(prev => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightIndex(prev => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && highlightIndex >= 0) {
      event.preventDefault();
      chooseSuggestion(suggestions[highlightIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  function handleSubmit(event) {
    setOpen(false);
    onSearchSubmit(event);
  }

  const savedSet = new Set(savedCities.map(item => item.toLowerCase()));
  const filteredRecent = recentCities.filter(item => !savedSet.has(item.toLowerCase()));

  return (
    <div className="search-area" ref={wrapperRef}>
      <form id="search-form" className="search-form" onSubmit={handleSubmit}>
        <span className="search-symbol" aria-hidden="true">⌕</span>
        <input
          value={city}
          onChange={e => onCityChange(e.target.value)}
          onFocus={() => { if (suggestions.length) setOpen(true); }}
          onKeyDown={handleKeyDown}
          type="text"
          placeholder="Search a city, e.g. Chandigarh"
          autoComplete="off"
          maxLength="80"
          aria-label="City name"
          aria-expanded={open}
          aria-autocomplete="list"
        />
        <button
          type="button"
          className="locate-btn"
          onClick={onUseMyLocation}
          disabled={locating || loading}
          title="Detect my current location"
          aria-label="Use my current location"
        >
          {locating ? '⏳' : '📍'}
          <span className="locate-label">{locating ? 'Locating…' : 'Near me'}</span>
        </button>
        <button id="search-button" type="submit" disabled={loading}>
          {loading ? 'Searching…' : <>Search <span>→</span></>}
        </button>
      </form>

      {open && suggestions.length > 0 && (
        <ul className="suggestions-menu" role="listbox" aria-label="City suggestions">
          {suggestions.map((item, idx) => {
            const label = [item.state, item.country].filter(Boolean).join(', ');
            return (
              <li key={`${item.name}-${item.lat}-${item.lon}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={idx === highlightIndex}
                  className={`suggestion-item ${idx === highlightIndex ? 'active' : ''}`}
                  onClick={() => chooseSuggestion(item)}
                >
                  <span className="suggestion-name">{item.name}</span>
                  {label && <span className="suggestion-meta">{label}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {(savedCities.length > 0 || filteredRecent.length > 0) && (
        <div className="quick-cities" aria-label="Saved and recent cities">
          {savedCities.map(name => (
            <div
              key={`saved-${name}`}
              className={`quick-chip saved ${activeCityName?.toLowerCase() === name.toLowerCase() ? 'current' : ''}`}
            >
              <button type="button" className="quick-chip-btn" onClick={() => onSelectQuickCity(name)}>
                <span aria-hidden="true">★</span> {name}
              </button>
              <button
                type="button"
                className="quick-chip-remove"
                onClick={() => onRemoveSavedCity(name)}
                aria-label={`Remove ${name} from saved cities`}
                title="Remove saved city"
              >
                ×
              </button>
            </div>
          ))}
          {filteredRecent.map(name => (
            <button
              key={`recent-${name}`}
              type="button"
              className={`quick-chip recent ${activeCityName?.toLowerCase() === name.toLowerCase() ? 'current' : ''}`}
              onClick={() => onSelectQuickCity(name)}
            >
              <span aria-hidden="true">↺</span> {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
