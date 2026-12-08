import React, { useRef, useState } from 'react';
import {
  Activity,
  Bluetooth,
  Check,
  Copy,
  Download,
  Navigation,
  Pause,
  Play,
  Share2,
  Square,
  Upload,
  Watch,
} from 'lucide-react';
import type { NepalTrail, RecordedRouteItem, TrackPoint } from '../types/nepal';
import { buildGpxXml, downloadGpxFile, parseGpxXml } from '../utils/gpx';

interface TrailTrackerPanelProps {
  trail: NepalTrail;
  isRecording: boolean;
  isPaused: boolean;
  useSimulator: boolean;
  recordedPoints: TrackPoint[];
  elapsedSec: number;
  distanceKm: number;
  elevationGainM: number;
  currentElevationM: number;
  wearableName: string | null;
  wearableHr: number | null;
  savedRoutes: RecordedRouteItem[];
  onStartRecording: () => void;
  onTogglePause: () => void;
  onStopAndSave: (visibility: 'private' | 'shared' | 'public') => Promise<RecordedRouteItem | null>;
  onToggleSimulator: (val: boolean) => void;
  onConnectWearable: () => Promise<void>;
  onImportGpxRoute: (parsed: {
    title: string;
    points: TrackPoint[];
    distanceKm: number;
    elevationGainM: number;
    maxElevationM: number;
  }) => Promise<void>;
}

function formatDuration(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TrailTrackerPanel: React.FC<TrailTrackerPanelProps> = ({
  trail,
  isRecording,
  isPaused,
  useSimulator,
  recordedPoints,
  elapsedSec,
  distanceKm,
  elevationGainM,
  currentElevationM,
  wearableName,
  wearableHr,
  savedRoutes,
  onStartRecording,
  onTogglePause,
  onStopAndSave,
  onToggleSimulator,
  onConnectWearable,
  onImportGpxRoute,
}) => {
  const [shareVisibility, setShareVisibility] = useState<'public' | 'shared' | 'private'>('shared');
  const [lastSavedRoute, setLastSavedRoute] = useState<RecordedRouteItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [wearableStatus, setWearableStatus] = useState<string>('');
  const gpxInputRef = useRef<HTMLInputElement | null>(null);

  const handleSave = async () => {
    const saved = await onStopAndSave(shareVisibility);
    if (saved) {
      setLastSavedRoute(saved);
    }
  };

  const handleExportCurrent = () => {
    const pts = recordedPoints.length > 1 ? recordedPoints : trail.points;
    const gpx = buildGpxXml({
      title: trail.name,
      region: trail.regionLabel,
      adventureType: trail.adventureType,
      points: pts,
      waypoints: trail.waypoints,
    });
    downloadGpxFile(trail.name, gpx);
  };

  const handleCopyShareLink = async (route: RecordedRouteItem) => {
    const shareUrl = `${window.location.origin}/?route=${route.id}&code=${route.shareCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(route.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback
      setCopiedId(route.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleWearableClick = async () => {
    setWearableStatus('Scanning Bluetooth GPS / HR devices...');
    try {
      await onConnectWearable();
      setWearableStatus('');
    } catch (err) {
      setWearableStatus(
        err instanceof Error
          ? err.message
          : 'Bluetooth unavailable in this browser; use GPX file sync below.'
      );
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseGpxXml(text);
    if (parsed.points.length === 0) {
      setWearableStatus('No valid GPS trackpoints found in selected GPX file.');
      return;
    }
    await onImportGpxRoute(parsed);
    setWearableStatus(`Imported "${parsed.title}" (${parsed.distanceKm} km) from wearable GPX.`);
    if (gpxInputRef.current) gpxInputRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Live GPS Session Controls */}
      <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-950 dark:text-zinc-50">
              GPS Session Recorder
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Offline GPS tracking · Haptic waypoint alerts · GPX 1.1 export
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleSimulator(!useSimulator)}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              useSimulator
                ? 'bg-sky-700 text-white border-sky-700 dark:bg-sky-500 dark:text-black dark:border-sky-500'
                : 'bg-white text-slate-800 border-slate-300 dark:bg-zinc-900 dark:text-zinc-200 dark:border-zinc-700'
            }`}
          >
            {useSimulator ? 'Trail Simulator: ON' : 'Use Trail Simulator'}
          </button>
        </div>

        {/* 4-Column Tabular Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3">
            <div className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Elapsed</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-zinc-50 mt-0.5">
              {formatDuration(elapsedSec)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3">
            <div className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Distance</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-zinc-50 mt-0.5">
              {distanceKm.toFixed(2)} km
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3">
            <div className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Ascent</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-950 dark:text-zinc-50 mt-0.5">
              +{Math.round(elevationGainM)} m
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3">
            <div className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Altitude</div>
            <div className="text-lg font-bold font-mono tabular-nums text-orange-600 dark:text-orange-400 mt-0.5">
              {Math.round(currentElevationM)} m
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!isRecording ? (
            <button
              type="button"
              onClick={onStartRecording}
              className="min-h-[46px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="w-4 h-4" />
              Start Recording
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onTogglePause}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-950 dark:text-zinc-50 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black font-semibold text-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <Square className="w-4 h-4" />
                Finish &amp; Save
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleExportCurrent}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-950 dark:text-zinc-50 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export GPX
          </button>

          <select
            aria-label="Route sharing visibility"
            value={shareVisibility}
            onChange={(e) => setShareVisibility(e.target.value as 'public' | 'shared' | 'private')}
            className="min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100"
          >
            <option value="shared">Share via Link</option>
            <option value="public">Public Feed</option>
            <option value="private">Private Only</option>
          </select>
        </div>

        {lastSavedRoute && (
          <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-emerald-950 dark:text-emerald-200">
              Saved <strong>{lastSavedRoute.title}</strong> · Code{' '}
              <span className="font-mono font-bold">{lastSavedRoute.shareCode}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopyShareLink(lastSavedRoute)}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
            >
              {copiedId === lastSavedRoute.id ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copiedId === lastSavedRoute.id ? 'Link Copied' : 'Share with Friends'}
            </button>
          </div>
        )}
      </div>

      {/* Wearable GPS Fitness Watch Sync */}
      <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Watch className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-zinc-50">
                Wearable GPS Watch Sync
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Garmin, Coros, Suunto &amp; WearOS · Bluetooth telemetry &amp; GPX import
              </p>
            </div>
          </div>
          {wearableName && (
            <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              {wearableName} {wearableHr ? `· ${wearableHr} bpm` : ''}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleWearableClick}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Bluetooth className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Pair Bluetooth Sensor
          </button>
          <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer">
            <Upload className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            Import Watch GPX
            <input
              ref={gpxInputRef}
              type="file"
              accept=".gpx,application/gpx+xml,application/xml,text/xml"
              onChange={handleFileImport}
              className="hidden"
            />
          </label>
        </div>
        {wearableStatus && (
          <p className="text-xs text-slate-700 dark:text-zinc-300">{wearableStatus}</p>
        )}
      </div>

      {/* Recorded Routes Library */}
      {savedRoutes.length > 0 && (
        <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-950 dark:text-zinc-50">
            Saved &amp; Synced Tracks ({savedRoutes.length})
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {savedRoutes.map((route) => (
              <div key={route.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-950 dark:text-zinc-50 truncate">
                    {route.title}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                    {route.distanceKm.toFixed(1)} km · +{route.elevationGainM}m · Peak {route.maxElevationM}m · Code {route.shareCode}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadGpxFile(route.title, route.gpxData)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-900 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    GPX
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(route)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 dark:bg-zinc-100 text-white dark:text-black text-xs font-semibold hover:opacity-90"
                  >
                    {copiedId === route.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === route.id ? 'Copied' : 'Share'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
