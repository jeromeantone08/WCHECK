import { useState, useEffect, useCallback, useRef } from 'react';
import {
  LocateFixed,
  RefreshCw,
  WifiOff,
  AlertTriangle,
  Sparkles,
  Download,
  Info,
  X,
  CloudSun,
  ShieldAlert,
  ChevronRight,
} from 'lucide-react';
import AtmosphereBackground from './components/AtmosphereBackground';
import SearchBar from './components/SearchBar';
import CurrentWeatherHero from './components/CurrentWeatherHero';
import HourlyForecast from './components/HourlyForecast';
import DailyForecast from './components/DailyForecast';
import MetricsGrid from './components/MetricsGrid';
import LoadingSkeleton from './components/LoadingSkeleton';
import DisastersView from './components/DisastersView';
import OpeningSplash from './components/OpeningSplash';
import { useLocalStorage } from './hooks/useLocalStorage';
import {
  DEFAULT_LOCATION,
  fetchWeather,
  reverseGeocode,
} from './services/weatherApi';
import { fetchAllDisasters } from './services/disasterApi';
import { getWeatherInfo, getThemeColor } from './utils/weatherCodes';
import { formatRelativeAge } from './utils/format';

export default function App() {
  const [unit, setUnit] = useLocalStorage('wcheck_unit', 'C');
  const [recentSearches, setRecentSearches] = useLocalStorage('wcheck_recent', []);
  const [motionPref, setMotionPref] = useLocalStorage('wcheck_motion', true);
  const [showSplash, setShowSplash] = useState(true);

  const [location, setLocation] = useState(null);
  const [weather, setWeather] = useState(null);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [fromCache, setFromCache] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [installPrompt, setInstallPrompt] = useState(null);
  const [activeTab, setActiveTab] = useState('weather'); // 'weather' | 'disasters'
  const [disasterData, setDisasterData] = useState(null);
  const [isLoadingDisasters, setIsLoadingDisasters] = useState(false);
  const [autoSync, setAutoSync] = useLocalStorage('wcheck_autosync', true);
  const [nextSyncIn, setNextSyncIn] = useState(60);
  const [, setClockTick] = useState(0);

  // Keep relative "Updated X ago" footer timestamp fresh every 30s
  useEffect(() => {
    const id = setInterval(() => setClockTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const activeFetchRef = useRef(null);
  const disasterFetchRef = useRef(null);
  const hasWeatherRef = useRef(false);

  useEffect(() => {
    hasWeatherRef.current = Boolean(weather);
  }, [weather]);

  // Animations enabled across the entire app by default; user can pause anytime via header toggle
  const motionEnabled = motionPref !== false;

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Capture PWA beforeinstallprompt event
  useEffect(() => {
    const handlePrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  // Save recent searches (unique by rounded lat/lon or name, max 6)
  const addRecentSearch = useCallback(
    (loc) => {
      if (!loc || loc.isCurrentLocation) return;
      setRecentSearches((prev) => {
        const filtered = (Array.isArray(prev) ? prev : []).filter(
          (item) =>
            !(
              Math.abs(item.latitude - loc.latitude) < 0.05 &&
              Math.abs(item.longitude - loc.longitude) < 0.05
            ),
        );
        return [
          {
            id: loc.id,
            name: loc.name,
            admin1: loc.admin1,
            country: loc.country,
            countryCode: loc.countryCode,
            latitude: loc.latitude,
            longitude: loc.longitude,
            timezone: loc.timezone,
          },
          ...filtered,
        ].slice(0, 6);
      });
    },
    [setRecentSearches],
  );

  const handleRemoveRecent = useCallback(
    (target) => {
      setRecentSearches((prev) =>
        (Array.isArray(prev) ? prev : []).filter(
          (item) =>
            !(
              Math.abs(item.latitude - target.latitude) < 0.05 &&
              Math.abs(item.longitude - target.longitude) < 0.05
            ),
        ),
      );
    },
    [setRecentSearches],
  );

  const loadWeatherForLocation = useCallback(
    async (loc, { forceRefresh = false, saveRecent = false } = {}) => {
      if (activeFetchRef.current) {
        activeFetchRef.current.abort();
      }
      const controller = new AbortController();
      activeFetchRef.current = controller;

      setLocation(loc);
      setErrorMsg('');
      if (forceRefresh || hasWeatherRef.current) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const result = await fetchWeather(loc.latitude, loc.longitude, {
          forceRefresh,
          signal: controller.signal,
        });
        setWeather(result.weather);
        setFetchedAt(result.fetchedAt);
        setFromCache(result.fromCache);
        setIsStale(result.isStale);
        if (result.isStale && result.error) {
          setErrorMsg(`Showing saved forecast (${formatRelativeAge(result.fetchedAt)}) — ${result.error}`);
        }
        if (saveRecent) {
          addRecentSearch(loc);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setErrorMsg(
          navigator.onLine
            ? err.message || 'Unable to load weather data. Please try again.'
            : 'You appear to be offline and no cached forecast is saved for this city yet.',
        );
      } finally {
        if (activeFetchRef.current === controller) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [addRecentSearch],
  );

  // Locate user via browser Geolocation, fallback cleanly to Chennai, India
  const detectUserLocation = useCallback(
    ({ silentFallback = false } = {}) => {
      if (!navigator.geolocation) {
        if (!silentFallback) {
          setNotice('Location services unavailable — showing Chennai, India.');
        }
        loadWeatherForLocation(DEFAULT_LOCATION);
        return;
      }

      setIsLocating(true);
      if (!hasWeatherRef.current) setIsLoading(true);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const { latitude, longitude } = pos.coords;
            const resolved = await reverseGeocode(latitude, longitude);
            await loadWeatherForLocation(resolved, { forceRefresh: false, saveRecent: false });
            setNotice('');
          } finally {
            setIsLocating(false);
          }
        },
        () => {
          setIsLocating(false);
          setNotice('Location access unavailable — showing Chennai, India.');
          loadWeatherForLocation(DEFAULT_LOCATION);
        },
        {
          enableHighAccuracy: false,
          timeout: 6500,
          maximumAge: 10 * 60 * 1000,
        },
      );
    },
    [loadWeatherForLocation],
  );

  // Load live natural disaster & flood data for the selected city
  const loadDisastersForLocation = useCallback(
    async (loc, { forceRefresh = false } = {}) => {
      if (!loc) return;
      if (disasterFetchRef.current) {
        disasterFetchRef.current.abort();
      }
      const controller = new AbortController();
      disasterFetchRef.current = controller;
      setIsLoadingDisasters(true);
      try {
        const data = await fetchAllDisasters(loc.latitude, loc.longitude, {
          forceRefresh,
          signal: controller.signal,
        });
        setDisasterData(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          // keep any previous disaster data intact
        }
      } finally {
        if (disasterFetchRef.current === controller) {
          setIsLoadingDisasters(false);
        }
      }
    },
    [],
  );

  // Trigger disaster fetch immediately whenever the selected location changes
  useEffect(() => {
    if (location) {
      loadDisastersForLocation(location, { forceRefresh: true });
      setNextSyncIn(activeTab === 'disasters' ? 60 : 180);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, loadDisastersForLocation]);

  // Real-time auto-polling: every 60s on Disasters & Alerts, every 3 min in background on Weather
  useEffect(() => {
    if (!location || !autoSync) return undefined;
    const intervalSec = activeTab === 'disasters' ? 60 : 180;
    setNextSyncIn(intervalSec);

    const tickId = setInterval(() => {
      if (document.visibilityState === 'hidden' || !navigator.onLine) return;
      setNextSyncIn((prev) => {
        if (prev <= 1) {
          loadDisastersForLocation(location, { forceRefresh: true });
          return intervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(tickId);
  }, [location, activeTab, autoSync, loadDisastersForLocation]);

  // Auto-poll live weather every 2 minutes so the Weather tab stays real-time too
  useEffect(() => {
    if (!location || !autoSync) return undefined;
    const weatherPollId = setInterval(() => {
      if (document.visibilityState === 'hidden' || !navigator.onLine) return;
      loadWeatherForLocation(location, { forceRefresh: true });
    }, 2 * 60 * 1000);
    return () => clearInterval(weatherPollId);
  }, [location, autoSync, loadWeatherForLocation]);

  // Refresh BOTH weather and disasters immediately when tab regains focus or reconnects online
  useEffect(() => {
    if (!location) return undefined;
    const syncFresh = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        loadWeatherForLocation(location, { forceRefresh: true });
        loadDisastersForLocation(location, { forceRefresh: true });
        setNextSyncIn(activeTab === 'disasters' ? 60 : 180);
      }
    };
    document.addEventListener('visibilitychange', syncFresh);
    window.addEventListener('online', syncFresh);
    return () => {
      document.removeEventListener('visibilitychange', syncFresh);
      window.removeEventListener('online', syncFresh);
    };
  }, [location, activeTab, loadWeatherForLocation, loadDisastersForLocation]);

  // Initial load auto-detect
  useEffect(() => {
    detectUserLocation({ silentFallback: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nearbyAlertCount = disasterData
    ? disasterData.events.filter((e) => e.isNearby).length
    : 0;
  const severeNearbyEvent = disasterData
    ? disasterData.events.find((e) => e.isNearby && e.severity === 'severe') ||
      disasterData.events.find((e) => e.category === 'cyclone' && e.distanceKm <= 2000) ||
      null
    : null;
  const riverRiskElevated =
    disasterData?.riverFlood?.riskSeverity === 'moderate' ||
    disasterData?.riverFlood?.riskSeverity === 'severe';

  // Derive atmospheric theme & update mobile browser chrome color
  const weatherTheme = weather
    ? getWeatherInfo(weather.current.weatherCode)
    : { theme: 'clear', intensity: 'medium' };
  const isDay = weather ? weather.current.isDay : true;

  useEffect(() => {
    const color = getThemeColor(weatherTheme.theme, isDay);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', color);
  }, [weatherTheme.theme, isDay]);

  const handleSelectCity = (city) => {
    setNotice('');
    loadWeatherForLocation(city, { saveRecent: true });
  };

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } finally {
      setInstallPrompt(null);
    }
  };

  return (
    <div
      className={`relative min-h-screen min-h-[100dvh] text-white flex flex-col ${
        isDay ? 'theme-day' : 'theme-night'
      } ${motionEnabled ? '' : 'motion-paused'}`}
    >
      {showSplash && <OpeningSplash onFinish={() => setShowSplash(false)} />}

      <AtmosphereBackground
        theme={weatherTheme.theme}
        isDay={isDay}
        intensity={weatherTheme.intensity}
        motionEnabled={motionEnabled}
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-10 flex-1 flex flex-col gap-4 sm:gap-5">
        {/* ---------- Top App Header ---------- */}
        <header className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
          <div className="flex items-center justify-between md:justify-start gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!location) return;
                loadWeatherForLocation(location, { forceRefresh: true });
                loadDisastersForLocation(location, { forceRefresh: true });
                setNextSyncIn(activeTab === 'disasters' ? 60 : 180);
              }}
              className="flex items-center gap-2.5 group cursor-pointer focus:outline-none"
              aria-label="WCHECK — Refresh live weather and disaster data"
            >
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-700 p-[1.5px] shadow-[0_8px_24px_-6px_rgba(56,189,248,0.6)]">
                <span className="w-full h-full rounded-[14px] bg-slate-950/35 flex items-center justify-center backdrop-blur-md">
                  <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" aria-hidden="true">
                    <circle cx="20.5" cy="11.5" r="5" fill="#fde047" />
                    <path
                      d="M9.5 23h13a4.5 4.5 0 0 0 .4-8.98A6 6 0 0 0 11.4 12.6a4.8 4.8 0 0 0-1.9 10.4Z"
                      fill="#ffffff"
                    />
                  </svg>
                </span>
              </span>
              <div className="text-left">
                <span className="font-display text-xl font-extrabold tracking-tight text-white leading-none block">
                  WCHECK
                </span>
                <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/65 block mt-0.5">
                  Live Weather
                </span>
              </div>
            </button>

            {/* Mobile right quick controls */}
            <div className="flex md:hidden items-center gap-1.5">
              <div
                className="flex items-center p-0.5 rounded-full bg-white/12 border border-white/18 backdrop-blur-xl"
                role="group"
                aria-label="Temperature unit"
              >
                {['C', 'F'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      unit === u ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    °{u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="flex-1 flex items-center gap-2 md:justify-center">
            <SearchBar
              onSelectLocation={handleSelectCity}
              recentSearches={recentSearches}
              onRemoveRecent={handleRemoveRecent}
              onClearRecent={() => setRecentSearches([])}
            />
          </div>

          {/* Actions Bar */}
          <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => detectUserLocation({ silentFallback: false })}
                disabled={isLocating}
                title="Use my current location"
                aria-label="Use my current location"
                className="h-10 px-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/18 backdrop-blur-xl inline-flex items-center gap-1.5 text-xs font-medium text-white transition-all cursor-pointer disabled:opacity-60"
              >
                <LocateFixed size={15} className={isLocating ? 'animate-pulse text-sky-200' : 'text-sky-200'} />
                <span className="hidden sm:inline">Locate</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!location) return;
                  loadWeatherForLocation(location, { forceRefresh: true });
                  loadDisastersForLocation(location, { forceRefresh: true });
                  setNextSyncIn(activeTab === 'disasters' ? 60 : 180);
                }}
                disabled={isRefreshing || isLoadingDisasters || !location}
                title="Refresh live weather & disasters"
                aria-label="Refresh live weather and disasters"
                className="h-10 w-10 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/18 backdrop-blur-xl inline-flex items-center justify-center text-white/90 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={15} className={isRefreshing || isLoadingDisasters ? 'animate-spin' : ''} />
              </button>

              <button
                type="button"
                onClick={() => setMotionPref((v) => !v)}
                title={motionEnabled ? 'Pause animations' : 'Enable animations'}
                aria-label={motionEnabled ? 'Pause animations' : 'Enable animations'}
                aria-pressed={motionEnabled}
                className={`h-10 w-10 rounded-2xl border backdrop-blur-xl inline-flex items-center justify-center transition-all cursor-pointer ${
                  motionEnabled
                    ? 'bg-white/16 border-white/25 text-amber-200 hover:bg-white/24'
                    : 'bg-white/8 border-white/14 text-white/50 hover:text-white/80'
                }`}
              >
                <Sparkles size={15} className={motionEnabled ? 'animate-gentle-bob' : ''} />
              </button>

              {installPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="h-10 px-3 rounded-2xl bg-sky-400/25 hover:bg-sky-400/35 border border-sky-200/35 backdrop-blur-xl inline-flex items-center gap-1.5 text-xs font-semibold text-white transition-all cursor-pointer"
                >
                  <Download size={14} />
                  <span>Install</span>
                </button>
              )}
            </div>

            {/* Desktop °C / °F toggle */}
            <div
              className="hidden md:flex items-center p-1 rounded-full bg-white/12 border border-white/18 backdrop-blur-xl"
              role="group"
              aria-label="Temperature unit"
            >
              {['C', 'F'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    unit === u ? 'bg-white text-slate-900 shadow-sm' : 'text-white/80 hover:text-white'
                  }`}
                >
                  °{u}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* ---------- Status / Offline / Error Banners ---------- */}
        <div className="space-y-2 empty:hidden">
          {!isOnline && (
            <div
              role="status"
              className="glass-panel-subtle rounded-2xl px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-amber-100 border-amber-300/30"
            >
              <WifiOff size={15} className="text-amber-300 shrink-0" />
              <span>You&apos;re offline. Showing the latest saved forecast data available.</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="glass-panel-subtle rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2.5 text-xs sm:text-sm text-white/90"
            >
              <div className="flex items-center gap-2">
                <Info size={15} className="text-sky-200 shrink-0" />
                <span>{notice}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotice('')}
                aria-label="Dismiss notice"
                className="p-1 rounded-lg hover:bg-white/15 text-white/70 hover:text-white transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="glass-panel-subtle rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-100 border-rose-300/35 bg-rose-950/35"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={16} className="text-rose-300 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              {location && (
                <button
                  type="button"
                  onClick={() => loadWeatherForLocation(location, { forceRefresh: true })}
                  className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white shrink-0 transition-colors cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </div>

        {/* ---------- View Switcher Tabs ---------- */}
        <nav
          aria-label="WCHECK sections"
          className="flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="inline-flex items-center p-1 rounded-2xl bg-white/10 border border-white/16 backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setActiveTab('weather')}
              className={`h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'weather'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <CloudSun size={15} />
              <span>Weather</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('disasters')}
              className={`h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'disasters'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              <ShieldAlert size={15} className={severeNearbyEvent ? 'text-rose-400' : ''} />
              <span>Disasters &amp; Alerts</span>
              {nearbyAlertCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                    activeTab === 'disasters'
                      ? severeNearbyEvent
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-900/15 text-slate-900'
                      : severeNearbyEvent
                        ? 'bg-rose-500/35 text-rose-100'
                        : 'bg-white/18 text-white'
                  }`}
                >
                  {nearbyAlertCount}
                </span>
              )}
            </button>
          </div>

          {/* Quick Hazard Watch Strip inside Weather View */}
          {activeTab === 'weather' && disasterData && (
            <button
              type="button"
              onClick={() => setActiveTab('disasters')}
              className={`glass-panel-subtle hover-lift rounded-2xl px-3.5 py-2 text-left flex items-center gap-2.5 text-xs transition-all hover:bg-white/16 cursor-pointer ${
                severeNearbyEvent || riverRiskElevated
                  ? 'border-rose-400/45 text-rose-100 animate-alert-glow'
                  : 'text-white/85'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  severeNearbyEvent || riverRiskElevated ? 'bg-rose-400 animate-pulse' : 'bg-emerald-400'
                }`}
              />
              <span className="truncate max-w-[260px] sm:max-w-[380px]">
                {severeNearbyEvent
                  ? `${severeNearbyEvent.categoryLabel}: ${severeNearbyEvent.title} (${Math.round(severeNearbyEvent.distanceKm).toLocaleString()} km ${severeNearbyEvent.bearingLabel})`
                  : riverRiskElevated
                    ? `River Flow Watch: ${disasterData.riverFlood.riskLevel}`
                    : `${nearbyAlertCount} hazard event${nearbyAlertCount === 1 ? '' : 's'} within 2,500 km • View live map`}
              </span>
              <ChevronRight size={14} className="text-white/60 shrink-0" />
            </button>
          )}
        </nav>

        {/* ---------- Main Content ---------- */}
        <main className="flex-1 flex flex-col gap-4 sm:gap-5">
          {activeTab === 'disasters' && location ? (
            <div key="tab-disasters" className="animate-view-switch flex flex-col gap-4 sm:gap-5">
              <DisastersView
                location={location}
                weather={weather}
                disasterData={disasterData}
                isLoading={isLoadingDisasters}
                isOnline={isOnline}
                autoSync={autoSync}
                nextSyncIn={nextSyncIn}
                onToggleAutoSync={() => setAutoSync((v) => !v)}
                onRefresh={() => {
                  loadDisastersForLocation(location, { forceRefresh: true });
                  setNextSyncIn(60);
                }}
                motionEnabled={motionEnabled}
              />
            </div>
          ) : isLoading || !weather || !location ? (
            <LoadingSkeleton />
          ) : (
            <div key="tab-weather" className="animate-view-switch flex flex-col gap-4 sm:gap-5">
              <CurrentWeatherHero
                location={location}
                weather={weather}
                unit={unit}
                motionEnabled={motionEnabled}
              />

              <HourlyForecast
                hours={weather.hourly}
                unit={unit}
                motionEnabled={motionEnabled}
              />

              {/* Responsive Bento Split: 15-Day Forecast + Detail Metrics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
                <div className="lg:col-span-7 order-2 lg:order-1">
                  <DailyForecast
                    days={weather.daily}
                    currentTemp={weather.current.temperature}
                    unit={unit}
                    motionEnabled={motionEnabled}
                  />
                </div>
                <div className="lg:col-span-5 order-1 lg:order-2 lg:sticky lg:top-6">
                  <MetricsGrid weather={weather} unit={unit} />
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ---------- Footer ---------- */}
        <footer className="pt-4 pb-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/55">
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <span className="font-semibold text-white/75">WCHECK</span>
            <span>•</span>
            <span>
              Data by{' '}
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-white/30 hover:text-white transition-colors"
              >
                Open-Meteo
              </a>
              {' • '}
              <a
                href="https://eonet.gsfc.nasa.gov/"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-white/30 hover:text-white transition-colors"
              >
                NASA EONET
              </a>
              {' • '}
              <a
                href="https://earthquake.usgs.gov/"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-white/30 hover:text-white transition-colors"
              >
                USGS
              </a>
              {' • '}
              <a
                href="https://www.weather.gov/"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-white/30 hover:text-white transition-colors"
              >
                NWS
              </a>
            </span>
          </div>

          {fetchedAt && (
            <div className="flex items-center gap-1.5 tabular-nums">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isStale ? 'bg-amber-300' : 'bg-emerald-300'
                }`}
              />
              <span>
                Updated {formatRelativeAge(fetchedAt)}
                {fromCache && !isStale ? ' (cached)' : ''}
              </span>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
