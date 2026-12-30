import { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  DISASTER_META,
  distanceKm,
  bearingDegrees,
  bearingToCardinal,
  getRiskTier,
} from '../services/disasterApi';
import { formatCoords } from '../utils/format';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Multi-stop RGBA color ramps tailored strictly for Disaster Prediction
 * (distinct from Windy's wind/temp palette — tuned for alert severity clarity).
 */
const LAYER_CONFIG = {
  combined: {
    label: 'Disaster Risk',
    unit: '/100',
    min: 0,
    max: 100,
    ticks: ['0', '25', '50', '75', '100'],
    stops: [
      [0.0, [16, 185, 129, 0]],
      [0.14, [16, 185, 129, 52]],   // Normal emerald wash
      [0.32, [234, 179, 8, 96]],    // Advisory amber
      [0.54, [249, 115, 22, 134]],  // Watch orange
      [0.76, [244, 63, 94, 162]],   // Severe crimson
      [1.0, [217, 70, 239, 184]],   // Extreme magenta
    ],
    legendCss:
      'linear-gradient(90deg, rgba(16,185,129,0.22) 0%, #10b981 18%, #eab308 38%, #f97316 58%, #f43f5e 78%, #d946ef 100%)',
  },
  cyclone: {
    label: 'Wind Gusts & Storm',
    unit: 'km/h',
    min: 0,
    max: 120,
    ticks: ['0', '30', '60', '90', '120+'],
    stops: [
      [0.0, [14, 165, 233, 0]],
      [0.2, [56, 189, 248, 56]],
      [0.42, [45, 212, 191, 90]],
      [0.62, [250, 204, 21, 124]],
      [0.8, [249, 115, 22, 152]],
      [1.0, [244, 63, 94, 182]],
    ],
    legendCss:
      'linear-gradient(90deg, rgba(56,189,248,0.18) 0%, #38bdf8 22%, #2dd4bf 44%, #facc15 64%, #f97316 82%, #f43f5e 100%)',
  },
  flood: {
    label: '24h Flood Rain',
    unit: 'mm',
    min: 0,
    max: 100,
    ticks: ['0', '20', '45', '70', '100+'],
    stops: [
      [0.0, [56, 189, 248, 0]],
      [0.08, [34, 211, 238, 48]],
      [0.26, [56, 189, 248, 92]],
      [0.5, [99, 102, 241, 128]],
      [0.75, [168, 85, 247, 156]],
      [1.0, [244, 63, 94, 182]],
    ],
    legendCss:
      'linear-gradient(90deg, rgba(34,211,238,0.15) 0%, #22d3ee 15%, #38bdf8 34%, #6366f1 56%, #a855f7 78%, #f43f5e 100%)',
  },
  seismic: {
    label: 'Seismic & Hazard',
    unit: 'idx',
    min: 0,
    max: 100,
    ticks: ['0', '25', '50', '75', '100'],
    stops: [
      [0.0, [251, 191, 36, 0]],
      [0.16, [251, 191, 36, 58]],
      [0.42, [249, 115, 22, 104]],
      [0.7, [244, 63, 94, 148]],
      [1.0, [217, 70, 239, 184]],
    ],
    legendCss:
      'linear-gradient(90deg, rgba(251,191,36,0.14) 0%, #fbbf24 22%, #f97316 48%, #f43f5e 74%, #d946ef 100%)',
  },
};

function sampleColorRamp(tNorm, stops) {
  const t = Math.max(0, Math.min(1, tNorm));
  for (let i = 1; i < stops.length; i++) {
    const [t0, c0] = stops[i - 1];
    const [t1, c1] = stops[i];
    if (t <= t1) {
      const f = (t - t0) / Math.max(0.0001, t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
        Math.round(c0[3] + (c1[3] - c0[3]) * f),
      ];
    }
  }
  return stops[stops.length - 1][1];
}

/**
 * Inverse-distance weighted interpolation across the 5x5 Open-Meteo regional grid
 * (returns null if coordinate is far outside the regional prediction window).
 */
function interpolateGridAt(lat, lon, grid) {
  if (!grid || !Array.isArray(grid.points) || grid.points.length === 0) return null;

  let wSum = 0;
  let combined = 0;
  let storm = 0;
  let flood = 0;
  let gust = 0;
  let wind = 0;
  let pressure = 0;
  let rain = 0;
  let cape = 0;
  let nearestDeg = Infinity;

  for (const pt of grid.points) {
    let dLon = Math.abs(lon - pt.lon);
    if (dLon > 180) dLon = 360 - dLon;
    const dLat = lat - pt.lat;
    const d2 = dLat * dLat + dLon * dLon;
    const d = Math.sqrt(d2);
    if (d < nearestDeg) nearestDeg = d;

    if (d < 0.05) {
      return {
        combinedRisk: pt.combinedRisk,
        stormRisk: pt.stormRisk,
        floodRisk: pt.floodRisk,
        maxGust: pt.maxGust,
        maxWind: pt.maxWind,
        minPressure: pt.minPressure,
        maxPrecip24h: pt.maxPrecip24h,
        maxCape: pt.maxCape,
        insideGrid: true,
      };
    }

    // Power-2.6 IDW produces smooth meteorological contours without bullseyes
    const w = 1 / Math.pow(d2 + 1.8, 1.45);
    wSum += w;
    combined += pt.combinedRisk * w;
    storm += pt.stormRisk * w;
    flood += pt.floodRisk * w;
    gust += pt.maxGust * w;
    wind += pt.maxWind * w;
    pressure += pt.minPressure * w;
    rain += pt.maxPrecip24h * w;
    cape += pt.maxCape * w;
  }

  // Smooth elliptical radial fade from the grid center (eliminates rectangular edge when zoomed out)
  const cLat = grid.centerLat ?? lat;
  const cLon = grid.centerLon ?? lon;
  let cdLon = Math.abs(lon - cLon);
  if (cdLon > 180) cdLon = 360 - cdLon;
  const cdLat = Math.abs(lat - cLat);
  const normR = Math.hypot(cdLat / 12.5, cdLon / 14.5);
  const t = Math.max(0, Math.min(1, (normR - 0.55) / 0.8));
  const falloff = 1 - t * t * (3 - 2 * t);
  if (wSum === 0 || falloff <= 0.008) return null;

  return {
    combinedRisk: (combined / wSum) * falloff,
    stormRisk: (storm / wSum) * falloff,
    floodRisk: (flood / wSum) * falloff,
    maxGust: gust / wSum,
    maxWind: wind / wSum,
    minPressure: pressure / wSum,
    maxPrecip24h: rain / wSum,
    maxCape: cape / wSum,
    falloff,
    insideGrid: nearestDeg <= 14,
  };
}

/**
 * Computes active live hazard intensity contribution at (lat, lon) from NASA EONET + USGS.
 */
function computeEventFieldAt(lat, lon, events, riskLayer) {
  let peakSeismic = 0;
  let peakCyclone = 0;
  let peakFlood = 0;
  let peakThermal = 0;

  for (const ev of events) {
    if (riskLayer === 'cyclone' && ev.category !== 'cyclone') continue;
    if (riskLayer === 'flood' && ev.category !== 'flood') continue;
    if (riskLayer === 'seismic' && !['earthquake', 'wildfire', 'volcano'].includes(ev.category)) continue;

    // Cheap bounding box reject before expensive Haversine math
    const dLat = Math.abs(lat - ev.lat);
    if (dLat > 16) continue;
    let dLon = Math.abs(lon - ev.lon);
    if (dLon > 180) dLon = 360 - dLon;
    if (dLon > 18) continue;

    const dKm = distanceKm(lat, lon, ev.lat, ev.lon);

    if (ev.category === 'earthquake') {
      const mag = Number(ev.magnitude ?? 4);
      const depth = Number(ev.depthKm ?? 20);
      const shallowFactor = Math.max(0.65, 1.25 - depth / 180);
      const radiusKm = Math.max(180, Math.pow(Math.max(1, mag - 1.5), 1.65) * 145);
      if (dKm < radiusKm * 1.45) {
        const amp = Math.min(100, (Math.max(0, mag - 2.2) / 5.2) * 95 * shallowFactor + (ev.tsunami ? 20 : 0));
        const val = amp * Math.exp(-(dKm * dKm) / (2 * (radiusKm * 0.48) ** 2));
        if (val > peakSeismic) peakSeismic = val;
      }
    } else if (ev.category === 'cyclone') {
      const wind = Number(ev.windKmh ?? 85);
      const radiusKm = Math.max(380, wind * 4.5);
      if (dKm < radiusKm * 1.5) {
        const amp = Math.min(100, (wind / 160) * 100);
        const val = amp * Math.exp(-(dKm * dKm) / (2 * (radiusKm * 0.45) ** 2));
        if (val > peakCyclone) peakCyclone = val;
      }
    } else if (ev.category === 'flood') {
      const radiusKm = 320;
      if (dKm < radiusKm * 1.5) {
        const val = 72 * Math.exp(-(dKm * dKm) / (2 * (radiusKm * 0.5) ** 2));
        if (val > peakFlood) peakFlood = val;
      }
    } else if (ev.category === 'wildfire' || ev.category === 'volcano') {
      const radiusKm = ev.category === 'volcano' ? 240 : 150;
      if (dKm < radiusKm * 1.5) {
        const amp = ev.category === 'volcano' ? 68 : 48;
        const val = amp * Math.exp(-(dKm * dKm) / (2 * (radiusKm * 0.48) ** 2));
        if (val > peakThermal) peakThermal = val;
      }
    }
  }

  return { peakSeismic, peakCyclone, peakFlood, peakThermal };
}

function evaluateMetricAt(lat, lon, grid, events, riskLayer) {
  const interp = interpolateGridAt(lat, lon, grid);
  const evField = computeEventFieldAt(lat, lon, events, riskLayer);

  if (riskLayer === 'cyclone') {
    const gustBase = interp ? interp.maxGust * interp.falloff : 0;
    const cycloneBoost = evField.peakCyclone * 1.35;
    return Math.max(gustBase, cycloneBoost);
  }
  if (riskLayer === 'flood') {
    const rainBase = interp ? interp.maxPrecip24h * interp.falloff : 0;
    return Math.max(rainBase, evField.peakFlood);
  }
  if (riskLayer === 'seismic') {
    return Math.min(100, Math.max(evField.peakSeismic, evField.peakThermal * 0.88));
  }
  // Combined disaster prediction risk (0–100)
  const metRisk = interp ? interp.combinedRisk : 0;
  const eventRisk = Math.max(
    evField.peakCyclone,
    evField.peakFlood,
    evField.peakSeismic * 0.85,
    evField.peakThermal * 0.72,
  );
  return Math.min(100, Math.max(metRisk, eventRisk));
}

export default function DisasterMap({
  location,
  events = [],
  predictionGrid = null,
  riskLayer = 'combined',
  showColorOverlay = true,
  selectedEventId = null,
  onSelectEvent,
  mapViewMode = 'city',
  motionEnabled = true,
}) {
  const containerRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const radarRef = useRef(null);
  const rafRef = useRef(null);

  const [probe, setProbe] = useState(null);

  const layerCfg = LAYER_CONFIG[riskLayer] || LAYER_CONFIG.combined;

  // Build exact probe reading for any hovered/tapped map coordinate
  const computeProbe = useCallback(
    (lat, lon, containerPoint) => {
      const interp = interpolateGridAt(lat, lon, predictionGrid);
      const value = evaluateMetricAt(lat, lon, predictionGrid, events, riskLayer);
      const combinedScore = evaluateMetricAt(lat, lon, predictionGrid, events, 'combined');

      // Find nearest active event from probe coordinate
      let nearestEv = null;
      let minEvDist = Infinity;
      for (const ev of events) {
        const d = distanceKm(lat, lon, ev.lat, ev.lon);
        if (d < minEvDist) {
          minEvDist = d;
          nearestEv = ev;
        }
      }

      const bearing = nearestEv
        ? bearingToCardinal(bearingDegrees(lat, lon, nearestEv.lat, nearestEv.lon))
        : '';

      setProbe({
        lat,
        lon,
        x: containerPoint?.x ?? 0,
        y: containerPoint?.y ?? 0,
        value,
        combinedScore,
        tier: getRiskTier(combinedScore),
        gust: interp?.insideGrid ? interp.maxGust : null,
        pressure: interp?.insideGrid ? interp.minPressure : null,
        rain24h: interp?.insideGrid ? interp.maxPrecip24h : null,
        cape: interp?.insideGrid ? Math.round(interp.maxCape) : null,
        nearestEv,
        nearestDistKm: minEvDist,
        nearestBearing: bearing,
      });
    },
    [predictionGrid, events, riskLayer],
  );

  // Render smooth Windy-inspired color-graded disaster prediction field + isoline contours
  const renderOverlay = useCallback(() => {
    const map = mapRef.current;
    const canvas = overlayCanvasRef.current;
    if (!map || !canvas) return;

    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size.x * dpr) || canvas.height !== Math.round(size.y * dpr)) {
      canvas.width = Math.round(size.x * dpr);
      canvas.height = Math.round(size.y * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);

    // Position the subtle rotating radar sweep over the selected city
    if (radarRef.current) {
      const pt = map.latLngToContainerPoint([location.latitude, location.longitude]);
      const edgePt = map.latLngToContainerPoint([location.latitude, location.longitude + 13.5]);
      const radiusPx = Math.max(48, Math.min(340, Math.abs(edgePt.x - pt.x)));
      radarRef.current.style.transform = `translate3d(${(pt.x - radiusPx).toFixed(1)}px, ${(pt.y - radiusPx).toFixed(1)}px, 0)`;
      radarRef.current.style.width = `${(radiusPx * 2).toFixed(1)}px`;
      radarRef.current.style.height = `${(radiusPx * 2).toFixed(1)}px`;
    }

    if (!showColorOverlay) return;

    // Pure smooth color-graded wash (no region/contour outlines)
    const cellPx = size.x < 500 ? 6 : 5;
    const gw = Math.ceil(size.x / cellPx) + 1;
    const gh = Math.ceil(size.y / cellPx) + 1;
    const offscreen = document.createElement('canvas');
    offscreen.width = gw;
    offscreen.height = gh;
    const octx = offscreen.getContext('2d');
    const img = octx.createImageData(gw, gh);

    const cfg = LAYER_CONFIG[riskLayer] || LAYER_CONFIG.combined;

    for (let gy = 0; gy < gh; gy++) {
      const py = gy * cellPx;
      for (let gx = 0; gx < gw; gx++) {
        const px = gx * cellPx;
        const ll = map.containerPointToLatLng([px, py]);
        const val = evaluateMetricAt(ll.lat, ll.lng, predictionGrid, events, riskLayer);

        const norm = (val - cfg.min) / (cfg.max - cfg.min);
        if (norm <= 0.025) continue;

        const [r, g, b, a] = sampleColorRamp(norm, cfg.stops);
        const idx = (gy * gw + gx) * 4;
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = a;
      }
    }

    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'blur(8px)';
    ctx.drawImage(offscreen, 0, 0, size.x, size.y);
    ctx.filter = 'none';
  }, [showColorOverlay, riskLayer, predictionGrid, events, location.latitude, location.longitude]);

  const scheduleRender = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(renderOverlay);
  }, [renderOverlay]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [location.latitude, location.longitude],
      zoom: 4,
      minZoom: 2,
      maxZoom: 12,
      worldCopyJump: true,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: 'wcheck-dark-tiles',
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
      scheduleRender();
    }, 180);

    return () => {
      clearTimeout(resizeTimer);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markersByIdRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wire map movement, resize, and interactive exact-reading probe listeners
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;

    const handleMove = () => scheduleRender();
    const handleMouseMove = (e) => {
      computeProbe(e.latlng.lat, e.latlng.lng, e.containerPoint);
    };
    const handleClick = (e) => {
      computeProbe(e.latlng.lat, e.latlng.lng, e.containerPoint);
    };
    const handleMouseOut = () => setProbe(null);

    map.on('move', handleMove);
    map.on('zoomend', handleMove);
    map.on('resize', handleMove);
    map.on('mousemove', handleMouseMove);
    map.on('click', handleClick);
    map.on('mouseout', handleMouseOut);

    scheduleRender();

    return () => {
      map.off('move', handleMove);
      map.off('zoomend', handleMove);
      map.off('resize', handleMove);
      map.off('mousemove', handleMouseMove);
      map.off('click', handleClick);
      map.off('mouseout', handleMouseOut);
    };
  }, [scheduleRender, computeProbe]);

  // Re-draw markers, cyclone tracks, and city beacon whenever data changes
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByIdRef.current.clear();

    // Draw selected city marker
    const cityIcon = L.divIcon({
      className: '',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div class="hazard-marker-wrap" style="width:20px;height:20px;">
        ${motionEnabled ? '<span class="hazard-pulse-ring" style="background:rgba(56,189,248,0.5);"></span>' : ''}
        <span style="width:12px;height:12px;border-radius:9999px;background:#38bdf8;border:2.5px solid #ffffff;box-shadow:0 0 16px rgba(56,189,248,0.95);position:relative;"></span>
      </div>`,
    });

    const cityMarker = L.marker([location.latitude, location.longitude], {
      icon: cityIcon,
      zIndexOffset: 1000,
    }).bindPopup(
      `<div style="min-width:170px;">
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#7dd3fc;font-weight:700;">Selected City</div>
        <div style="font-size:14px;font-weight:700;margin-top:2px;">${escapeHtml(location.name)}</div>
        <div style="font-size:11px;color:rgba(255,255,255,0.68);margin-top:2px;">${escapeHtml(formatCoords(location.latitude, location.longitude))}</div>
      </div>`,
    );
    cityMarker.addTo(group);

    // Pure color-graded overlay: no hard watch-ring outline line

    // Draw disaster events & cyclone tracks
    for (const ev of events) {
      const meta = DISASTER_META[ev.category] || { color: '#94a3b8', label: 'Hazard' };

      if (ev.category === 'cyclone' && Array.isArray(ev.track) && ev.track.length > 1) {
        const latLngs = ev.track.map((pt) => [pt.lat, pt.lon]);
        L.polyline(latLngs, {
          color: meta.color,
          weight: ev.id === selectedEventId ? 3.5 : 2.2,
          opacity: ev.id === selectedEventId ? 0.98 : 0.78,
          dashArray: '6 5',
        }).addTo(group);

        ev.track.slice(0, -1).forEach((pt) => {
          L.circleMarker([pt.lat, pt.lon], {
            radius: 3,
            color: meta.color,
            weight: 1,
            fillColor: '#fff',
            fillOpacity: 0.75,
            interactive: false,
          }).addTo(group);
        });
      }

      const isSelected = ev.id === selectedEventId;
      const isPulse = motionEnabled && (ev.severity === 'severe' || ev.isNearby || isSelected);
      const baseSize =
        ev.category === 'earthquake'
          ? Math.min(24, Math.max(10, Math.round((ev.magnitude ?? 3) * 3.1)))
          : ev.category === 'cyclone'
            ? 18
            : 13;
      const size = isSelected ? baseSize + 5 : baseSize;

      const icon = L.divIcon({
        className: '',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<div class="hazard-marker-wrap" style="width:${size}px;height:${size}px;">
          ${isPulse ? `<span class="hazard-pulse-ring" style="background:${meta.color}66;"></span>` : ''}
          <span style="width:${Math.round(size * 0.72)}px;height:${Math.round(size * 0.72)}px;border-radius:9999px;background:${meta.color};border:${isSelected ? '2.5px' : '1.5px'} solid #ffffff;box-shadow:0 0 12px ${meta.color};position:relative;"></span>
        </div>`,
      });

      const details = [];
      if (ev.windKmh) details.push(`Wind: <b>${ev.windKmh} km/h</b> (${ev.windKts} kt)`);
      if (Number.isFinite(ev.magnitude)) details.push(`Magnitude: <b>M ${ev.magnitude.toFixed(1)}</b>`);
      if (Number.isFinite(ev.depthKm)) details.push(`Depth: <b>${ev.depthKm.toFixed(1)} km</b>`);
      if (ev.tsunami) details.push('<span style="color:#fda4af;font-weight:700;">Tsunami Alert Flag</span>');

      const popupHtml = `
        <div style="min-width:205px;max-width:255px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:${meta.color};font-weight:700;">${escapeHtml(ev.categoryLabel)}</span>
            <span style="font-size:10px;color:rgba(255,255,255,0.5);">${escapeHtml(ev.source)}</span>
          </div>
          <div style="font-size:13px;font-weight:700;margin-top:3px;line-height:1.3;">${escapeHtml(ev.title)}</div>
          <div style="font-size:11px;color:rgba(255,255,255,0.75);margin-top:5px;">
            ${escapeHtml(Math.round(ev.distanceKm).toLocaleString())} km ${escapeHtml(ev.bearingLabel)} of ${escapeHtml(location.name)}
          </div>
          <div style="font-size:11px;color:rgba(255,255,255,0.62);margin-top:2px;">
            Position: ${escapeHtml(formatCoords(ev.lat, ev.lon))}
          </div>
          ${details.length ? `<div style="font-size:11px;color:#e2e8f0;margin-top:5px;display:flex;flex-direction:column;gap:2px;">${details.join('')}</div>` : ''}
          <a href="${escapeHtml(ev.sourceUrl)}" target="_blank" rel="noreferrer" style="display:inline-block;margin-top:7px;font-size:11px;font-weight:600;color:#7dd3fc;text-decoration:underline;">View official report ↗</a>
        </div>
      `;

      const marker = L.marker([ev.lat, ev.lon], {
        icon,
        zIndexOffset: isSelected ? 900 : ev.severity === 'severe' ? 500 : 100,
      }).bindPopup(popupHtml);

      marker.on('click', () => {
        if (onSelectEvent) onSelectEvent(ev);
      });

      marker.addTo(group);
      markersByIdRef.current.set(ev.id, marker);
    }

    scheduleRender();
  }, [events, location.latitude, location.longitude, location.name, selectedEventId, onSelectEvent, motionEnabled, scheduleRender]);

  // Smoothly fly to selected event
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedEventId) return;
    const ev = events.find((e) => e.id === selectedEventId);
    if (!ev) return;

    map.flyTo([ev.lat, ev.lon], ev.category === 'cyclone' ? 5 : 6, {
      duration: motionEnabled ? 0.9 : 0,
    });
    const marker = markersByIdRef.current.get(ev.id);
    if (marker) {
      setTimeout(() => {
        marker.openPopup();
      }, 280);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedEventId]);

  // Focus city or zoom out globally when mode toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (mapViewMode === 'global') {
      map.flyTo([18, 12], 2, { duration: motionEnabled ? 0.8 : 0 });
    } else {
      map.flyTo([location.latitude, location.longitude], 4, {
        duration: motionEnabled ? 0.8 : 0,
      });
    }
  }, [mapViewMode, location.latitude, location.longitude, motionEnabled]);

  return (
    <div className="relative w-full h-[360px] sm:h-[440px] lg:h-[490px] rounded-2xl overflow-hidden border border-white/18 shadow-[0_20px_50px_-18px_rgba(0,0,0,0.75)]">
      {/* Base Leaflet Map */}
      <div
        ref={containerRef}
        className="w-full h-full relative z-0"
        aria-label="Real-time disaster prediction color-graded map"
      />

      {/* Color-Graded Disaster Prediction Canvas Overlay (Windy-inspired, WCHECK isolines) */}
      <canvas
        ref={overlayCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[350] transition-opacity duration-300"
        style={{ opacity: showColorOverlay ? 0.88 : 0 }}
        aria-hidden="true"
      />

      {/* Subtle Animated Radar Sweep centered on the selected city */}
      {motionEnabled && (
        <div
          ref={radarRef}
          className="map-radar-sweep absolute top-0 left-0 pointer-events-none z-[360] rounded-full opacity-55"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg, transparent 312deg, rgba(56, 189, 248, 0.14) 354deg, rgba(125, 211, 252, 0.42) 360deg)',
          }}
          aria-hidden="true"
        />
      )}

      {/* Exact Readings Probe HUD (top-right inside map) */}
      <div className="pointer-events-none absolute top-3 right-3 z-[460] w-[205px] sm:w-[235px]">
        {probe ? (
          <div className="glass-dropdown rounded-2xl p-3 text-[11px] space-y-2 border border-white/22 animate-fade-up">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-white/95 tabular-nums">
                {formatCoords(probe.lat, probe.lon)}
              </span>
              <span
                className="px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider"
                style={{
                  background: `${probe.tier.color}28`,
                  color: probe.tier.color,
                  border: `1px solid ${probe.tier.color}55`,
                }}
              >
                {probe.tier.label}
              </span>
            </div>

            <div className="flex items-baseline justify-between border-b border-white/10 pb-1.5">
              <span className="text-white/60">{layerCfg.label}</span>
              <span className="font-display text-sm font-bold text-white tabular-nums">
                {probe.value.toFixed(1)}{' '}
                <span className="text-[10px] font-normal text-white/65">{layerCfg.unit}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 tabular-nums text-[10px]">
              <div className="flex justify-between">
                <span className="text-white/55">Risk</span>
                <span className="font-semibold text-white">{probe.combinedScore.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/55">Gust</span>
                <span className="font-semibold text-sky-200">
                  {probe.gust !== null ? `${probe.gust.toFixed(1)}` : '--'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/55">Press</span>
                <span className="font-semibold text-indigo-200">
                  {probe.pressure !== null ? `${probe.pressure.toFixed(0)} hPa` : '--'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/55">Rain 24h</span>
                <span className="font-semibold text-cyan-200">
                  {probe.rain24h !== null ? `${probe.rain24h.toFixed(1)} mm` : '--'}
                </span>
              </div>
              {probe.cape !== null && (
                <div className="flex justify-between col-span-2 pt-0.5 border-t border-white/8">
                  <span className="text-white/55">Convective CAPE</span>
                  <span className="font-semibold text-amber-200">{probe.cape} J/kg</span>
                </div>
              )}
            </div>

            {probe.nearestEv && (
              <div className="text-[10px] text-white/65 pt-1 border-t border-white/10 truncate tabular-nums">
                Nearest: {Math.round(probe.nearestDistKm).toLocaleString()} km {probe.nearestBearing} • {probe.nearestEv.categoryLabel}
              </div>
            )}
          </div>
        ) : (
          <div className="hidden sm:block glass-dropdown rounded-xl px-3 py-1.5 text-[10px] text-white/70 border border-white/15">
            Hover or tap map for exact readings
          </div>
        )}
      </div>

      {/* Color Scale Legend Bar (bottom-left inside map) */}
      {showColorOverlay && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[460] glass-dropdown rounded-xl px-3 py-2 w-[210px] sm:w-[250px] border border-white/18">
          <div className="flex items-center justify-between text-[10px] font-semibold text-white/85 mb-1">
            <span>{layerCfg.label}</span>
            <span className="text-white/55 font-medium">{layerCfg.unit}</span>
          </div>
          <div
            className="h-2 w-full rounded-full"
            style={{ background: layerCfg.legendCss }}
          />
          <div className="flex items-center justify-between text-[9px] text-white/60 tabular-nums mt-1">
            {layerCfg.ticks.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
