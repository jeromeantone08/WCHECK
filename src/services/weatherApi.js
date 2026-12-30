/**
 * Open-Meteo Weather & Geocoding API client with a 10-minute client-side cache
 * (in-memory + localStorage) and graceful stale-cache fallback when offline.
 */

export const DEFAULT_LOCATION = {
  id: 'chennai-default',
  name: 'Chennai',
  admin1: 'Tamil Nadu',
  country: 'India',
  countryCode: 'IN',
  latitude: 13.0827,
  longitude: 80.2707,
  timezone: 'Asia/Kolkata',
};

const CACHE_PREFIX = 'wcheck_cache_v2_';
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes for live weather freshness
const memoryCache = new Map();

function getCacheKey(lat, lon) {
  return `${CACHE_PREFIX}${Number(lat).toFixed(2)}_${Number(lon).toFixed(2)}`;
}

function readCacheEntry(key) {
  const mem = memoryCache.get(key);
  if (mem) return mem;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data && parsed.fetchedAt) {
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore malformed storage
  }
  return null;
}

function writeCacheEntry(key, data) {
  const entry = { data, fetchedAt: Date.now() };
  memoryCache.set(key, entry);
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
    // Prune older entries to keep localStorage tidy (keep up to 12 locations)
    const keys = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
    }
    if (keys.length > 12) {
      const sorted = keys
        .map((k) => {
          try {
            const p = JSON.parse(window.localStorage.getItem(k) || '{}');
            return { k, t: p.fetchedAt || 0 };
          } catch {
            return { k, t: 0 };
          }
        })
        .sort((a, b) => a.t - b.t);
      sorted.slice(0, keys.length - 12).forEach(({ k }) => {
        window.localStorage.removeItem(k);
        memoryCache.delete(k);
      });
    }
  } catch {
    // ignore storage quota errors
  }
  return entry;
}

/**
 * Normalizes Open-Meteo response into clean, timezone-accurate structures.
 */
function normalizeWeatherResponse(raw) {
  const { current, hourly, daily, timezone, timezone_abbreviation } = raw;

  // Match the current local hour string (e.g. "2026-12-30T19") against hourly.time
  const currentHourPrefix = (current?.time || '').slice(0, 13);
  let currentHourIdx = hourly.time.findIndex((t) => t.slice(0, 13) === currentHourPrefix);
  if (currentHourIdx === -1) {
    // fallback: nearest hour <= current.time
    const idx = hourly.time.findIndex((t) => t >= (current?.time || ''));
    currentHourIdx = idx === -1 ? 0 : idx;
  }

  const currentVisibilityMeters = hourly.visibility?.[currentHourIdx] ?? 10000;
  const currentUv = hourly.uv_index?.[currentHourIdx] ?? 0;
  const currentPrecipProb = hourly.precipitation_probability?.[currentHourIdx] ?? 0;
  const currentDewPoint =
    current.dew_point_2m ?? hourly.dew_point_2m?.[currentHourIdx] ?? null;

  // Next 24 hours starting from the city's current local hour
  const next24Hours = hourly.time.slice(currentHourIdx, currentHourIdx + 24).map((time, offset) => {
    const i = currentHourIdx + offset;
    return {
      time,
      isNow: offset === 0,
      temperature: hourly.temperature_2m?.[i],
      apparentTemperature: hourly.apparent_temperature?.[i],
      dewPoint: hourly.dew_point_2m?.[i] ?? null,
      humidity: hourly.relative_humidity_2m?.[i],
      precipitationProbability: hourly.precipitation_probability?.[i] ?? 0,
      precipitation: hourly.precipitation?.[i] ?? 0,
      cloudCover: hourly.cloud_cover?.[i] ?? 0,
      weatherCode: hourly.weather_code?.[i] ?? current.weather_code,
      uvIndex: hourly.uv_index?.[i] ?? 0,
      windSpeed: hourly.wind_speed_10m?.[i] ?? 0,
      windDirection: hourly.wind_direction_10m?.[i] ?? 0,
      visibilityKm: (hourly.visibility?.[i] ?? 10000) / 1000,
      isDay: hourly.is_day?.[i] === 1,
    };
  });

  // 15-day forecast strictly matching city's local date via timezone=auto
  const dailyForecast = (daily.time || []).slice(0, 15).map((date, i) => ({
    date,
    weatherCode: daily.weather_code?.[i] ?? 0,
    tempMax: daily.temperature_2m_max?.[i],
    tempMin: daily.temperature_2m_min?.[i],
    apparentMax: daily.apparent_temperature_max?.[i],
    apparentMin: daily.apparent_temperature_min?.[i],
    sunrise: daily.sunrise?.[i],
    sunset: daily.sunset?.[i],
    daylightDuration: daily.daylight_duration?.[i] ?? null,
    uvIndexMax: daily.uv_index_max?.[i] ?? 0,
    precipitationSum: daily.precipitation_sum?.[i] ?? 0,
    rainSum: daily.rain_sum?.[i] ?? 0,
    precipitationProbabilityMax: daily.precipitation_probability_max?.[i] ?? 0,
    windSpeedMax: daily.wind_speed_10m_max?.[i] ?? 0,
    windGustsMax: daily.wind_gusts_10m_max?.[i] ?? 0,
    windDirectionDominant: daily.wind_direction_10m_dominant?.[i] ?? 0,
  }));

  return {
    timezone: timezone || 'auto',
    timezoneAbbreviation: timezone_abbreviation || '',
    latitude: raw.latitude,
    longitude: raw.longitude,
    elevation: raw.elevation,
    current: {
      time: current.time,
      isDay: current.is_day === 1,
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature,
      dewPoint: currentDewPoint,
      humidity: current.relative_humidity_2m,
      precipitation: current.precipitation ?? 0,
      rain: current.rain ?? 0,
      showers: current.showers ?? 0,
      snowfall: current.snowfall ?? 0,
      precipitationProbability: currentPrecipProb,
      weatherCode: current.weather_code ?? 0,
      cloudCover: current.cloud_cover ?? 0,
      pressure: current.pressure_msl ?? current.surface_pressure ?? 1013,
      surfacePressure: current.surface_pressure ?? null,
      windSpeed: current.wind_speed_10m ?? 0,
      windDirection: current.wind_direction_10m ?? 0,
      windGusts: current.wind_gusts_10m ?? 0,
      visibilityMeters: currentVisibilityMeters,
      visibilityKm: currentVisibilityMeters / 1000,
      uvIndex: currentUv,
      tempMax: dailyForecast[0]?.tempMax,
      tempMin: dailyForecast[0]?.tempMin,
      sunrise: dailyForecast[0]?.sunrise,
      sunset: dailyForecast[0]?.sunset,
      daylightDuration: dailyForecast[0]?.daylightDuration,
    },
    hourly: next24Hours,
    daily: dailyForecast,
  };
}

/**
 * Fetches live weather for coordinates with 10-minute client cache.
 */
export async function fetchWeather(lat, lon, { forceRefresh = false, signal } = {}) {
  const key = getCacheKey(lat, lon);
  const cached = readCacheEntry(key);
  const isFresh = cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS;

  if (isFresh && !forceRefresh) {
    return {
      weather: cached.data,
      fetchedAt: cached.fetchedAt,
      fromCache: true,
      isStale: false,
    };
  }

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    forecast_days: '15',
    timezone: 'auto',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'dew_point_2m',
      'is_day',
      'precipitation',
      'rain',
      'showers',
      'snowfall',
      'weather_code',
      'cloud_cover',
      'pressure_msl',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'dew_point_2m',
      'apparent_temperature',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'visibility',
      'uv_index',
      'wind_speed_10m',
      'wind_direction_10m',
      'is_day',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'apparent_temperature_max',
      'apparent_temperature_min',
      'sunrise',
      'sunset',
      'daylight_duration',
      'uv_index_max',
      'precipitation_sum',
      'rain_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_direction_10m_dominant',
      'wind_gusts_10m_max',
    ].join(','),
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  try {
    const res = await fetch(url, { signal, cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Weather service returned status ${res.status}`);
    }
    const raw = await res.json();
    if (!raw?.current || !raw?.daily || !raw?.hourly) {
      throw new Error('Incomplete weather data received');
    }
    const normalized = normalizeWeatherResponse(raw);
    const saved = writeCacheEntry(key, normalized);
    return {
      weather: normalized,
      fetchedAt: saved.fetchedAt,
      fromCache: false,
      isStale: false,
    };
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    if (cached) {
      return {
        weather: cached.data,
        fetchedAt: cached.fetchedAt,
        fromCache: true,
        isStale: true,
        error: err.message || 'Unable to reach weather service',
      };
    }
    throw err;
  }
}

/**
 * Searches cities via Open-Meteo Geocoding API (no API key required).
 */
export async function searchCities(query, { signal } = {}) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '6',
    language: 'en',
    format: 'json',
  });

  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`, {
    signal,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('City search is currently unavailable');
  }
  const data = await res.json();
  if (!Array.isArray(data.results)) return [];

  return data.results.map((item) => ({
    id: `${item.id || `${item.latitude}_${item.longitude}`}`,
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    countryCode: item.country_code || '',
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone || 'auto',
  }));
}

/**
 * Reverse geocodes browser geolocation coordinates to a readable city name.
 */
export async function reverseGeocode(lat, lon, { signal } = {}) {
  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      localityLanguage: 'en',
    });
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?${params.toString()}`,
      { signal, cache: 'no-store' },
    );
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = await res.json();
    const cityName =
      data.city ||
      data.locality ||
      data.principalSubdivision ||
      'Current Location';
    return {
      id: `gps-${lat.toFixed(3)}-${lon.toFixed(3)}`,
      name: cityName,
      admin1: data.principalSubdivision && data.principalSubdivision !== cityName ? data.principalSubdivision : '',
      country: data.countryName || '',
      countryCode: data.countryCode || '',
      latitude: lat,
      longitude: lon,
      timezone: 'auto',
      isCurrentLocation: true,
    };
  } catch {
    return {
      id: `gps-${lat.toFixed(3)}-${lon.toFixed(3)}`,
      name: 'Current Location',
      admin1: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      country: '',
      countryCode: '',
      latitude: lat,
      longitude: lon,
      timezone: 'auto',
      isCurrentLocation: true,
    };
  }
}
