import { useState, useMemo, useEffect } from 'react';
import {
  ShieldAlert,
  Waves,
  Activity,
  Flame,
  Wind,
  RefreshCw,
  ExternalLink,
  MapPin,
  Globe,
  Crosshair,
  AlertTriangle,
  Mountain,
  CloudLightning,
  Navigation,
  Clock,
  Layers,
  Eye,
  EyeOff,
  Radio,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import DisasterMap from './DisasterMap';
import { DISASTER_META, getRiskTier } from '../services/disasterApi';
import { formatCoords, formatRelativeAge } from '../utils/format';

function formatEventAge(isoDate, nowMs) {
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function CategoryIcon({ category, size = 15, className = '' }) {
  switch (category) {
    case 'cyclone':
      return <Wind size={size} className={className} />;
    case 'flood':
      return <Waves size={size} className={className} />;
    case 'earthquake':
      return <Activity size={size} className={className} />;
    case 'wildfire':
      return <Flame size={size} className={className} />;
    case 'volcano':
      return <Mountain size={size} className={className} />;
    default:
      return <CloudLightning size={size} className={className} />;
  }
}

function SeverityPill({ severity }) {
  const styles =
    severity === 'severe'
      ? 'bg-rose-500/22 text-rose-200 border-rose-400/40'
      : severity === 'moderate'
        ? 'bg-amber-500/20 text-amber-200 border-amber-400/35'
        : severity === 'advisory'
          ? 'bg-sky-500/18 text-sky-200 border-sky-400/30'
          : 'bg-emerald-500/18 text-emerald-200 border-emerald-400/30';
  const label =
    severity === 'severe'
      ? 'Severe'
      : severity === 'moderate'
        ? 'Moderate'
        : severity === 'advisory'
          ? 'Advisory'
          : 'Low';
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border whitespace-nowrap ${styles}`}>
      {label}
    </span>
  );
}

function RiverDischargeChart({ series = [], mean = null }) {
  const valid = series.filter((s) => Number.isFinite(s.discharge));
  if (valid.length < 2) {
    return (
      <div className="h-14 flex items-center justify-center text-[11px] text-white/45">
        No major river basin gauge at this exact coordinate
      </div>
    );
  }

  const maxVal = Math.max(
    ...valid.map((s) => Math.max(s.discharge, s.max ?? 0, mean ?? 0)),
    1,
  );
  const w = 240;
  const h = 58;
  const padX = 4;
  const padY = 6;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const toX = (i) => padX + (i / (valid.length - 1)) * innerW;
  const toY = (v) => padY + innerH - (v / maxVal) * innerH;

  const linePath = valid
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.discharge).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${toX(valid.length - 1).toFixed(1)} ${h - padY} L ${padX} ${h - padY} Z`;
  const meanY = Number.isFinite(mean) ? toY(mean) : null;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="riverFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {meanY !== null && (
        <line
          x1={padX}
          y1={meanY}
          x2={w - padX}
          y2={meanY}
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      )}
      <path d={areaPath} fill="url(#riverFill)" />
      <path d={linePath} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={toX(0)} cy={toY(valid[0].discharge)} r="3.2" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
    </svg>
  );
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'cyclone', label: 'Cyclones' },
  { id: 'flood', label: 'Floods' },
  { id: 'earthquake', label: 'Earthquakes' },
  { id: 'wildfire', label: 'Wildfires' },
  { id: 'volcano', label: 'Volcanoes' },
];

const PREDICTION_LAYERS = [
  { id: 'combined', label: 'Alert Risk', color: '#f43f5e' },
  { id: 'cyclone', label: 'Wind & Storm', color: '#38bdf8' },
  { id: 'flood', label: 'Flood Rain', color: '#818cf8' },
  { id: 'seismic', label: 'Seismic & Fire', color: '#fbbf24' },
];

export default function DisastersView({
  location,
  weather,
  disasterData,
  isLoading,
  isOnline = true,
  autoSync = true,
  nextSyncIn = 60,
  onToggleAutoSync,
  onRefresh,
  motionEnabled,
}) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [riskLayer, setRiskLayer] = useState('combined');
  const [showColorOverlay, setShowColorOverlay] = useState(true);
  const [scope, setScope] = useState('global'); // 'nearby' | 'global'
  const [sortBy, setSortBy] = useState('distance'); // 'distance' | 'recent'
  const [mapViewMode, setMapViewMode] = useState('city'); // 'city' | 'global'
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick relative event ages smoothly every 30s
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const events = disasterData?.events || [];
  const riverFlood = disasterData?.riverFlood;
  const predictionGrid = disasterData?.predictionGrid || null;
  const officialAlerts = disasterData?.officialAlerts || [];
  const feedStatus = disasterData?.feedStatus || null;
  const errors = disasterData?.errors || [];
  const regionalTier = getRiskTier(predictionGrid?.peakCombined ?? 0);
  const lastSyncClock = disasterData?.fetchedAt
    ? new Date(disasterData.fetchedAt).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      })
    : '--:--:--';

  const counts = useMemo(() => {
    const c = { all: events.length, cyclone: 0, flood: 0, earthquake: 0, wildfire: 0, volcano: 0, nearby: 0 };
    for (const ev of events) {
      if (c[ev.category] !== undefined) c[ev.category] += 1;
      if (ev.isNearby) c.nearby += 1;
    }
    return c;
  }, [events]);

  const nearestCyclone = useMemo(() => events.find((e) => e.category === 'cyclone') || null, [events]);
  const nearestQuake = useMemo(() => events.find((e) => e.category === 'earthquake') || null, [events]);
  const nearbyQuakeCount = useMemo(
    () => events.filter((e) => e.category === 'earthquake' && e.isNearby).length,
    [events],
  );
  const nearbyEnvCount = useMemo(
    () => events.filter((e) => ['wildfire', 'volcano', 'flood'].includes(e.category) && e.isNearby).length,
    [events],
  );

  // Cyclone / storm local assessment from live Open-Meteo city conditions + nearest NASA EONET cyclone
  const localPressure = Number(weather?.current?.pressure ?? 1013);
  const localWind = Number(weather?.current?.windSpeed ?? 0);
  const localGusts = Number(weather?.current?.windGusts ?? 0);

  const cycloneAssessment = useMemo(() => {
    if (nearestCyclone && nearestCyclone.distanceKm <= 600) {
      return { label: 'Cyclone Nearby', severity: 'severe' };
    }
    if ((nearestCyclone && nearestCyclone.distanceKm <= 1500) || localPressure < 995 || localGusts >= 65) {
      return { label: 'Storm Watch', severity: 'moderate' };
    }
    if (localPressure < 1004 || localGusts >= 45) {
      return { label: 'Breezy / Low', severity: 'advisory' };
    }
    return { label: 'No Local Threat', severity: 'low' };
  }, [nearestCyclone, localPressure, localGusts]);

  const filteredEvents = useMemo(() => {
    let list = events;
    if (scope === 'nearby') {
      list = list.filter((e) => e.isNearby);
    }
    if (categoryFilter !== 'all') {
      list = list.filter((e) => e.category === categoryFilter);
    }
    if (sortBy === 'recent') {
      list = [...list].sort((a, b) => new Date(b.date) - new Date(a.date));
    } else {
      list = [...list].sort((a, b) => a.distanceKm - b.distanceKm);
    }
    return list;
  }, [events, scope, categoryFilter, sortBy]);

  const mapEvents = useMemo(() => {
    if (categoryFilter === 'all') return events;
    return events.filter((e) => e.category === categoryFilter);
  }, [events, categoryFilter]);

  const handleFocusEvent = (ev) => {
    setSelectedEventId(ev.id);
    // Scroll map into view smoothly on mobile
    document.getElementById('wcheck-disaster-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  if (isLoading && !disasterData) {
    return (
      <div className="space-y-4 sm:space-y-5" aria-busy="true">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-panel rounded-[24px] p-5 h-40 skeleton" />
          ))}
        </div>
        <div className="glass-panel rounded-[26px] p-5 h-[420px] skeleton" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-up">
      {/* ---------- Real-Time Live Telemetry Strip ---------- */}
      <div className="glass-panel rounded-2xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold text-[10px] uppercase tracking-wider border ${
              !isOnline
                ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                : isLoading
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                  : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
            }`}
          >
            <Radio size={11} className={isOnline && !isLoading ? 'animate-pulse' : ''} />
            {!isOnline ? 'Offline' : isLoading ? 'Syncing…' : 'Live'}
          </span>

          <span className="text-white/80 tabular-nums">
            Synced <strong className="text-white font-semibold">{lastSyncClock}</strong>
          </span>

          {autoSync && isOnline && (
            <span className="text-white/55 tabular-nums">
              • Next sync in <strong className="text-sky-200">{nextSyncIn}s</strong>
            </span>
          )}

          {/* Per-Feed Health Chips */}
          {feedStatus && (
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: 'eonet', label: 'NASA EONET', ok: feedStatus.eonet?.ok },
                { key: 'usgs', label: 'USGS', ok: feedStatus.usgs?.ok },
                { key: 'flood', label: 'Flood', ok: feedStatus.flood?.ok },
                { key: 'grid', label: '5×5 Grid', ok: feedStatus.grid?.ok },
                ...(feedStatus.nws?.supported
                  ? [{ key: 'nws', label: 'NWS Alerts', ok: feedStatus.nws?.ok }]
                  : []),
              ].map((src) => (
                <span
                  key={src.key}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                    src.ok
                      ? 'bg-white/8 border-white/14 text-white/80'
                      : 'bg-rose-500/15 border-rose-400/30 text-rose-200'
                  }`}
                >
                  {src.ok ? (
                    <CheckCircle2 size={10} className="text-emerald-300" />
                  ) : (
                    <XCircle size={10} className="text-rose-300" />
                  )}
                  {src.label}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleAutoSync && (
            <button
              type="button"
              onClick={onToggleAutoSync}
              aria-pressed={autoSync}
              className={`h-8 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                autoSync
                  ? 'bg-emerald-500/18 border-emerald-400/35 text-emerald-100 hover:bg-emerald-500/26'
                  : 'bg-white/8 border-white/14 text-white/65 hover:text-white'
              }`}
            >
              Auto: {autoSync ? 'ON (60s)' : 'OFF'}
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="h-8 px-3 rounded-xl bg-white/14 hover:bg-white/24 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
            Sync Now
          </button>
        </div>
      </div>

      {/* Official US Government Alerts (when viewing US cities with active NWS warnings) */}
      {officialAlerts.length > 0 && (
        <section aria-label="Official NWS active weather warnings" className="space-y-2.5">
          {officialAlerts.slice(0, 4).map((alert) => (
            <div
              key={alert.id}
              className="glass-panel rounded-2xl p-4 border-rose-400/45 bg-rose-950/35 animate-alert-glow"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-300 shrink-0" />
                  <span className="font-display text-sm font-bold text-white">{alert.event}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500/25 border border-rose-400/45 text-rose-100">
                  {alert.severity}
                </span>
              </div>
              <p className="text-xs text-rose-100/90 leading-relaxed">{alert.headline}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-white/60">
                <span>{alert.senderName}</span>
                {alert.expires && (
                  <span className="tabular-nums">
                    Expires {new Date(alert.expires).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Partial feed warnings */}
      {errors.length > 0 && (
        <div className="glass-panel-subtle rounded-2xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-100 border-amber-300/30">
          <AlertTriangle size={15} className="text-amber-300 shrink-0" />
          <span>Partial live data: {errors.join(' • ')}.</span>
        </div>
      )}

      {/* ---------- Local Hazard Assessment Row ---------- */}
      <section
        aria-label="Local disaster risk assessment"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        {/* Cyclone & Storm Watch */}
        <div className="glass-panel hover-lift rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
              <Wind size={13} className="text-rose-300" />
              Cyclone / Storm
            </span>
            <SeverityPill severity={cycloneAssessment.severity} />
          </div>
          <div>
            <div className="font-display text-lg font-bold text-white leading-tight">
              {cycloneAssessment.label}
            </div>
            <p className="text-xs text-white/65 mt-1 tabular-nums leading-snug">
              {nearestCyclone
                ? `Nearest: ${nearestCyclone.title} — ${Math.round(nearestCyclone.distanceKm).toLocaleString()} km ${nearestCyclone.bearingLabel}`
                : 'No active cyclones tracked globally right now.'}
            </p>
          </div>
          <div className="pt-2 border-t border-white/10 text-[11px] text-white/60 flex items-center justify-between tabular-nums">
            <span>MSL {localPressure.toFixed(1)} hPa</span>
            <span>Wind {localWind.toFixed(1)} km/h</span>
          </div>
        </div>

        {/* Flood & River Discharge (Open-Meteo Flood API) */}
        <div className="glass-panel hover-lift rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
              <Waves size={13} className="text-sky-300" />
              River Flood Watch
            </span>
            <SeverityPill severity={riverFlood?.riskSeverity || 'low'} />
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-xl font-bold text-white tabular-nums">
                {riverFlood?.available && Number.isFinite(riverFlood.currentDischarge)
                  ? riverFlood.currentDischarge.toFixed(1)
                  : '--'}
              </span>
              <span className="text-xs text-white/60">
                {riverFlood?.available ? 'm³/s' : riverFlood?.riskLevel || 'N/A'}
              </span>
            </div>
            <RiverDischargeChart
              series={riverFlood?.series || []}
              mean={riverFlood?.meanDischarge ?? null}
            />
          </div>
          <div className="pt-1.5 border-t border-white/10 text-[11px] text-white/60 flex items-center justify-between tabular-nums">
            <span>
              Mean {Number.isFinite(riverFlood?.meanDischarge) ? `${riverFlood.meanDischarge.toFixed(1)}` : '--'}
            </span>
            <span>
              Peak 15d {Number.isFinite(riverFlood?.peakDischarge) ? `${riverFlood.peakDischarge.toFixed(1)} m³/s` : '--'}
            </span>
          </div>
        </div>

        {/* Seismic Activity */}
        <div className="glass-panel hover-lift rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
              <Activity size={13} className="text-amber-300" />
              Seismic Nearby
            </span>
            <SeverityPill severity={nearestQuake?.isNearby ? nearestQuake.severity : 'low'} />
          </div>
          <div>
            <div className="font-display text-xl font-bold text-white tabular-nums">
              {nearestQuake ? `M ${nearestQuake.magnitude.toFixed(1)}` : 'Calm'}
              {nearestQuake?.tsunami && (
                <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200 align-middle">
                  TSUNAMI
                </span>
              )}
            </div>
            <p className="text-xs text-white/65 mt-1 leading-snug line-clamp-2">
              {nearestQuake
                ? `${Math.round(nearestQuake.distanceKm).toLocaleString()} km ${nearestQuake.bearingLabel} • ${nearestQuake.title}`
                : 'No recent earthquakes reported.'}
            </p>
          </div>
          <div className="pt-2 border-t border-white/10 text-[11px] text-white/60 flex items-center justify-between tabular-nums">
            <span>{nearbyQuakeCount} within 2,500 km</span>
            {Number.isFinite(nearestQuake?.depthKm) && (
              <span>Depth {nearestQuake.depthKm.toFixed(1)} km</span>
            )}
          </div>
        </div>

        {/* Active Hazards Summary */}
        <div className="glass-panel hover-lift rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/65">
              <ShieldAlert size={13} className="text-purple-300" />
              Live Global Tally
            </span>
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh live disaster feeds"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 transition-colors cursor-pointer"
            >
              <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-white/65">Cyclones</span>
              <span className="font-semibold text-rose-300">{counts.cyclone}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/65">Floods</span>
              <span className="font-semibold text-sky-300">{counts.flood}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/65">Quakes</span>
              <span className="font-semibold text-amber-300">{counts.earthquake}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/65">Wildfires</span>
              <span className="font-semibold text-orange-300">{counts.wildfire}</span>
            </div>
          </div>
          <div className="pt-2 border-t border-white/10 text-[11px] text-white/60 flex items-center justify-between tabular-nums">
            <span>{nearbyEnvCount} fire/flood/volcano nearby</span>
            <span>{counts.all} total</span>
          </div>
        </div>
      </section>

      {/* ---------- Real-Time Position Map ---------- */}
      <section
        id="wcheck-disaster-map"
        aria-label="Live natural disaster position map"
        className="glass-panel glass-sheen rounded-[26px] p-4 sm:p-5 lg:p-6 space-y-4"
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <Navigation size={16} className="text-sky-300" />
              Disaster Prediction &amp; Position Map
            </h2>
            <p className="text-[11px] sm:text-xs text-white/60 mt-0.5">
              Smooth color-graded regional risk zones &amp; live hazard positions around {location.name}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setShowColorOverlay((v) => !v)}
              className={`h-8 px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showColorOverlay
                  ? 'bg-sky-400/22 border-sky-300/40 text-sky-100'
                  : 'bg-white/8 border-white/14 text-white/70 hover:bg-white/14'
              }`}
              aria-pressed={showColorOverlay}
            >
              {showColorOverlay ? <Eye size={13} /> : <EyeOff size={13} />}
              <span>Risk Shading</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedEventId(null);
                setMapViewMode('city');
              }}
              className={`h-8 px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                mapViewMode === 'city'
                  ? 'bg-white/20 border-white/35 text-white'
                  : 'bg-white/8 border-white/14 text-white/75 hover:bg-white/14'
              }`}
            >
              <Crosshair size={13} />
              Focus City
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedEventId(null);
                setMapViewMode('global');
              }}
              className={`h-8 px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                mapViewMode === 'global'
                  ? 'bg-white/20 border-white/35 text-white'
                  : 'bg-white/8 border-white/14 text-white/75 hover:bg-white/14'
              }`}
            >
              <Globe size={13} />
              Global View
            </button>
          </div>
        </div>

        {/* Regional 48-Hour Disaster Prediction Extremes Bar */}
        {predictionGrid && (
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 rounded-2xl bg-black/28 border border-white/10 text-[11px] tabular-nums">
            <div className="flex flex-col px-2 py-1">
              <span className="text-[10px] text-white/50 uppercase tracking-wider">48h Peak Risk</span>
              <span className="font-display font-bold text-sm mt-0.5" style={{ color: regionalTier.color }}>
                {predictionGrid.peakCombined.toFixed(1)}
                <span className="text-[10px] font-medium text-white/60 ml-1">/100 {regionalTier.label}</span>
              </span>
            </div>
            <div className="flex flex-col px-2 py-1 border-l border-white/10">
              <span className="text-[10px] text-white/50 uppercase tracking-wider">Peak Gust</span>
              <span className="font-display font-bold text-sm text-sky-200 mt-0.5">
                {predictionGrid.peakGust.toFixed(1)} <span className="text-[10px] font-normal text-white/55">km/h</span>
              </span>
            </div>
            <div className="flex flex-col px-2 py-1 sm:border-l border-white/10">
              <span className="text-[10px] text-white/50 uppercase tracking-wider">Min Pressure</span>
              <span className="font-display font-bold text-sm text-indigo-200 mt-0.5">
                {predictionGrid.minPressure.toFixed(1)} <span className="text-[10px] font-normal text-white/55">hPa</span>
              </span>
            </div>
            <div className="flex flex-col px-2 py-1 border-l border-white/10">
              <span className="text-[10px] text-white/50 uppercase tracking-wider">Peak 24h Rain</span>
              <span className="font-display font-bold text-sm text-cyan-200 mt-0.5">
                {predictionGrid.peakRain24h.toFixed(1)} <span className="text-[10px] font-normal text-white/55">mm</span>
              </span>
            </div>
            <div className="flex flex-col px-2 py-1 col-span-2 sm:col-span-1 sm:border-l border-white/10">
              <span className="text-[10px] text-white/50 uppercase tracking-wider">Max CAPE</span>
              <span className="font-display font-bold text-sm text-amber-200 mt-0.5">
                {predictionGrid.peakCape} <span className="text-[10px] font-normal text-white/55">J/kg</span>
              </span>
            </div>
          </div>
        )}

        {/* Prediction Color-Grading Layer Switcher + Event Filter Pills */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/50 pr-1 shrink-0">
              <Layers size={12} />
              Predict:
            </span>
            {PREDICTION_LAYERS.map((layer) => {
              const active = riskLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => {
                    setRiskLayer(layer.id);
                    if (!showColorOverlay) setShowColorOverlay(true);
                  }}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-white/22 border-white/40 text-white shadow-sm'
                      : 'bg-white/6 border-white/12 text-white/75 hover:bg-white/14'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: layer.color, boxShadow: active ? `0 0 8px ${layer.color}` : 'none' }}
                  />
                  {layer.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {FILTERS.map((f) => {
              const active = categoryFilter === f.id;
              const meta = DISASTER_META[f.id];
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCategoryFilter(f.id)}
                  className={`h-7 px-2.5 rounded-full text-[11px] font-medium border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 border-white shadow-sm'
                      : 'bg-white/6 border-white/12 text-white/78 hover:bg-white/14'
                  }`}
                >
                  {meta && (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: meta.color }}
                    />
                  )}
                  <span>{f.label}</span>
                  <span className={`tabular-nums text-[10px] ${active ? 'text-slate-600' : 'text-white/45'}`}>
                    {counts[f.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <DisasterMap
          location={location}
          events={mapEvents}
          predictionGrid={predictionGrid}
          riskLayer={riskLayer}
          showColorOverlay={showColorOverlay}
          selectedEventId={selectedEventId}
          onSelectEvent={(ev) => setSelectedEventId(ev.id)}
          mapViewMode={mapViewMode}
          motionEnabled={motionEnabled}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-white" />
              Your City
            </span>
            {Object.entries(DISASTER_META)
              .slice(0, 5)
              .map(([key, meta]) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: meta.color }} />
                  {meta.plural}
                </span>
              ))}
          </div>
          <span>Sources: Open-Meteo 5×5 Grid • NASA EONET • USGS</span>
        </div>
      </section>

      {/* ---------- Active Events List ---------- */}
      <section
        aria-label="Active natural disaster events"
        className="glass-panel rounded-[26px] p-4 sm:p-5 lg:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-white">
              Active Events &amp; Exact Coordinates
            </h2>
            <p className="text-[11px] text-white/60">
              {filteredEvents.length} events • Distance measured from {location.name}
              {disasterData?.fetchedAt ? ` • Updated ${formatRelativeAge(disasterData.fetchedAt)}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center p-0.5 rounded-xl bg-white/10 border border-white/15">
              <button
                type="button"
                onClick={() => setScope('nearby')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  scope === 'nearby' ? 'bg-white text-slate-900' : 'text-white/75 hover:text-white'
                }`}
              >
                Nearby ({counts.nearby})
              </button>
              <button
                type="button"
                onClick={() => setScope('global')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  scope === 'global' ? 'bg-white text-slate-900' : 'text-white/75 hover:text-white'
                }`}
              >
                Global ({counts.all})
              </button>
            </div>

            <div className="flex items-center p-0.5 rounded-xl bg-white/10 border border-white/15">
              <button
                type="button"
                onClick={() => setSortBy('distance')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  sortBy === 'distance' ? 'bg-white/22 text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                Closest
              </button>
              <button
                type="button"
                onClick={() => setSortBy('recent')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  sortBy === 'recent' ? 'bg-white/22 text-white' : 'text-white/65 hover:text-white'
                }`}
              >
                Recent
              </button>
            </div>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="glass-panel-subtle rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-white/85">
              No active {categoryFilter === 'all' ? 'disasters' : DISASTER_META[categoryFilter]?.plural.toLowerCase()} found{' '}
              {scope === 'nearby' ? `within 2,500 km of ${location.name}` : 'globally'}.
            </p>
            {scope === 'nearby' && (
              <button
                type="button"
                onClick={() => setScope('global')}
                className="mt-3 px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Show Global Events
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredEvents.slice(0, 30).map((ev) => {
              const meta = DISASTER_META[ev.category] || { color: '#94a3b8', bg: 'rgba(148,163,184,0.14)', label: 'Hazard' };
              const isSelected = selectedEventId === ev.id;
              return (
                <article
                  key={ev.id}
                  className={`rounded-2xl p-4 border hover-lift flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-white/14 border-white/35 shadow-[0_12px_32px_-12px_rgba(56,189,248,0.45)]'
                      : 'bg-white/6 border-white/12 hover:bg-white/10'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{ background: meta.bg, color: meta.color }}
                        >
                          <CategoryIcon category={ev.category} size={16} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider truncate" style={{ color: meta.color }}>
                            {ev.categoryLabel}
                          </div>
                          <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                            {ev.title}
                          </h3>
                        </div>
                      </div>
                      <SeverityPill severity={ev.severity} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/75 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-sky-300" />
                        {Math.round(ev.distanceKm).toLocaleString()} km {ev.bearingLabel}
                      </span>
                      <span className="text-white/55">
                        {formatCoords(ev.lat, ev.lon)}
                      </span>
                    </div>

                    {/* Specific Telemetry Row */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/70 tabular-nums">
                      {ev.windKmh && (
                        <span>
                          Wind <strong className="text-white">{ev.windKmh} km/h</strong> ({ev.windKts} kt)
                        </span>
                      )}
                      {ev.track?.length > 1 && (
                        <span>{ev.track.length} track pts</span>
                      )}
                      {Number.isFinite(ev.magnitude) && (
                        <span>
                          Mag <strong className="text-white">{ev.magnitude.toFixed(1)}</strong>
                        </span>
                      )}
                      {Number.isFinite(ev.depthKm) && (
                        <span>
                          Depth <strong className="text-white">{ev.depthKm.toFixed(1)} km</strong>
                        </span>
                      )}
                      {ev.tsunami && (
                        <span className="text-rose-300 font-semibold">Tsunami Flag</span>
                      )}
                      <span className="inline-flex items-center gap-1 text-white/60">
                        <Clock size={10} />
                        <strong className="text-sky-200/90 font-medium">{formatEventAge(ev.date, nowMs)}</strong>
                        <span className="text-white/40">
                          ({new Date(ev.date).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })})
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <span className="text-[10px] text-white/45 font-medium uppercase tracking-wider">
                      {ev.source}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleFocusEvent(ev)}
                        className="px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/22 text-[11px] font-semibold text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Crosshair size={11} />
                        Locate on Map
                      </button>
                      <a
                        href={ev.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-sky-400/18 hover:bg-sky-400/30 text-[11px] font-semibold text-sky-200 transition-colors inline-flex items-center gap-1"
                      >
                        Report
                        <ExternalLink size={10} />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
