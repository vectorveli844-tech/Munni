import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  MessageSquarePlus,
  Search,
  Share2,
  ShieldAlert,
  ThumbsUp,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { RecordedRouteItem, RegionId, TrailReportItem } from '../types/nepal';
import { downloadGpxFile } from '../utils/gpx';

interface CommunityForumPanelProps {
  reports: TrailReportItem[];
  publicRoutes: RecordedRouteItem[];
  currentPosition: { lat: number; lon: number } | null;
  onSubmitReport: (input: {
    region: RegionId;
    trailName: string;
    severity: 'clear' | 'caution' | 'hazard';
    hazardType: string;
    description: string;
    photoDataUrl?: string;
    lat?: number;
    lon?: number;
  }) => Promise<void>;
  onConfirmReport: (reportId: string) => Promise<void>;
  onLoadSharedRoute: (route: RecordedRouteItem) => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 640;
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.65);
}

export const CommunityForumPanel: React.FC<CommunityForumPanelProps> = ({
  reports,
  publicRoutes,
  currentPosition,
  onSubmitReport,
  onConfirmReport,
  onLoadSharedRoute,
}) => {
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [showComposer, setShowComposer] = useState(false);

  // Composer state
  const [region, setRegion] = useState<RegionId>('khumbu');
  const [trailName, setTrailName] = useState('');
  const [severity, setSeverity] = useState<'clear' | 'caution' | 'hazard'>('caution');
  const [hazardType, setHazardType] = useState('Snow / Ice');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [lookupRouteId, setLookupRouteId] = useState('');
  const [lookupMessage, setLookupMessage] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const filteredReports =
    regionFilter === 'all' ? reports : reports.filter((r) => r.region === regionFilter);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file);
    setPhotoDataUrl(compressed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trailName.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      await onSubmitReport({
        region,
        trailName: trailName.trim(),
        severity,
        hazardType,
        description: description.trim(),
        photoDataUrl,
        lat: currentPosition?.lat,
        lon: currentPosition?.lon,
      });
      setTrailName('');
      setDescription('');
      setPhotoDataUrl(undefined);
      setShowComposer(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupSharedRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = lookupRouteId.trim();
    if (!id) return;
    setLookupMessage('');
    try {
      const snap = await getDoc(doc(db, 'routes', id));
      if (!snap.exists()) {
        setLookupMessage('No shared route found with that ID.');
        return;
      }
      const d = snap.data();
      const loaded: RecordedRouteItem = {
        id: snap.id,
        ownerId: d.ownerId,
        ownerName: d.ownerName,
        title: d.title,
        region: d.region,
        adventureType: d.adventureType,
        visibility: d.visibility,
        shareCode: d.shareCode,
        distanceKm: d.distanceKm,
        elevationGainM: d.elevationGainM,
        maxElevationM: d.maxElevationM,
        durationSec: d.durationSec,
        gpxData: d.gpxData,
        createdAtMs: d.createdAt?.toMillis?.() || Date.now(),
      };
      onLoadSharedRoute(loaded);
      setLookupMessage(`Loaded "${loaded.title}" by ${loaded.ownerName}.`);
      setLookupRouteId('');
    } catch (err) {
      if (err instanceof Error && err.message.includes('permission')) {
        handleFirestoreError(err, OperationType.GET, `routes/${id}`);
      }
      setLookupMessage('Route lookup failed (offline or private route).');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-zinc-50">
            Trail Conditions &amp; Shared Routes
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Crowd-sourced hazard alerts, landslide/ice photos, and friend route sharing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowComposer((v) => !v)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4" />
          {showComposer ? 'Close Form' : 'Report Trail Condition'}
        </button>
      </div>

      {/* Report Composer */}
      {showComposer && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Region</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionId)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
              >
                <option value="khumbu">Khumbu (Everest)</option>
                <option value="annapurna">Annapurna</option>
                <option value="pokhara">Pokhara / Sarangkot</option>
                <option value="langtang">Langtang</option>
                <option value="manaslu">Manaslu</option>
                <option value="mustang">Upper Mustang</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Severity</span>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as 'clear' | 'caution' | 'hazard')}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
              >
                <option value="clear">Clear / Good</option>
                <option value="caution">Caution Advised</option>
                <option value="hazard">Hazard / Blocked</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Hazard Type</span>
              <select
                value={hazardType}
                onChange={(e) => setHazardType(e.target.value)}
                className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
              >
                <option value="Snow / Ice">Snow / Ice</option>
                <option value="Landslide / Rockfall">Landslide / Rockfall</option>
                <option value="Bridge / River">Bridge / River</option>
                <option value="High Wind / Thermal">High Wind / Thermal</option>
                <option value="Trail Clear">Trail Clear</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Trail Segment / Location
            </span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              placeholder="e.g., Thukla Pass stone steps above 4,800m"
              value={trailName}
              onChange={(e) => setTrailName(e.target.value)}
              className="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Condition Notes
            </span>
            <textarea
              required
              minLength={4}
              maxLength={580}
              rows={3}
              placeholder="Describe footing, snowpack, bridge status, or paragliding wind gusts..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-xs font-semibold text-slate-900 dark:text-zinc-100 cursor-pointer">
                <Camera className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                {photoDataUrl ? 'Replace Photo' : 'Attach Trail Photo'}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {photoDataUrl && (
                <img
                  src={photoDataUrl}
                  alt="Attached trail condition preview"
                  className="h-11 w-16 object-cover rounded-lg border border-slate-300 dark:border-zinc-700"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black text-xs font-semibold hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? 'Posting...' : 'Publish Alert'}
            </button>
          </div>
        </form>
      )}

      {/* Region Filter */}
      <div className="flex flex-wrap gap-1.5">
        {['all', 'khumbu', 'annapurna', 'pokhara', 'langtang', 'manaslu'].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRegionFilter(r)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold capitalize transition-colors ${
              regionFilter === r
                ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-black dark:border-white'
                : 'bg-white dark:bg-zinc-950 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-800'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Reports Feed */}
      <div className="space-y-3">
        {filteredReports.map((rep) => (
          <article
            key={rep.id}
            className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {rep.severity === 'hazard' ? (
                    <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                  ) : rep.severity === 'caution' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <h3 className="text-sm font-bold text-slate-950 dark:text-zinc-50">
                    {rep.trailName}
                  </h3>
                </div>
                <div className="text-xs text-slate-600 dark:text-zinc-400">
                  {rep.severity.toUpperCase()} · {rep.hazardType} · {rep.region.toUpperCase()} · Reported by {rep.authorName}
                  {rep.pendingSync ? ' · Queued Offline' : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onConfirmReport(rep.id)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">{rep.confirmCount}</span>
              </button>
            </div>

            <p className="text-sm text-slate-800 dark:text-zinc-200 leading-relaxed">
              {rep.description}
            </p>

            {rep.photoDataUrl && (
              <img
                src={rep.photoDataUrl}
                alt={`Condition photo for ${rep.trailName}`}
                className="max-h-56 w-auto rounded-xl border border-slate-200 dark:border-zinc-800 object-cover"
              />
            )}
          </article>
        ))}
      </div>

      {/* Friend Route Sharing & Public GPX Routes */}
      <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-950 dark:text-zinc-50 inline-flex items-center gap-2">
              <Share2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Friend Shared Routes
            </h3>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Load a friend&apos;s Route ID or browse public Nepal GPX tracks.
            </p>
          </div>
        </div>

        <form onSubmit={handleLookupSharedRoute} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Paste shared Route ID..."
              value={lookupRouteId}
              onChange={(e) => setLookupRouteId(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black text-xs font-semibold"
          >
            Load Route
          </button>
        </form>
        {lookupMessage && (
          <p className="text-xs text-slate-700 dark:text-zinc-300">{lookupMessage}</p>
        )}

        {publicRoutes.length > 0 && (
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {publicRoutes.map((route) => (
              <div key={route.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-950 dark:text-zinc-50">
                    {route.title}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                    By {route.ownerName} · {route.distanceKm.toFixed(1)} km · Peak {route.maxElevationM}m
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadSharedRoute(route)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-900 dark:text-zinc-100"
                  >
                    Preview on Map
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadGpxFile(route.title, route.gpxData)}
                    className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    GPX
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
