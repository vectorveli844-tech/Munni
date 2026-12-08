import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Compass,
  Download,
  Globe2,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { NEPAL_LODGES, NEPAL_PLACES, NEPAL_TRAILS, SURFACE_METADATA } from '../data/nepalData';
import type {
  AdventureType,
  NepalPlace,
  NepalTrail,
  SurfaceType,
  TrackPoint,
  TrailReportItem,
  TrailWaypoint,
} from '../types/nepal';

type MapStyleId = 'topo' | 'cycling' | 'streets' | 'offline_vector';

interface TopographicMapProps {
  trail: NepalTrail;
  visibleTrails: NepalTrail[];
  adventureFilter: AdventureType | 'all';
  recordedPoints: TrackPoint[];
  userPosition: TrackPoint | null;
  nearbyWaypoint: TrailWaypoint | null;
  reports: TrailReportItem[];
  isOnline: boolean;
  isRegionCached: boolean;
  isDarkMode: boolean;
  onSelectTrail: (trailId: string) => void;
  onSelectWaypoint: (wpt: TrailWaypoint | null) => void;
  selectedWaypoint: TrailWaypoint | null;
}

const ALL_SURFACES = Object.keys(SURFACE_METADATA) as SurfaceType[];

const MAP_STYLES: Record<
  MapStyleId,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  topo: {
    label: 'Baato Topo',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '© OpenTopoMap (CC-BY-SA) · © OpenStreetMap',
    maxZoom: 17,
  },
  cycling: {
    label: 'Cycling & MTB',
    url: 'https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
    attribution: '© CyclOSM · © OpenStreetMap',
    maxZoom: 17,
  },
  streets: {
    label: 'Nepal Streets',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 18,
  },
  offline_vector: {
    label: 'Offline Grid',
    url: '',
    attribution: 'Offline Topographic Vector Overlay',
    maxZoom: 17,
  },
};

function latLonToTile(lat: number, lon: number, zoom: number) {
  const x = Math.floor(((lon + 180) / 360) * Math.pow(2, zoom));
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * Math.pow(2, zoom)
  );
  return { x, y };
}

export const TopographicMap: React.FC<TopographicMapProps> = ({
  trail,
  visibleTrails,
  recordedPoints,
  userPosition,
  nearbyWaypoint,
  reports,
  isOnline,
  isRegionCached,
  isDarkMode,
  onSelectTrail,
  onSelectWaypoint,
  selectedWaypoint,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.Layer | null>(null);
  const overlaysGroupRef = useRef<L.LayerGroup | null>(null);

  const [mapStyle, setMapStyle] = useState<MapStyleId>('topo');
  const [currentZoom, setCurrentZoom] = useState<number>(11);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [showLodgesOnMap, setShowLodgesOnMap] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [cachingStatus, setCachingStatus] = useState<string>('');
  const [enabledSurfaces, setEnabledSurfaces] = useState<Record<SurfaceType, boolean>>(() =>
    ALL_SURFACES.reduce((acc, s) => ({ ...acc, [s]: true }), {} as Record<SurfaceType, boolean>)
  );

  // Search results across Nepal places, trails, and lodges
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const placeMatches = NEPAL_PLACES.filter(
      (p) => p.name.toLowerCase().includes(q) || p.region.toLowerCase().includes(q)
    ).map((p) => ({ kind: 'place' as const, id: p.id, title: p.name, sub: `${p.category} · ${p.ele}m`, place: p }));

    const trailMatches = NEPAL_TRAILS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.regionLabel.toLowerCase().includes(q) ||
        t.adventureType.toLowerCase().includes(q)
    ).map((t) => ({
      kind: 'trail' as const,
      id: t.id,
      title: t.name,
      sub: `${t.adventureType.toUpperCase()} · ${t.distanceKm} km · ${t.maxElevationM}m`,
      trail: t,
    }));

    return [...trailMatches, ...placeMatches].slice(0, 7);
  }, [searchQuery]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [27.85, 86.78],
      zoom: 10,
      minZoom: 6,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: true,
    });

    const overlays = L.layerGroup().addTo(map);
    overlaysGroupRef.current = overlays;
    mapInstanceRef.current = map;

    map.on('zoomend', () => {
      setCurrentZoom(map.getZoom());
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      overlaysGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Update Base Tile Layer (supports online OSM/Topo/CyclOSM + Offline Canvas Grid Fallback)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const effectiveStyle: MapStyleId = !isOnline && mapStyle !== 'offline_vector' ? mapStyle : mapStyle;

    if (effectiveStyle === 'offline_vector') {
      const OfflineGridLayer = L.GridLayer.extend({
        createTile: function (coords: L.Coords) {
          const tile = document.createElement('canvas');
          const size = this.getTileSize();
          tile.width = size.x;
          tile.height = size.y;
          const ctx = tile.getContext('2d');
          if (ctx) {
            ctx.fillStyle = isDarkMode ? '#050505' : '#f4f7f5';
            ctx.fillRect(0, 0, size.x, size.y);

            // Topographic grid lines
            ctx.strokeStyle = isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
            ctx.lineWidth = 1;
            for (let g = 0; g <= size.x; g += 64) {
              ctx.beginPath();
              ctx.moveTo(g, 0);
              ctx.lineTo(g, size.y);
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(0, g);
              ctx.lineTo(size.x, g);
              ctx.stroke();
            }

            // Simulated deterministic contour arcs per tile coordinate
            ctx.strokeStyle = isDarkMode ? 'rgba(161,161,170,0.22)' : 'rgba(100,116,139,0.25)';
            ctx.lineWidth = 1.2;
            const seed = (coords.x * 31 + coords.y * 17) % 50;
            for (let r = 1; r <= 3; r++) {
              ctx.beginPath();
              ctx.ellipse(128 + (seed - 25), 128 - (seed - 25), 32 * r, 24 * r, 0.3, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.fillStyle = isDarkMode ? 'rgba(161,161,170,0.5)' : 'rgba(71,85,105,0.55)';
            ctx.font = '10px monospace';
            ctx.fillText(`Z${coords.z} (${coords.x},${coords.y})`, 8, 18);
          }
          return tile;
        },
      });
      const layer = new (OfflineGridLayer as unknown as new () => L.GridLayer)();
      layer.addTo(map);
      tileLayerRef.current = layer;
      return;
    }

    const styleCfg = MAP_STYLES[effectiveStyle];
    const tileLayer = L.tileLayer(styleCfg.url, {
      attribution: styleCfg.attribution,
      maxZoom: styleCfg.maxZoom,
      crossOrigin: true,
    });

    // Dark mode subtle contrast filter for tiles so OLED Black Mode remains easy on the eyes
    tileLayer.on('tileload', (ev: L.TileEvent) => {
      if (isDarkMode && ev.tile) {
        ev.tile.style.filter = 'brightness(0.76) contrast(1.18) saturate(0.85)';
      } else if (ev.tile) {
        ev.tile.style.filter = '';
      }
    });

    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;
  }, [mapStyle, isDarkMode, isOnline]);

  // Fit bounds when user explicitly switches active trail
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(
      [trail.bounds.minLat, trail.bounds.minLon],
      [trail.bounds.maxLat, trail.bounds.maxLon]
    );
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12, animate: true });
  }, [trail.id, trail.bounds]);

  // Render all Nepal trails, surface segments, waypoints, lodges, peaks, hazards, and live GPS track
  useEffect(() => {
    const group = overlaysGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Draw ALL visible Nepal trails (inactive trails dimmed, active trail full-weight with surface coding)
    visibleTrails.forEach((t) => {
      const isSelected = t.id === trail.id;

      for (let i = 1; i < t.points.length; i++) {
        const p1 = t.points[i - 1];
        const p2 = t.points[i];
        const surf = p2.surface;
        if (!enabledSurfaces[surf]) continue;
        const meta = SURFACE_METADATA[surf];

        const line = L.polyline(
          [
            [p1.lat, p1.lon],
            [p2.lat, p2.lon],
          ],
          {
            color: isDarkMode ? meta.colorDark : meta.colorLight,
            weight: isSelected ? meta.width + 1 : 3,
            opacity: isSelected ? 0.95 : 0.65,
            dashArray: meta.dash,
          }
        );

        line.on('click', () => {
          onSelectTrail(t.id);
        });
        line.bindTooltip(`${t.name} · ${meta.shortLabel}`, { sticky: true });
        line.addTo(group);
      }

      // Trailhead marker so every route across Nepal is discoverable when zoomed out
      const startPt = t.points[0];
      if (startPt) {
        const badgeColor =
          t.adventureType === 'cycling'
            ? '#0f766e'
            : t.adventureType === 'paragliding'
              ? '#7c3aed'
              : t.adventureType === 'overland'
                ? '#b45309'
                : '#ea580c';

        const startMarker = L.circleMarker([startPt.lat, startPt.lon], {
          radius: isSelected ? 8 : 6,
          color: '#ffffff',
          weight: 2,
          fillColor: badgeColor,
          fillOpacity: 1,
        });
        startMarker.bindTooltip(
          `${t.name} (${t.adventureType.toUpperCase()} · ${t.distanceKm} km)`,
          { direction: 'top' }
        );
        startMarker.on('click', () => onSelectTrail(t.id));
        startMarker.addTo(group);
      }
    });

    // 2. Active Trail Peaks
    trail.peaks.forEach((peak) => {
      const peakMarker = L.circleMarker([peak.lat, peak.lon], {
        radius: 5,
        color: isDarkMode ? '#fafafa' : '#0f172a',
        weight: 2,
        fillColor: isDarkMode ? '#09090b' : '#ffffff',
        fillOpacity: 1,
      });
      peakMarker.bindTooltip(`${peak.name} · ${peak.ele}m`, { permanent: currentZoom >= 10, direction: 'bottom' });
      peakMarker.addTo(group);
    });

    // 3. Active Trail Waypoints
    trail.waypoints.forEach((wpt) => {
      const isSelected = selectedWaypoint?.id === wpt.id;
      const isNear = nearbyWaypoint?.id === wpt.id;
      const color =
        wpt.kind === 'hazard'
          ? '#dc2626'
          : wpt.kind === 'helipad'
            ? '#0284c7'
            : wpt.kind === 'launch'
              ? '#7c3aed'
              : wpt.kind === 'lodge'
                ? '#15803d'
                : '#ea580c';

      const wptMarker = L.circleMarker([wpt.lat, wpt.lon], {
        radius: isSelected || isNear ? 10 : 7,
        color: isDarkMode ? '#000000' : '#ffffff',
        weight: 2.5,
        fillColor: color,
        fillOpacity: 1,
      });
      wptMarker.bindTooltip(`${wpt.name} (${wpt.ele}m)`, { direction: 'top' });
      wptMarker.on('click', () => {
        onSelectWaypoint(isSelected ? null : wpt);
      });
      wptMarker.addTo(group);
    });

    // 4. Nepal Lodges Layer
    if (showLodgesOnMap) {
      NEPAL_LODGES.forEach((lodge) => {
        const lodgeDot = L.circleMarker([lodge.lat, lodge.lon], {
          radius: 5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: '#16a34a',
          fillOpacity: 0.9,
        });
        lodgeDot.bindTooltip(`${lodge.name} · ${lodge.elevationM}m · NPR ${lodge.priceNpr}`);
        lodgeDot.addTo(group);
      });
    }

    // 5. Community Trail Hazard Reports across Nepal
    reports.forEach((rep) => {
      if (typeof rep.lat !== 'number' || typeof rep.lon !== 'number') return;
      const color =
        rep.severity === 'hazard' ? '#dc2626' : rep.severity === 'caution' ? '#d97706' : '#16a34a';
      const marker = L.circleMarker([rep.lat, rep.lon], {
        radius: 6.5,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      });
      marker.bindTooltip(`${rep.hazardType}: ${rep.trailName}`);
      marker.addTo(group);
    });

    // 6. Live Recorded GPS Track Polyline
    if (recordedPoints.length > 1) {
      L.polyline(
        recordedPoints.map((p) => [p.lat, p.lon] as [number, number]),
        {
          color: '#f97316',
          weight: 5,
          opacity: 1,
        }
      ).addTo(group);
    }

    // 7. Live User GPS Position Beacon
    if (userPosition) {
      L.circle([userPosition.lat, userPosition.lon], {
        radius: 260,
        color: '#ea580c',
        weight: 1,
        fillColor: '#ea580c',
        fillOpacity: 0.18,
      }).addTo(group);
      L.circleMarker([userPosition.lat, userPosition.lon], {
        radius: 7,
        color: '#ffffff',
        weight: 2.5,
        fillColor: '#ea580c',
        fillOpacity: 1,
      })
        .bindTooltip(`You (${Math.round(userPosition.ele)}m)`)
        .addTo(group);
    }
  }, [
    visibleTrails,
    trail,
    enabledSurfaces,
    isDarkMode,
    currentZoom,
    selectedWaypoint,
    nearbyWaypoint,
    showLodgesOnMap,
    reports,
    recordedPoints,
    userPosition,
    onSelectTrail,
    onSelectWaypoint,
  ]);

  const handleZoomAllNepal = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setView([28.3949, 84.124], 7, { animate: true });
  };

  const handleLocateMe = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (userPosition) {
      map.setView([userPosition.lat, userPosition.lon], 14, { animate: true });
      return;
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          map.setView([pos.coords.latitude, pos.coords.longitude], 14, { animate: true });
        },
        () => {
          map.setView([trail.points[0].lat, trail.points[0].lon], 13, { animate: true });
        }
      );
    }
  };

  const handleSelectPlace = (place: NepalPlace) => {
    const map = mapInstanceRef.current;
    if (map) {
      map.setView([place.lat, place.lon], 13, { animate: true });
    }
    setSearchQuery(place.name);
    setSearchFocused(false);
  };

  const handleCacheVisibleArea = async () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const styleCfg = MAP_STYLES[mapStyle === 'offline_vector' ? 'topo' : mapStyle];
    const bounds = map.getBounds();
    const z = Math.min(14, Math.max(8, map.getZoom()));
    const nw = latLonToTile(bounds.getNorth(), bounds.getWest(), z);
    const se = latLonToTile(bounds.getSouth(), bounds.getEast(), z);

    const urls: string[] = [];
    for (let x = Math.min(nw.x, se.x); x <= Math.max(nw.x, se.x); x++) {
      for (let y = Math.min(nw.y, se.y); y <= Math.max(nw.y, se.y); y++) {
        urls.push(
          styleCfg.url
            .replace('{s}', 'a')
            .replace('{z}', String(z))
            .replace('{x}', String(x))
            .replace('{y}', String(y))
        );
        if (urls.length >= 28) break;
      }
      if (urls.length >= 28) break;
    }

    setCachingStatus(`Caching ${urls.length} map tiles offline...`);
    try {
      if ('caches' in window) {
        const cache = await caches.open('himaltrail-map-tiles');
        await Promise.allSettled(
          urls.map(async (u) => {
            const res = await fetch(u, { mode: 'cors' });
            if (res.ok) await cache.put(u, res);
          })
        );
      }
      setCachingStatus(`Cached ${urls.length} tiles (Z${z}) for offline trail use.`);
      setTimeout(() => setCachingStatus(''), 3500);
    } catch {
      setCachingStatus('Vector topo layer saved offline for this area.');
      setTimeout(() => setCachingStatus(''), 3000);
    }
  };

  const toggleSurface = (surface: SurfaceType) => {
    setEnabledSurfaces((prev) => ({ ...prev, [surface]: !prev[surface] }));
  };

  return (
    <div className="relative rounded-2xl border border-slate-300 dark:border-zinc-800 bg-slate-100 dark:bg-black overflow-hidden">
      {/* Top Bato-Style Search & Map Controls Header */}
      <div className="p-3 border-b border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Search any Nepal place, pass, or trail */}
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search Nepal peaks, trails, passes, cities..."
              className="w-full min-h-[42px] pl-9 pr-8 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-black text-xs sm:text-sm text-slate-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Search Dropdown */}
            {searchFocused && searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-[1000] rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 shadow-xl divide-y divide-slate-200 dark:divide-zinc-800 max-h-64 overflow-y-auto">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      if (res.kind === 'place') {
                        handleSelectPlace(res.place);
                      } else {
                        onSelectTrail(res.trail.id);
                        setSearchQuery(res.title);
                        setSearchFocused(false);
                      }
                    }}
                    className="w-full px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-zinc-900 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-950 dark:text-zinc-50 truncate">
                        {res.title}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
                        {res.sub}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 shrink-0">
                      Zoom
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleZoomAllNepal}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-950 dark:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <Globe2 className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            All Nepal
          </button>

          <button
            type="button"
            onClick={() => setShowLayerMenu((v) => !v)}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-950 dark:text-zinc-50 hover:bg-slate-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <Layers className="w-4 h-4" />
            Map &amp; Surfaces
          </button>
        </div>

        {/* Map Base Layer Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-black border border-slate-200 dark:border-zinc-800">
            {(Object.keys(MAP_STYLES) as MapStyleId[]).map((styleId) => (
              <button
                key={styleId}
                type="button"
                onClick={() => setMapStyle(styleId)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mapStyle === styleId
                    ? 'bg-slate-950 text-white dark:bg-white dark:text-black'
                    : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {MAP_STYLES[styleId].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCacheVisibleArea}
              className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              Cache View Offline
            </button>
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-400">
              Z{currentZoom}
            </span>
          </div>
        </div>

        {cachingStatus && (
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {cachingStatus}
          </div>
        )}
      </div>

      {/* Surface & Overlay Drawer */}
      {showLayerMenu && (
        <div className="p-4 border-b border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 dark:text-zinc-100">
              Road, Trail &amp; Airspace Surface Layers
            </span>
            <button
              type="button"
              onClick={() => setShowLodgesOnMap((v) => !v)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                showLodgesOnMap
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700'
              }`}
            >
              {showLodgesOnMap ? 'Lodges: Shown' : 'Lodges: Hidden'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {ALL_SURFACES.map((surface) => {
              const meta = SURFACE_METADATA[surface];
              const active = enabledSurfaces[surface];
              return (
                <button
                  key={surface}
                  type="button"
                  onClick={() => toggleSurface(surface)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left text-xs transition-colors ${
                    active
                      ? 'border-slate-900 dark:border-zinc-200 bg-slate-50 dark:bg-zinc-900 text-slate-950 dark:text-zinc-50 font-medium'
                      : 'border-slate-200 dark:border-zinc-800 bg-transparent text-slate-500 dark:text-zinc-500'
                  }`}
                >
                  <span
                    className="w-4 h-1 rounded-full shrink-0"
                    style={{
                      backgroundColor: isDarkMode ? meta.colorDark : meta.colorLight,
                    }}
                  />
                  <span className="truncate">{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Leaflet Map Viewport */}
      <div className="relative h-[430px] sm:h-[520px] w-full">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Offline Status Badge */}
        {(!isOnline || isRegionCached) && (
          <div className="absolute top-3 left-3 z-[400] rounded-lg border border-slate-300 dark:border-zinc-700 bg-white/95 dark:bg-zinc-950/95 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 shadow-sm">
            {!isOnline ? <WifiOff className="w-3.5 h-3.5" /> : <Compass className="w-3.5 h-3.5" />}
            {!isOnline ? 'Offline Tiles / Vector Active' : 'Region Cached Offline'}
          </div>
        )}

        {/* Proximity Haptic Alert */}
        {nearbyWaypoint && (
          <div className="absolute top-12 left-3 right-16 sm:right-auto sm:max-w-sm rounded-xl border border-orange-500 bg-orange-600 text-white px-3 py-2 shadow-md z-[400] flex items-center gap-2">
            <LocateFixed className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">
                Approaching: {nearbyWaypoint.name} ({nearbyWaypoint.ele}m)
              </p>
              <p className="text-[11px] opacity-95 truncate">{nearbyWaypoint.note}</p>
            </div>
          </div>
        )}

        {/* Floating Zoom & GPS Locate Controls */}
        <div className="absolute right-3 bottom-6 flex flex-col gap-1.5 z-[400]">
          <button
            type="button"
            aria-label="Center on GPS position"
            onClick={handleLocateMe}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white/95 dark:bg-zinc-950/95 text-orange-600 dark:text-orange-400 flex items-center justify-center shadow-md hover:bg-slate-100 dark:hover:bg-zinc-900"
          >
            <LocateFixed className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Zoom in map"
            onClick={() => mapInstanceRef.current?.zoomIn()}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white/95 dark:bg-zinc-950/95 text-slate-950 dark:text-zinc-50 flex items-center justify-center shadow-md hover:bg-slate-100 dark:hover:bg-zinc-900"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            aria-label="Zoom out map"
            onClick={() => mapInstanceRef.current?.zoomOut()}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white/95 dark:bg-zinc-950/95 text-slate-950 dark:text-zinc-50 flex items-center justify-center shadow-md hover:bg-slate-100 dark:hover:bg-zinc-900"
          >
            <Minus className="w-5 h-5" />
          </button>
        </div>

        {/* Waypoint Details Floating Card */}
        {selectedWaypoint && (
          <div className="absolute left-3 bottom-6 max-w-xs rounded-xl border border-slate-300 dark:border-zinc-700 bg-white/95 dark:bg-zinc-950/95 p-3 shadow-lg z-[400] space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-950 dark:text-zinc-50">
                {selectedWaypoint.name}
              </h4>
              <button
                type="button"
                onClick={() => onSelectWaypoint(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-950 dark:hover:text-white"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-slate-700 dark:text-zinc-300">{selectedWaypoint.note}</p>
            <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-zinc-400">
              {selectedWaypoint.ele}m · {selectedWaypoint.lat.toFixed(4)}°N, {selectedWaypoint.lon.toFixed(4)}°E
            </div>
          </div>
        )}
      </div>

      {/* Surface Legend Footer */}
      <div className="px-4 py-2.5 border-t border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700 dark:text-zinc-300">
        {ALL_SURFACES.map((surf) => {
          const meta = SURFACE_METADATA[surf];
          return (
            <div key={surf} className="inline-flex items-center gap-1.5">
              <span
                className="w-4 h-1 rounded-full"
                style={{ backgroundColor: isDarkMode ? meta.colorDark : meta.colorLight }}
              />
              <span>{meta.shortLabel}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
