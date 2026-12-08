import React, { useMemo } from 'react';
import { Mountain, TrendingUp } from 'lucide-react';
import type { NepalTrail, TrackPoint } from '../types/nepal';

interface ElevationProfileProps {
  trail: NepalTrail;
  recordedPoints: TrackPoint[];
  currentElevationM: number;
  isDarkMode: boolean;
}

export const ElevationProfile: React.FC<ElevationProfileProps> = ({
  trail,
  recordedPoints,
  currentElevationM,
  isDarkMode,
}) => {
  const width = 640;
  const height = 160;
  const padX = 34;
  const padY = 18;

  const { minEle, maxEle, plannedPath, areaPath, recordedPath, amsRiskLabel } = useMemo(() => {
    const eles = [...trail.points.map((p) => p.ele), ...recordedPoints.map((p) => p.ele)];
    const min = Math.floor(Math.min(...eles) / 100) * 100;
    const max = Math.ceil(Math.max(...eles) / 100) * 100;
    const span = Math.max(200, max - min);

    const toCoords = (pts: TrackPoint[]) =>
      pts.map((pt, idx) => {
        const x = padX + (idx / Math.max(1, pts.length - 1)) * (width - padX * 2);
        const y = height - padY - ((pt.ele - min) / span) * (height - padY * 2);
        return { x, y };
      });

    const pCoords = toCoords(trail.points);
    const pLine = pCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const pArea =
      pCoords.length > 0
        ? `${pLine} L ${pCoords[pCoords.length - 1].x.toFixed(1)} ${height - padY} L ${pCoords[0].x.toFixed(1)} ${height - padY} Z`
        : '';

    const rCoords = toCoords(recordedPoints);
    const rLine = rCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

    const ams =
      currentElevationM >= 4500
        ? 'Extreme Altitude (>4,500m) · Monitor SpO2 & Ascend <=500m/day'
        : currentElevationM >= 3000
          ? 'Acclimatization Zone (>3,000m) · Hydrate 4L/day'
          : 'Sub-Alpine Zone (<3,000m) · Standard Pace';

    return {
      minEle: min,
      maxEle: max,
      plannedPath: pLine,
      areaPath: pArea,
      recordedPath: rLine,
      amsRiskLabel: ams,
    };
  }, [trail.points, recordedPoints, currentElevationM]);

  return (
    <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-orange-600 dark:text-orange-400" />
          <h3 className="text-sm font-bold text-slate-950 dark:text-zinc-50">
            Real-Time Elevation Profile
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
          <span className="text-slate-600 dark:text-zinc-400">
            Peak {trail.maxElevationM}m
          </span>
          <span className="font-bold text-orange-600 dark:text-orange-400">
            Live {Math.round(currentElevationM)}m
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-36 block"
        aria-label="Elevation profile graph"
      >
        <defs>
          <linearGradient id="eleFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={isDarkMode ? '#38bdf8' : '#0284c7'} stopOpacity="0.28" />
            <stop offset="100%" stopColor={isDarkMode ? '#38bdf8' : '#0284c7'} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal Reference Grid */}
        {[0, 0.5, 1].map((t, i) => {
          const y = padY + t * (height - padY * 2);
          const eleVal = Math.round(maxEle - t * (maxEle - minEle));
          return (
            <g key={i}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke={isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)'}
                strokeDasharray="4 4"
              />
              <text
                x="2"
                y={y + 4}
                className="text-[10px] font-mono"
                fill={isDarkMode ? '#a1a1aa' : '#475569'}
              >
                {eleVal}m
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#eleFill)" />}
        {plannedPath && (
          <path
            d={plannedPath}
            fill="none"
            stroke={isDarkMode ? '#38bdf8' : '#0369a1'}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}
        {recordedPoints.length > 1 && (
          <path
            d={recordedPath}
            fill="none"
            stroke="#f97316"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        )}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-zinc-300 pt-1 border-t border-slate-200 dark:border-zinc-800">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Mountain className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          {amsRiskLabel}
        </span>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-sky-600 dark:bg-sky-400" /> Planned Route
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-orange-500" /> Recorded GPS
          </span>
        </div>
      </div>
    </div>
  );
};
