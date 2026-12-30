import { useEffect, useState } from 'react';
import {
  MapPin,
  Droplets,
  Wind,
  Sunrise,
  Sunset,
  ArrowUp,
  ArrowDown,
  Thermometer,
  Clock,
} from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { getWeatherInfo } from '../utils/weatherCodes';
import {
  formatTempExact,
  splitTempExact,
  formatCityClock,
  formatLocalTimeFromIso,
  formatCoords,
  getWindDirection,
  buildWeatherSummary,
} from '../utils/format';

export default function CurrentWeatherHero({
  location,
  weather,
  unit,
  motionEnabled,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const current = weather.current;
  const info = getWeatherInfo(current.weatherCode);
  const { time: localClock, date: localDate } = formatCityClock(weather.timezone, now);
  const subtitleParts = [location.admin1, location.country].filter(Boolean);
  const { whole: tempWhole, decimal: tempDecimal } = splitTempExact(current.temperature, unit);
  const summary = buildWeatherSummary(current, info.label, unit);
  const coordsLabel = formatCoords(weather.latitude, weather.longitude);
  const elevationLabel = Number.isFinite(weather.elevation) ? `${Math.round(weather.elevation)} m` : null;

  return (
    <section
      aria-label="Current weather conditions"
      className="glass-panel glass-sheen rounded-[28px] p-5 sm:p-7 lg:p-8 relative overflow-hidden animate-fade-up"
    >
      {/* Soft top edge light sheen */}
      <div
        className="pointer-events-none absolute -top-24 left-1/4 w-2/3 h-40 rounded-full opacity-25 blur-3xl"
        style={{
          background: current.isDay
            ? 'radial-gradient(circle, rgba(254, 240, 138, 0.55), transparent 70%)'
            : 'radial-gradient(circle, rgba(125, 211, 252, 0.45), transparent 70%)',
        }}
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        {/* Left: Location + Temperature + Condition */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/14 border border-white/18 text-xs font-medium text-white/95">
              <MapPin size={12} className="text-sky-200" />
              {location.isCurrentLocation ? 'Current Location' : 'Selected City'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/14 text-xs text-white/85 tabular-nums">
              <Clock size={12} className="text-white/70" />
              {localClock}
              {weather.timezoneAbbreviation ? ` ${weather.timezoneAbbreviation}` : ''}
            </span>
          </div>

          <div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-tight flex items-center gap-2.5 flex-wrap">
              <span>{location.name}</span>
              {location.countryCode && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-white/14 border border-white/20 text-[11px] sm:text-xs font-semibold tracking-wider text-white/90 uppercase align-middle">
                  {location.countryCode}
                </span>
              )}
            </h1>
            <p className="text-sm sm:text-[15px] text-white/75 mt-1">
              {subtitleParts.length > 0 ? `${subtitleParts.join(', ')} • ` : ''}
              {localDate}
            </p>
          </div>

          <div className="flex items-center gap-4 sm:gap-6 mt-1">
            <div className="flex items-start">
              <span className="font-display text-7xl sm:text-8xl lg:text-[104px] font-semibold tracking-tighter leading-none text-white tabular-nums drop-shadow-sm">
                {tempWhole}
              </span>
              <div className="flex flex-col items-start mt-2 ml-0.5 leading-none">
                <span className="font-display text-3xl sm:text-4xl font-medium text-white/85">
                  °{unit}
                </span>
                {tempDecimal && (
                  <span
                    className="font-display text-base sm:text-lg font-medium text-white/60 tabular-nums mt-1"
                    title="Exact temperature reading"
                  >
                    .{tempDecimal}°
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-start gap-1">
              <WeatherIcon
                code={current.weatherCode}
                isDay={current.isDay}
                size={76}
                animated={motionEnabled}
                className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_8px_20px_rgba(0,0,0,0.28)]"
              />
              <span className="text-base sm:text-lg font-semibold text-white">
                {info.label}
              </span>
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm text-white/82 tabular-nums">
                <span className="inline-flex items-center gap-0.5">
                  <ArrowUp size={13} className="text-amber-200" />
                  {formatTempExact(current.tempMax, unit)}
                </span>
                <span className="opacity-45">•</span>
                <span className="inline-flex items-center gap-0.5">
                  <ArrowDown size={13} className="text-sky-200" />
                  {formatTempExact(current.tempMin, unit)}
                </span>
              </span>
            </div>
          </div>

          {/* Exact Conditions Summary + Observation Metadata */}
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs sm:text-[13px] text-white/80 leading-relaxed">
              {summary}
            </p>
            <p className="text-[11px] text-white/55 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>Observed {formatLocalTimeFromIso(current.time)}</span>
              {coordsLabel && (
                <>
                  <span className="opacity-40">•</span>
                  <span>{coordsLabel}</span>
                </>
              )}
              {elevationLabel && (
                <>
                  <span className="opacity-40">•</span>
                  <span>Elev {elevationLabel}</span>
                </>
              )}
              <span className="opacity-40">•</span>
              <span>WMO {current.weatherCode}</span>
            </p>
          </div>
        </div>

        {/* Right: Quick Highlight Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 lg:w-[340px] shrink-0">
          <div className="glass-panel-subtle rounded-2xl p-3.5 flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-white/65">
              <Thermometer size={13} className="text-amber-200" />
              Feels Like
            </span>
            <span className="font-display text-xl sm:text-2xl font-semibold text-white tabular-nums">
              {formatTempExact(current.apparentTemperature, unit)}
              <span className="text-xs font-normal text-white/65 ml-0.5">{unit}</span>
            </span>
          </div>

          <div className="glass-panel-subtle rounded-2xl p-3.5 flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-white/65">
              <Droplets size={13} className="text-sky-300" />
              Humidity
            </span>
            <span className="font-display text-xl sm:text-2xl font-semibold text-white tabular-nums">
              {Math.round(current.humidity)}%
            </span>
            {current.dewPoint !== null && current.dewPoint !== undefined && (
              <span className="text-[11px] text-white/60 tabular-nums">
                Dew {formatTempExact(current.dewPoint, unit)}{unit}
              </span>
            )}
          </div>

          <div className="glass-panel-subtle rounded-2xl p-3.5 flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-white/65">
              <Wind size={13} className="text-teal-200" />
              Wind
            </span>
            <span className="font-display text-xl sm:text-2xl font-semibold text-white tabular-nums">
              {Number(current.windSpeed ?? 0).toFixed(1)}
              <span className="text-xs font-normal text-white/70 ml-1">km/h</span>
            </span>
            <span className="text-[11px] text-white/60 tabular-nums">
              {getWindDirection(current.windDirection)} ({Math.round(current.windDirection ?? 0)}°)
            </span>
          </div>

          <div className="glass-panel-subtle rounded-2xl p-3.5 flex flex-col gap-1.5 justify-center">
            <div className="flex items-center justify-between text-xs text-white/85 tabular-nums">
              <span className="inline-flex items-center gap-1 text-amber-200">
                <Sunrise size={13} />
                Rise
              </span>
              <span className="font-medium">{formatLocalTimeFromIso(current.sunrise)}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-white/85 tabular-nums">
              <span className="inline-flex items-center gap-1 text-orange-300">
                <Sunset size={13} />
                Set
              </span>
              <span className="font-medium">{formatLocalTimeFromIso(current.sunset)}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
