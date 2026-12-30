/**
 * Real-time Natural Disaster & Hazard data service for WCHECK.
 * Uses free, public, no-API-key, CORS-enabled sources:
 * - NASA EONET v3: Active cyclones/severe storms (with full track geometry), floods, wildfires, volcanoes
 * - USGS Earthquake API: Real-time nearby & global M4.5+ earthquakes with depth, magnitude & tsunami flags
 * - Open-Meteo Flood API (GloFAS): 15-day river discharge forecast for flood-risk assessment
 */

const EONET_CACHE_KEY = 'wcheck_eonet_v2';
const USGS_CACHE_PREFIX = 'wcheck_usgs_v2_';
const FLOOD_CACHE_PREFIX = 'wcheck_flood_v2_';
const GRID_CACHE_PREFIX = 'wcheck_predgrid_v1_';
const NWS_CACHE_PREFIX = 'wcheck_nws_v1_';

// Real-time TTLs per data source
const EONET_TTL_MS = 60 * 1000;      // 1 minute
const USGS_TTL_MS = 45 * 1000;       // 45 seconds
const NWS_TTL_MS = 60 * 1000;        // 1 minute
const GRID_TTL_MS = 2 * 60 * 1000;   // 2 minutes
const FLOOD_TTL_MS = 5 * 60 * 1000;  // 5 minutes

const memCache = new Map();

function readCache(key, ttlMs = EONET_TTL_MS) {
  const mem = memCache.get(key);
  if (mem && Date.now() - mem.fetchedAt < ttlMs) return mem;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data && Date.now() - parsed.fetchedAt < ttlMs) {
      memCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCache(key, data) {
  const entry = { data, fetchedAt: Date.now() };
  memCache.set(key, entry);
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
  return entry;
}

/**
 * Computes Haversine great-circle distance in km between two lat/lon points.
 */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Computes initial compass bearing (0..360°) from point 1 to point 2.
 */
export function bearingDegrees(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function bearingToCardinal(deg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
}

function classifyCyclone(windKts) {
  if (!Number.isFinite(windKts)) return { label: 'Active Storm', severity: 'moderate' };
  if (windKts >= 137) return { label: 'Category 5 Cyclone', severity: 'severe' };
  if (windKts >= 113) return { label: 'Category 4 Cyclone', severity: 'severe' };
  if (windKts >= 96) return { label: 'Category 3 Cyclone', severity: 'severe' };
  if (windKts >= 83) return { label: 'Category 2 Cyclone', severity: 'severe' };
  if (windKts >= 64) return { label: 'Category 1 Cyclone', severity: 'severe' };
  if (windKts >= 34) return { label: 'Tropical Storm', severity: 'moderate' };
  return { label: 'Tropical Depression', severity: 'advisory' };
}

function extractPointCoords(geometryItem) {
  if (!geometryItem || !geometryItem.coordinates) return null;
  if (geometryItem.type === 'Point' && geometryItem.coordinates.length >= 2) {
    const [lon, lat] = geometryItem.coordinates;
    if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon };
  }
  if (geometryItem.type === 'Polygon' && Array.isArray(geometryItem.coordinates[0])) {
    const ring = geometryItem.coordinates[0];
    if (ring.length === 0) return null;
    let sumLon = 0;
    let sumLat = 0;
    let count = 0;
    for (const pt of ring) {
      if (Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
        sumLon += pt[0];
        sumLat += pt[1];
        count += 1;
      }
    }
    if (count > 0) return { lat: sumLat / count, lon: sumLon / count };
  }
  return null;
}

function mapEonetCategory(catId) {
  switch (catId) {
    case 'severeStorms':
      return 'cyclone';
    case 'floods':
      return 'flood';
    case 'wildfires':
      return 'wildfire';
    case 'volcanoes':
      return 'volcano';
    case 'earthquakes':
      return 'earthquake';
    case 'landslides':
      return 'landslide';
    case 'drought':
      return 'drought';
    case 'tempExtremes':
      return 'extreme_temp';
    default:
      return 'other';
  }
}

/**
 * Fetches live global natural events from NASA EONET v3.
 */
async function fetchEonetEvents({ forceRefresh = false, signal } = {}) {
  if (!forceRefresh) {
    const cached = readCache(EONET_CACHE_KEY, EONET_TTL_MS);
    if (cached) return cached.data;
  }

  const res = await fetch(
    'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=150',
    { signal, cache: 'no-store' },
  );
  if (!res.ok) throw new Error(`NASA EONET returned ${res.status}`);
  const json = await res.json();
  const events = Array.isArray(json.events) ? json.events : [];

  const normalized = events
    .map((ev) => {
      const catId = ev.categories?.[0]?.id || 'other';
      const category = mapEonetCategory(catId);
      // Keep primary hazard types clearly surfaced
      if (!['cyclone', 'flood', 'wildfire', 'volcano', 'landslide', 'drought', 'extreme_temp'].includes(category)) {
        return null;
      }

      const geomList = Array.isArray(ev.geometry) ? ev.geometry : [];
      if (geomList.length === 0) return null;

      // Sort chronologically ascending so last item is the latest real-time position
      const sortedGeom = [...geomList].sort((a, b) => new Date(a.date) - new Date(b.date));
      const track = [];
      for (const g of sortedGeom) {
        const pt = extractPointCoords(g);
        if (pt) {
          track.push({
            lat: pt.lat,
            lon: pt.lon,
            date: g.date,
            magnitudeValue: g.magnitudeValue ?? null,
            magnitudeUnit: g.magnitudeUnit ?? null,
          });
        }
      }
      if (track.length === 0) return null;

      const latest = track[track.length - 1];
      let severity = 'advisory';
      let subtitle = ev.categories?.[0]?.title || 'Active Event';
      let windKts = null;
      let windKmh = null;

      if (category === 'cyclone') {
        if (latest.magnitudeUnit === 'kts' && Number.isFinite(latest.magnitudeValue)) {
          windKts = latest.magnitudeValue;
          windKmh = Math.round(windKts * 1.852);
        }
        const cls = classifyCyclone(windKts);
        subtitle = cls.label;
        severity = cls.severity;
      } else if (category === 'flood') {
        severity = 'moderate';
        subtitle = 'Active Flood Event';
      } else if (category === 'volcano') {
        severity = 'moderate';
        subtitle = 'Volcanic Activity';
      } else if (category === 'wildfire') {
        severity = 'advisory';
        subtitle = 'Active Wildfire';
      }

      return {
        id: `eonet-${ev.id}`,
        source: 'NASA EONET',
        sourceUrl: ev.sources?.[0]?.url || ev.link || 'https://eonet.gsfc.nasa.gov/',
        title: ev.title,
        category,
        categoryLabel: subtitle,
        severity,
        lat: latest.lat,
        lon: latest.lon,
        date: latest.date,
        track: category === 'cyclone' ? track : [],
        windKts,
        windKmh,
        magnitudeValue: latest.magnitudeValue,
        magnitudeUnit: latest.magnitudeUnit,
      };
    })
    .filter(Boolean);

  writeCache(EONET_CACHE_KEY, normalized);
  return normalized;
}

/**
 * Fetches live earthquakes nearby (2,500 km) + significant global M4.5+ earthquakes from USGS.
 */
async function fetchUsgsEarthquakes(lat, lon, { forceRefresh = false, signal } = {}) {
  const key = `${USGS_CACHE_PREFIX}${Number(lat).toFixed(1)}_${Number(lon).toFixed(1)}`;
  if (!forceRefresh) {
    const cached = readCache(key, USGS_TTL_MS);
    if (cached) return cached.data;
  }

  const nearbyParams = new URLSearchParams({
    format: 'geojson',
    latitude: String(lat),
    longitude: String(lon),
    maxradiuskm: '2500',
    minmagnitude: '2.5',
    orderby: 'time',
    limit: '24',
  });

  const [nearbyRes, dayRes, globalRes] = await Promise.allSettled([
    fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?${nearbyParams.toString()}`, {
      signal,
      cache: 'no-store',
    }),
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson', {
      signal,
      cache: 'no-store',
    }),
    fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson', {
      signal,
      cache: 'no-store',
    }),
  ]);

  const byId = new Map();

  const ingest = (features, isNearby) => {
    for (const f of features || []) {
      const coords = f.geometry?.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const [eLon, eLat, depthKm] = coords;
      const props = f.properties || {};
      const mag = Number(props.mag ?? 0);
      if (!Number.isFinite(eLat) || !Number.isFinite(eLon)) continue;
      const severity =
        props.tsunami === 1 || mag >= 6.0
          ? 'severe'
          : mag >= 4.8
            ? 'moderate'
            : 'advisory';

      if (!byId.has(f.id)) {
        byId.set(f.id, {
          id: `usgs-${f.id}`,
          source: 'USGS',
          sourceUrl: props.url || 'https://earthquake.usgs.gov/',
          title: props.place || props.title || 'Earthquake',
          category: 'earthquake',
          categoryLabel: `M ${mag.toFixed(1)} Earthquake`,
          severity,
          lat: eLat,
          lon: eLon,
          depthKm: Number.isFinite(depthKm) ? depthKm : null,
          magnitude: mag,
          tsunami: props.tsunami === 1,
          felt: props.felt ?? null,
          alert: props.alert || null,
          date: props.time ? new Date(props.time).toISOString() : new Date().toISOString(),
          track: [],
          isNearbyHint: isNearby,
        });
      }
    }
  };

  if (nearbyRes.status === 'fulfilled' && nearbyRes.value.ok) {
    const data = await nearbyRes.value.json();
    ingest(data.features, true);
  }
  if (dayRes.status === 'fulfilled' && dayRes.value.ok) {
    const data = await dayRes.value.json();
    ingest((data.features || []).slice(0, 28), false);
  }
  if (globalRes.status === 'fulfilled' && globalRes.value.ok) {
    const data = await globalRes.value.json();
    ingest((data.features || []).slice(0, 30), false);
  }

  if (
    byId.size === 0 &&
    nearbyRes.status === 'rejected' &&
    dayRes.status === 'rejected' &&
    globalRes.status === 'rejected'
  ) {
    throw new Error('USGS Earthquake feed unreachable');
  }

  const normalized = Array.from(byId.values()).sort(
    (a, b) => new Date(b.date) - new Date(a.date),
  );
  writeCache(key, normalized);
  return normalized;
}

/**
 * Fetches official real-time US National Weather Service active severe weather alerts
 * (only queried when coordinates fall inside US bounds; keyless & CORS-enabled).
 */
function isWithinUsBounds(lat, lon) {
  const conus = lat >= 24 && lat <= 50 && lon >= -125 && lon <= -66;
  const alaska = lat >= 51 && lat <= 72 && lon >= -170 && lon <= -129;
  const hawaii = lat >= 18.5 && lat <= 22.8 && lon >= -161 && lon <= -154;
  return conus || alaska || hawaii;
}

async function fetchNwsAlerts(lat, lon, { forceRefresh = false, signal } = {}) {
  if (!isWithinUsBounds(lat, lon)) return { supported: false, alerts: [] };
  const key = `${NWS_CACHE_PREFIX}${Number(lat).toFixed(2)}_${Number(lon).toFixed(2)}`;
  if (!forceRefresh) {
    const cached = readCache(key, NWS_TTL_MS);
    if (cached) return cached.data;
  }

  const res = await fetch(
    `https://api.weather.gov/alerts/active?point=${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`,
    {
      signal,
      cache: 'no-store',
      headers: { Accept: 'application/geo+json' },
    },
  );
  if (!res.ok) throw new Error(`NWS Alerts returned ${res.status}`);
  const data = await res.json();
  const alerts = (Array.isArray(data.features) ? data.features : []).map((f) => {
    const p = f.properties || {};
    return {
      id: f.id || p.id || Math.random().toString(36).slice(2),
      event: p.event || 'Weather Alert',
      headline: p.headline || p.event || 'Active NWS Warning',
      severity: p.severity || 'Moderate',
      urgency: p.urgency || '',
      certainty: p.certainty || '',
      areaDesc: p.areaDesc || '',
      description: p.description || '',
      instruction: p.instruction || '',
      sent: p.sent || null,
      expires: p.expires || null,
      senderName: p.senderName || 'National Weather Service',
    };
  });
  const payload = { supported: true, alerts };
  writeCache(key, payload);
  return payload;
}

/**
 * Fetches 15-day river discharge & flood forecast from Open-Meteo Flood API (GloFAS).
 */
async function fetchRiverFloodForecast(lat, lon, { forceRefresh = false, signal } = {}) {
  const key = `${FLOOD_CACHE_PREFIX}${Number(lat).toFixed(2)}_${Number(lon).toFixed(2)}`;
  if (!forceRefresh) {
    const cached = readCache(key, FLOOD_TTL_MS);
    if (cached) return cached.data;
  }

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    daily: 'river_discharge,river_discharge_mean,river_discharge_max',
    forecast_days: '15',
    timezone: 'auto',
  });

  const res = await fetch(`https://flood-api.open-meteo.com/v1/flood?${params.toString()}`, {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Open-Meteo Flood API returned ${res.status}`);
  const raw = await res.json();
  const daily = raw.daily || {};
  const times = Array.isArray(daily.time) ? daily.time : [];

  const series = times.map((date, i) => ({
    date,
    discharge: daily.river_discharge?.[i] ?? null,
    mean: daily.river_discharge_mean?.[i] ?? null,
    max: daily.river_discharge_max?.[i] ?? null,
  }));

  const validDischarges = series.map((d) => d.discharge).filter((v) => Number.isFinite(v));
  const validMeans = series.map((d) => d.mean).filter((v) => Number.isFinite(v));
  const validMaxes = series.map((d) => d.max).filter((v) => Number.isFinite(v));

  const currentDischarge = series[0]?.discharge ?? validDischarges[0] ?? null;
  const meanDischarge =
    validMeans.length > 0
      ? validMeans.reduce((a, b) => a + b, 0) / validMeans.length
      : null;
  const peakDischarge = validMaxes.length > 0 ? Math.max(...validMaxes) : (validDischarges.length > 0 ? Math.max(...validDischarges) : null);

  let riskLevel = 'Normal';
  let riskSeverity = 'low';
  let ratio = null;

  if (Number.isFinite(peakDischarge) && Number.isFinite(meanDischarge) && meanDischarge > 0) {
    ratio = peakDischarge / meanDischarge;
    if (peakDischarge >= 50 && ratio >= 3.0) {
      riskLevel = 'High Flood Risk';
      riskSeverity = 'severe';
    } else if (peakDischarge >= 25 && ratio >= 1.8) {
      riskLevel = 'Flood Watch';
      riskSeverity = 'moderate';
    } else if (peakDischarge >= 5 && ratio >= 1.5) {
      riskLevel = 'Minor Flow Rise';
      riskSeverity = 'advisory';
    } else {
      riskLevel = 'Normal Flow';
      riskSeverity = 'low';
    }
  } else if (validDischarges.length === 0) {
    riskLevel = 'No Major Basin';
    riskSeverity = 'low';
  }

  const result = {
    available: validDischarges.length > 0,
    currentDischarge,
    meanDischarge,
    peakDischarge,
    ratio,
    riskLevel,
    riskSeverity,
    series,
  };

  writeCache(key, result);
  return result;
}

/**
 * Computes exact storm, flood, convective, and composite disaster risk scores (0–100)
 * from forecasted meteorological extremes.
 */
function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function computeCellRisks({ maxGust, maxWind, minPressure, maxPrecip24h, maxCape }) {
  // Cyclone / Wind storm index (gusts, sustained winds, and pressure drop below 1013.25 hPa)
  const gustScore = clamp01((maxGust - 25) / 95) * 58;
  const windScore = clamp01((maxWind - 15) / 75) * 18;
  const pressureDeficit = Math.max(0, 1013.25 - minPressure);
  const pressureScore = clamp01(pressureDeficit / 38) * 34;
  const stormRisk = Math.min(100, gustScore + windScore + pressureScore);

  // Flood / Heavy Rain index (peak rolling 24h precipitation in mm)
  const rainScore = clamp01(maxPrecip24h / 95) * 85;
  const rainBoost = maxPrecip24h >= 50 ? clamp01((maxPrecip24h - 50) / 70) * 20 : 0;
  const floodRisk = Math.min(100, rainScore + rainBoost);

  // Convective / Severe Thunderstorm index (CAPE J/kg + gust + rain synergy)
  const capeScore = clamp01(maxCape / 2600) * 72;
  const convectiveRisk = Math.min(
    100,
    capeScore + clamp01((maxGust - 30) / 70) * 18 + clamp01(maxPrecip24h / 60) * 15,
  );

  // Combined meteorological disaster prediction score (0–100)
  const combinedRisk = Math.min(
    100,
    Math.max(stormRisk, floodRisk, convectiveRisk * 0.92) * 0.72 +
      (stormRisk * 0.36 + floodRisk * 0.36 + convectiveRisk * 0.28) * 0.36,
  );

  return {
    stormRisk: Number(stormRisk.toFixed(1)),
    floodRisk: Number(floodRisk.toFixed(1)),
    convectiveRisk: Number(convectiveRisk.toFixed(1)),
    combinedRisk: Number(combinedRisk.toFixed(1)),
  };
}

/**
 * Fetches a batched 5×5 regional disaster-prediction forecast grid from Open-Meteo
 * (~2,400 km × 2,800 km window centered on the selected city) in a single HTTP request.
 */
async function fetchRegionalPredictionGrid(lat, lon, { forceRefresh = false, signal } = {}) {
  const roundedLat = Math.round(lat / 2) * 2;
  const roundedLon = Math.round(lon / 2) * 2;
  const key = `${GRID_CACHE_PREFIX}${roundedLat}_${roundedLon}`;
  if (!forceRefresh) {
    const cached = readCache(key, GRID_TTL_MS);
    if (cached) return cached.data;
  }

  const latOffsets = [-12, -6, 0, 6, 12];
  const lonOffsets = [-14, -7, 0, 7, 14];
  const lats = [];
  const lons = [];

  for (const dLat of latOffsets) {
    const pLat = Math.max(-68, Math.min(68, Number(lat) + dLat));
    for (const dLon of lonOffsets) {
      let pLon = Number(lon) + dLon;
      if (pLon > 180) pLon -= 360;
      if (pLon < -180) pLon += 360;
      lats.push(pLat.toFixed(2));
      lons.push(pLon.toFixed(2));
    }
  }

  const params = new URLSearchParams({
    latitude: lats.join(','),
    longitude: lons.join(','),
    hourly: 'wind_speed_10m,wind_gusts_10m,pressure_msl,precipitation,cape',
    forecast_days: '2',
    timezone: 'GMT',
  });

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Regional prediction grid returned ${res.status}`);
  const raw = await res.json();
  const items = Array.isArray(raw) ? raw : [raw];

  const points = items.map((item, idx) => {
    const h = item.hourly || {};
    const winds = (h.wind_speed_10m || []).filter(Number.isFinite);
    const gusts = (h.wind_gusts_10m || []).filter(Number.isFinite);
    const pressures = (h.pressure_msl || []).filter(Number.isFinite);
    const precips = h.precipitation || [];
    const capes = (h.cape || []).filter(Number.isFinite);

    // Peak rolling 24-hour precipitation sum across the 48h window
    let maxPrecip24h = 0;
    for (let i = 0; i < precips.length; i++) {
      let sum = 0;
      const end = Math.min(precips.length, i + 24);
      for (let j = i; j < end; j++) {
        if (Number.isFinite(precips[j])) sum += precips[j];
      }
      if (sum > maxPrecip24h) maxPrecip24h = sum;
    }

    const maxWind = winds.length ? Math.max(...winds) : 0;
    const maxGust = gusts.length ? Math.max(...gusts) : maxWind;
    const minPressure = pressures.length ? Math.min(...pressures) : 1013.25;
    const maxCape = capes.length ? Math.max(...capes) : 0;

    const risks = computeCellRisks({ maxGust, maxWind, minPressure, maxPrecip24h, maxCape });

    return {
      lat: Number(item.latitude ?? lats[idx]),
      lon: Number(item.longitude ?? lons[idx]),
      maxWind: Number(maxWind.toFixed(1)),
      maxGust: Number(maxGust.toFixed(1)),
      minPressure: Number(minPressure.toFixed(1)),
      maxPrecip24h: Number(maxPrecip24h.toFixed(1)),
      maxCape: Math.round(maxCape),
      ...risks,
    };
  });

  const gridData = {
    centerLat: Number(lat),
    centerLon: Number(lon),
    horizonHours: 48,
    points,
    peakCombined: Math.max(...points.map((p) => p.combinedRisk), 0),
    peakGust: Math.max(...points.map((p) => p.maxGust), 0),
    peakRain24h: Math.max(...points.map((p) => p.maxPrecip24h), 0),
    minPressure: Math.min(...points.map((p) => p.minPressure), 1013.25),
    peakCape: Math.max(...points.map((p) => p.maxCape), 0),
  };

  writeCache(key, gridData);
  return gridData;
}

/**
 * Classifies a 0–100 disaster prediction risk score into human-readable tier & color.
 */
export function getRiskTier(score) {
  const s = Number(score ?? 0);
  if (s >= 78) return { label: 'Extreme', color: '#e879f9', severity: 'severe' };
  if (s >= 56) return { label: 'Severe', color: '#f43f5e', severity: 'severe' };
  if (s >= 34) return { label: 'Watch', color: '#f97316', severity: 'moderate' };
  if (s >= 16) return { label: 'Advisory', color: '#facc15', severity: 'advisory' };
  return { label: 'Normal', color: '#34d399', severity: 'low' };
}

/**
 * Loads all disaster & hazard feeds concurrently with graceful per-source fallbacks,
 * enriching every event with exact distance and bearing from the selected city.
 */
export async function fetchAllDisasters(lat, lon, { forceRefresh = false, signal } = {}) {
  const [eonetRes, usgsRes, floodRes, gridRes, nwsRes] = await Promise.allSettled([
    fetchEonetEvents({ forceRefresh, signal }),
    fetchUsgsEarthquakes(lat, lon, { forceRefresh, signal }),
    fetchRiverFloodForecast(lat, lon, { forceRefresh, signal }),
    fetchRegionalPredictionGrid(lat, lon, { forceRefresh, signal }),
    fetchNwsAlerts(lat, lon, { forceRefresh, signal }),
  ]);

  const errors = [];
  if (eonetRes.status === 'rejected' && eonetRes.reason?.name !== 'AbortError') {
    errors.push('NASA EONET storm/flood feed unavailable');
  }
  if (usgsRes.status === 'rejected' && usgsRes.reason?.name !== 'AbortError') {
    errors.push('USGS earthquake feed unavailable');
  }
  if (floodRes.status === 'rejected' && floodRes.reason?.name !== 'AbortError') {
    errors.push('Open-Meteo river flood forecast unavailable');
  }
  if (gridRes.status === 'rejected' && gridRes.reason?.name !== 'AbortError') {
    errors.push('Regional prediction grid unavailable');
  }

  const rawEvents = [
    ...(eonetRes.status === 'fulfilled' ? eonetRes.value : []),
    ...(usgsRes.status === 'fulfilled' ? usgsRes.value : []),
  ];

  // Enrich each event with exact distance & bearing from selected city
  const events = rawEvents
    .map((ev) => {
      const dist = distanceKm(lat, lon, ev.lat, ev.lon);
      const deg = bearingDegrees(lat, lon, ev.lat, ev.lon);
      return {
        ...ev,
        distanceKm: dist,
        bearingDeg: deg,
        bearingLabel: bearingToCardinal(deg),
        isNearby: dist <= 2500,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const riverFlood =
    floodRes.status === 'fulfilled'
      ? floodRes.value
      : {
          available: false,
          currentDischarge: null,
          meanDischarge: null,
          peakDischarge: null,
          ratio: null,
          riskLevel: 'Unavailable',
          riskSeverity: 'low',
          series: [],
        };

  const predictionGrid = gridRes.status === 'fulfilled' ? gridRes.value : null;
  const nwsPayload =
    nwsRes.status === 'fulfilled' ? nwsRes.value : { supported: false, alerts: [] };

  const nowTs = Date.now();
  const feedStatus = {
    eonet: {
      ok: eonetRes.status === 'fulfilled',
      count: eonetRes.status === 'fulfilled' ? eonetRes.value.length : 0,
      updatedAt: nowTs,
    },
    usgs: {
      ok: usgsRes.status === 'fulfilled',
      count: usgsRes.status === 'fulfilled' ? usgsRes.value.length : 0,
      updatedAt: nowTs,
    },
    flood: {
      ok: floodRes.status === 'fulfilled' && Boolean(floodRes.value?.available),
      updatedAt: nowTs,
    },
    grid: {
      ok: gridRes.status === 'fulfilled',
      points: gridRes.status === 'fulfilled' ? gridRes.value.points.length : 0,
      updatedAt: nowTs,
    },
    nws: {
      supported: nwsPayload.supported,
      ok: nwsRes.status === 'fulfilled',
      count: nwsPayload.alerts.length,
    },
  };

  return {
    events,
    riverFlood,
    predictionGrid,
    officialAlerts: nwsPayload.alerts,
    feedStatus,
    errors,
    fetchedAt: nowTs,
  };
}

export const DISASTER_META = {
  cyclone: { label: 'Cyclone / Storm', plural: 'Cyclones', color: '#f43f5e', bg: 'rgba(244,63,94,0.16)' },
  flood: { label: 'Flood', plural: 'Floods', color: '#38bdf8', bg: 'rgba(56,189,248,0.16)' },
  earthquake: { label: 'Earthquake', plural: 'Earthquakes', color: '#fbbf24', bg: 'rgba(251,191,36,0.16)' },
  wildfire: { label: 'Wildfire', plural: 'Wildfires', color: '#fb923c', bg: 'rgba(251,146,60,0.16)' },
  volcano: { label: 'Volcano', plural: 'Volcanoes', color: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
  landslide: { label: 'Landslide', plural: 'Landslides', color: '#a8a29e', bg: 'rgba(168,162,158,0.16)' },
  drought: { label: 'Drought', plural: 'Droughts', color: '#eab308', bg: 'rgba(234,179,8,0.16)' },
  extreme_temp: { label: 'Extreme Temp', plural: 'Temp Extremes', color: '#f97316', bg: 'rgba(249,115,22,0.16)' },
};
