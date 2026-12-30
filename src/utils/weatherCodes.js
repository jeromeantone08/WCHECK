/**
 * WMO Weather Interpretation Codes mapped to human labels, icon kinds,
 * and atmospheric animation themes for WCHECK.
 */
export const WEATHER_CODES = {
  0: { label: 'Clear sky', shortLabel: 'Clear', icon: 'clear', theme: 'clear' },
  1: { label: 'Mainly clear', shortLabel: 'Mainly Clear', icon: 'mainly-clear', theme: 'clear' },
  2: { label: 'Partly cloudy', shortLabel: 'Partly Cloudy', icon: 'partly-cloudy', theme: 'cloudy' },
  3: { label: 'Overcast', shortLabel: 'Overcast', icon: 'cloudy', theme: 'cloudy' },
  45: { label: 'Foggy', shortLabel: 'Fog', icon: 'fog', theme: 'cloudy' },
  48: { label: 'Depositing rime fog', shortLabel: 'Rime Fog', icon: 'fog', theme: 'cloudy' },
  51: { label: 'Light drizzle', shortLabel: 'Drizzle', icon: 'drizzle', theme: 'rain', intensity: 'light' },
  53: { label: 'Moderate drizzle', shortLabel: 'Drizzle', icon: 'drizzle', theme: 'rain', intensity: 'light' },
  55: { label: 'Dense drizzle', shortLabel: 'Heavy Drizzle', icon: 'drizzle', theme: 'rain', intensity: 'medium' },
  56: { label: 'Light freezing drizzle', shortLabel: 'Freezing Drizzle', icon: 'sleet', theme: 'rain', intensity: 'light' },
  57: { label: 'Dense freezing drizzle', shortLabel: 'Freezing Drizzle', icon: 'sleet', theme: 'rain', intensity: 'medium' },
  61: { label: 'Slight rain', shortLabel: 'Light Rain', icon: 'rain', theme: 'rain', intensity: 'medium' },
  63: { label: 'Moderate rain', shortLabel: 'Rain', icon: 'rain', theme: 'rain', intensity: 'medium' },
  65: { label: 'Heavy rain', shortLabel: 'Heavy Rain', icon: 'heavy-rain', theme: 'rain', intensity: 'heavy' },
  66: { label: 'Light freezing rain', shortLabel: 'Freezing Rain', icon: 'sleet', theme: 'rain', intensity: 'medium' },
  67: { label: 'Heavy freezing rain', shortLabel: 'Freezing Rain', icon: 'sleet', theme: 'rain', intensity: 'heavy' },
  71: { label: 'Slight snowfall', shortLabel: 'Light Snow', icon: 'snow', theme: 'snow', intensity: 'light' },
  73: { label: 'Moderate snowfall', shortLabel: 'Snow', icon: 'snow', theme: 'snow', intensity: 'medium' },
  75: { label: 'Heavy snowfall', shortLabel: 'Heavy Snow', icon: 'snow', theme: 'snow', intensity: 'heavy' },
  77: { label: 'Snow grains', shortLabel: 'Snow Grains', icon: 'snow', theme: 'snow', intensity: 'light' },
  80: { label: 'Slight rain showers', shortLabel: 'Showers', icon: 'rain', theme: 'rain', intensity: 'medium' },
  81: { label: 'Moderate rain showers', shortLabel: 'Rain Showers', icon: 'rain', theme: 'rain', intensity: 'heavy' },
  82: { label: 'Violent rain showers', shortLabel: 'Downpour', icon: 'heavy-rain', theme: 'rain', intensity: 'heavy' },
  85: { label: 'Slight snow showers', shortLabel: 'Snow Showers', icon: 'snow', theme: 'snow', intensity: 'medium' },
  86: { label: 'Heavy snow showers', shortLabel: 'Heavy Snow', icon: 'snow', theme: 'snow', intensity: 'heavy' },
  95: { label: 'Thunderstorm', shortLabel: 'Thunderstorm', icon: 'thunderstorm', theme: 'thunderstorm', intensity: 'heavy' },
  96: { label: 'Thunderstorm with slight hail', shortLabel: 'T-Storm & Hail', icon: 'thunderstorm', theme: 'thunderstorm', intensity: 'heavy' },
  99: { label: 'Thunderstorm with heavy hail', shortLabel: 'Severe Storm', icon: 'thunderstorm', theme: 'thunderstorm', intensity: 'heavy' },
};

export function getWeatherInfo(code) {
  return (
    WEATHER_CODES[code] || {
      label: 'Partly cloudy',
      shortLabel: 'Cloudy',
      icon: 'partly-cloudy',
      theme: 'cloudy',
      intensity: 'medium',
    }
  );
}

/**
 * Returns theme color for browser meta tag matching the current atmosphere.
 */
export function getThemeColor(theme, isDay) {
  if (theme === 'thunderstorm') return '#03050c';
  if (theme === 'rain') return isDay ? '#1f334a' : '#040812';
  if (theme === 'cloudy') return isDay ? '#334e68' : '#060b16';
  if (theme === 'snow') return isDay ? '#3b526b' : '#070c18';
  // clear
  return isDay ? '#1a6ec4' : '#02050d';
}
