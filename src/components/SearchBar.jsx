import { useState, useEffect, useRef } from 'react';
import { Search, X, Clock, MapPin, Loader2, Trash2 } from 'lucide-react';
import { searchCities } from '../services/weatherApi';

export default function SearchBar({
  onSelectLocation,
  recentSearches = [],
  onRemoveRecent,
  onClearRecent,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  // Debounced live city autocomplete
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError('');
      setIsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setSearchError('');
      try {
        const items = await searchCities(trimmed, { signal: controller.signal });
        setResults(items);
        setActiveIndex(items.length > 0 ? 0 : -1);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setResults([]);
          setSearchError('Could not load city suggestions.');
        }
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const showingRecent = isOpen && query.trim().length < 2 && recentSearches.length > 0;
  const showingResults = isOpen && query.trim().length >= 2;
  const selectableList = showingResults ? results : showingRecent ? recentSearches : [];

  const handleChoose = (city) => {
    onSelectLocation(city);
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (selectableList.length > 0) {
        setActiveIndex((prev) => (prev + 1) % selectableList.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (selectableList.length > 0) {
        setActiveIndex((prev) => (prev - 1 + selectableList.length) % selectableList.length);
      }
    } else if (e.key === 'Enter' && activeIndex >= 0 && selectableList[activeIndex]) {
      e.preventDefault();
      handleChoose(selectableList[activeIndex]);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search
          size={17}
          className="absolute left-3.5 text-white/65 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search city or location..."
          aria-label="Search city or location"
          aria-expanded={isOpen && (showingRecent || showingResults)}
          aria-autocomplete="list"
          className="w-full h-11 pl-10 pr-10 rounded-2xl bg-white/12 border border-white/20 text-sm text-white placeholder:text-white/55 backdrop-blur-xl outline-none transition-all duration-200 focus:bg-white/18 focus:border-white/40 focus:ring-2 focus:ring-sky-300/35"
        />
        {isLoading ? (
          <Loader2
            size={16}
            className="absolute right-3.5 text-sky-200 animate-spin"
            aria-hidden="true"
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2.5 p-1.5 rounded-full text-white/65 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        ) : null}
      </div>

      {/* Dropdown panel */}
      {(showingRecent || showingResults) && (
        <div
          role="listbox"
          className="glass-dropdown absolute left-0 right-0 mt-2 rounded-2xl overflow-hidden z-50 animate-fade-up"
        >
          {showingRecent && (
            <div className="p-2">
              <div className="flex items-center justify-between px-2.5 py-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                  Recent Searches
                </span>
                {onClearRecent && (
                  <button
                    type="button"
                    onClick={onClearRecent}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-white/55 hover:text-white transition-colors cursor-pointer"
                  >
                    <Trash2 size={11} />
                    Clear
                  </button>
                )}
              </div>
              <ul className="space-y-0.5">
                {recentSearches.map((city, idx) => (
                  <li key={`${city.latitude}-${city.longitude}-${city.name}`}>
                    <div
                      role="option"
                      aria-selected={activeIndex === idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                        activeIndex === idx ? 'bg-white/15 text-white' : 'text-white/85 hover:bg-white/10'
                      }`}
                      onClick={() => handleChoose(city)}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock size={14} className="text-sky-300/80 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate flex items-center gap-1.5">
                            <span className="truncate">{city.name}</span>
                            {city.countryCode && (
                              <span className="px-1.5 py-0.2 rounded bg-white/12 text-[10px] font-semibold tracking-wide text-white/75 uppercase shrink-0">
                                {city.countryCode}
                              </span>
                            )}
                          </div>
                          {(city.admin1 || city.country) && (
                            <div className="text-xs text-white/55 truncate">
                              {[city.admin1, city.country].filter(Boolean).join(', ')}
                            </div>
                          )}
                        </div>
                      </div>
                      {onRemoveRecent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveRecent(city);
                          }}
                          aria-label={`Remove ${city.name} from recent searches`}
                          className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/15 opacity-70 sm:opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {showingResults && (
            <div className="p-2">
              {searchError ? (
                <div className="px-3 py-4 text-center text-xs text-rose-200">{searchError}</div>
              ) : isLoading && results.length === 0 ? (
                <div className="px-3 py-4 flex items-center justify-center gap-2 text-xs text-white/65">
                  <Loader2 size={14} className="animate-spin text-sky-300" />
                  Searching cities...
                </div>
              ) : results.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-white/60">
                  No matching cities found for &ldquo;{query.trim()}&rdquo;
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {results.map((city, idx) => (
                    <li key={city.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={activeIndex === idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleChoose(city)}
                        className={`w-full text-left flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-xl transition-colors cursor-pointer ${
                          activeIndex === idx ? 'bg-white/16 text-white' : 'text-white/85 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MapPin size={15} className="text-sky-300 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate flex items-center gap-1.5">
                              <span className="truncate">{city.name}</span>
                              {city.countryCode && (
                                <span className="px-1.5 py-0.2 rounded bg-white/12 text-[10px] font-semibold tracking-wide text-white/75 uppercase shrink-0">
                                  {city.countryCode}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-white/60 truncate">
                              {[city.admin1, city.country].filter(Boolean).join(', ')}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-white/45 tabular-nums shrink-0">
                          {city.latitude.toFixed(1)}°, {city.longitude.toFixed(1)}°
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
