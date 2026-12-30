export function formatTemp(celsius, unit = 'C') {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) return '--';
  const val = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
  return `${Math.round(val)}°`;
}

export function formatTempExact(celsius, unit = 'C') {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) return '--';
  const val = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
  return `${val.toFixed(1)}°`;
}

export function splitTempExact(celsius, unit = 'C') {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) {
    return { whole: '--', decimal: '' };
  }
  const val = unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
  const fixed = val.toFixed(1);
  const [whole, decimal] = fixed.split('.');
  return { whole, decimal };
}

export function formatCoords(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return '';
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

export function formatDurationSeconds(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--';
  const totalMins = Math.round(seconds / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs}h ${mins}m`;
}

export function getCloudCoverLabel(pct) {
  if (!Number.isFinite(pct)) return 'Unknown';
  if (pct <= 10) return 'Clear';
  if (pct <= 30) return 'Few clouds';
  if (pct <= 60) return 'Scattered clouds';
  if (pct <= 85) return 'Mostly cloudy';
  return 'Overcast';
}

export function getDewPointComfort(celsius) {
  if (!Number.isFinite(celsius)) return 'Normal';
  if (celsius < 10) return 'Dry & crisp';
  if (celsius < 16) return 'Comfortable';
  if (celsius < 20) return 'Slightly muggy';
  if (celsius < 24) return 'Humid & sticky';
  return 'Oppressive';
}

export function buildWeatherSummary(current, conditionLabel, unit = 'C') {
  const parts = [];
  parts.push(
    `${conditionLabel} with ${Math.round(current.cloudCover ?? 0)}% cloud cover`,
  );
  if ((current.precipitation ?? 0) > 0) {
    parts.push(`and ${current.precipitation.toFixed(2).replace(/\.?0+$/, '')} mm active precipitation`);
  } else if ((current.precipitationProbability ?? 0) >= 20) {
    parts.push(`and a ${Math.round(current.precipitationProbability)}% chance of rain this hour`);
  }
  const windDir = getWindDirection(current.windDirection);
  const windSpeed = Number(current.windSpeed ?? 0).toFixed(1);
  const feels = formatTempExact(current.apparentTemperature, unit);
  return `${parts.join(' ')}. Feels like ${feels}${unit} with ${windDir} winds at ${windSpeed} km/h.`;
}

export function convertTempNumber(celsius, unit = 'C') {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) return 0;
  return unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
}

export function getWindDirection(deg) {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return 'N';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
}

export function getUvMeta(uv) {
  const value = Number.isFinite(uv) ? uv : 0;
  if (value <= 2) return { label: 'Low', color: '#34d399', advice: 'Minimal protection needed outdoors.' };
  if (value <= 5) return { label: 'Moderate', color: '#facc15', advice: 'Wear sunglasses and SPF 30+ at midday.' };
  if (value <= 7) return { label: 'High', color: '#fb923c', advice: 'Seek shade during peak sun hours.' };
  if (value <= 10) return { label: 'Very High', color: '#f87171', advice: 'Limit direct exposure between 10am–4pm.' };
  return { label: 'Extreme', color: '#e879f9', advice: 'Avoid direct sun; full protection advised.' };
}

export function getHumidityLabel(humidity) {
  if (humidity < 30) return 'Dry air';
  if (humidity < 55) return 'Comfortable';
  if (humidity < 70) return 'Slightly humid';
  if (humidity < 85) return 'Humid';
  return 'Very humid';
}

export function getPressureLabel(hpa) {
  if (hpa < 1005) return 'Low';
  if (hpa <= 1020) return 'Normal';
  return 'High';
}

export function getVisibilityLabel(km) {
  if (km >= 10) return 'Clear view';
  if (km >= 5) return 'Good visibility';
  if (km >= 2) return 'Light haze';
  return 'Low visibility';
}

/**
 * Formats an Open-Meteo local ISO timestamp ("2026-12-30T19:45") into "7:45 PM"
 * without shifting to the browser's timezone.
 */
export function formatLocalTimeFromIso(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '--:--';
  const timePart = isoStr.includes('T') ? isoStr.split('T')[1] : isoStr;
  const [hhStr, mmStr] = timePart.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr || '0');
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '--:--';
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${period}`;
}

/**
 * Formats an Open-Meteo local ISO hour ("2026-12-30T19:00") into "7 PM".
 */
export function formatHourLabel(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '--';
  const timePart = isoStr.includes('T') ? isoStr.split('T')[1] : isoStr;
  const hh = Number(timePart.split(':')[0]);
  if (Number.isNaN(hh)) return '--';
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12} ${period}`;
}

/**
 * Parses an Open-Meteo YYYY-MM-DD date string safely without timezone drift.
 */
export function formatDayInfo(dateStr, index) {
  if (!dateStr) return { dayLabel: '--', shortDate: '--', fullDate: '--' };
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(dt);
  const weekdayLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(dt);
  const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(dt);
  const dayLabel = index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : weekdayShort;
  return {
    dayLabel,
    weekdayLong,
    shortDate,
    fullDate: `${weekdayLong}, ${shortDate}`,
  };
}

/**
 * Returns live formatted date and clock in the city's IANA timezone.
 */
export function formatCityClock(timezone, now = new Date()) {
  try {
    const time = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: timezone || undefined,
    }).format(now);
    const date = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      timeZone: timezone || undefined,
    }).format(now);
    return { time, date };
  } catch {
    return {
      time: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      date: now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
    };
  }
}

/**
 * Converts a local ISO time string "YYYY-MM-DDTHH:mm" to minutes since midnight.
 */
export function isoTimeToMinutes(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return 0;
  const part = isoStr.includes('T') ? isoStr.split('T')[1] : isoStr;
  const [hh, mm] = part.split(':').map(Number);
  return (hh || 0) * 60 + (mm || 0);
}

/**
 * Returns daylight duration label between sunrise and sunset ISO strings.
 */
export function getDaylightDuration(sunriseIso, sunsetIso) {
  const diff = isoTimeToMinutes(sunsetIso) - isoTimeToMinutes(sunriseIso);
  if (diff <= 0) return '--';
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return `${hrs}h ${mins}m`;
}

/**
 * Maps a temperature in Celsius to an intuitive color stop for forecast range bars.
 */
export function tempToColor(celsius) {
  if (celsius <= 0) return '#60a5fa';
  if (celsius <= 10) return '#38bdf8';
  if (celsius <= 18) return '#2dd4bf';
  if (celsius <= 25) return '#facc15';
  if (celsius <= 32) return '#fb923c';
  return '#f43f5e';
}

export function formatRelativeAge(timestampMs) {
  if (!timestampMs) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  return hrs === 1 ? '1 hr ago' : `${hrs} hrs ago`;
}
