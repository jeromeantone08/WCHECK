import { useRef } from 'react';
import { Clock, ChevronLeft, ChevronRight, Droplets, Wind } from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { formatTempExact, formatHourLabel, getWindDirection } from '../utils/format';
import { getWeatherInfo } from '../utils/weatherCodes';

export default function HourlyForecast({ hours = [], unit, motionEnabled }) {
  const scrollRef = useRef(null);

  const scrollByAmount = (direction) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: direction * 340, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="24-hour forecast"
      className="glass-panel rounded-[26px] p-4 sm:p-5 lg:p-6 animate-fade-up"
      style={{ animationDelay: '60ms' }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-white/12 text-sky-200">
            <Clock size={15} />
          </span>
          <div>
            <h2 className="font-display text-sm sm:text-base font-semibold text-white tracking-tight">
              24-Hour Forecast
            </h2>
            <p className="text-[11px] text-white/60">City local time • Scroll horizontally</p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Scroll hourly forecast left"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/85 transition-colors cursor-pointer"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Scroll hourly forecast right"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/85 transition-colors cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-2 snap-x snap-mandatory slim-scrollbar"
      >
        {hours.map((hour) => {
          const info = getWeatherInfo(hour.weatherCode);
          return (
            <div
              key={hour.time}
              className={`snap-start shrink-0 w-[86px] sm:w-[94px] rounded-2xl px-2.5 py-3.5 flex flex-col items-center justify-between gap-1.5 transition-all duration-200 hover:-translate-y-1 border ${
                hour.isNow
                  ? 'bg-white/20 border-white/40 shadow-[0_10px_28px_-10px_rgba(125,211,252,0.45)]'
                  : 'bg-white/6 border-white/10 hover:bg-white/12'
              }`}
              title={`${hour.isNow ? 'Now' : formatHourLabel(hour.time)} — ${info.label} • Temp ${formatTempExact(hour.temperature, unit)}${unit} (Feels ${formatTempExact(hour.apparentTemperature, unit)}${unit}) • Wind ${Number(hour.windSpeed ?? 0).toFixed(1)} km/h ${getWindDirection(hour.windDirection)} • Precip ${Number(hour.precipitation ?? 0).toFixed(1)} mm (${Math.round(hour.precipitationProbability)}%)`}
            >
              <span
                className={`text-xs font-medium tabular-nums ${
                  hour.isNow ? 'text-white font-semibold' : 'text-white/75'
                }`}
              >
                {hour.isNow ? 'Now' : formatHourLabel(hour.time)}
              </span>

              <WeatherIcon
                code={hour.weatherCode}
                isDay={hour.isDay}
                size={34}
                animated={motionEnabled}
              />

              <div className="h-4 flex items-center justify-center">
                {hour.precipitationProbability >= 10 || hour.precipitation > 0 ? (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-200 tabular-nums">
                    <Droplets size={10} />
                    {Math.round(hour.precipitationProbability)}%
                  </span>
                ) : (
                  <span className="text-[11px] text-white/30">0%</span>
                )}
              </div>

              <span className="font-display text-base font-semibold text-white tabular-nums">
                {formatTempExact(hour.temperature, unit)}
              </span>

              <span className="inline-flex items-center gap-1 text-[10px] text-white/55 tabular-nums">
                <Wind size={10} className="text-teal-200/75" />
                {Math.round(hour.windSpeed ?? 0)} km/h
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
