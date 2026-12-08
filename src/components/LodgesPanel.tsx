import React, { useState } from 'react';
import { BedDouble, Calendar, CheckCircle2, MapPin, Mountain, Phone, X } from 'lucide-react';
import { NEPAL_LODGES } from '../data/nepalData';
import type { LodgeBookingItem, LodgeItem, RegionId } from '../types/nepal';

interface LodgesPanelProps {
  selectedRegion: RegionId | 'all';
  onRegionFilter: (r: RegionId | 'all') => void;
  bookings: LodgeBookingItem[];
  onCreateBooking: (input: {
    lodge: LodgeItem;
    checkInDate: string;
    nights: number;
    guests: number;
    notes: string;
  }) => Promise<void>;
  onCancelBooking: (bookingId: string) => Promise<void>;
}

const REGIONS: { id: RegionId | 'all'; label: string }[] = [
  { id: 'all', label: 'All Regions' },
  { id: 'khumbu', label: 'Khumbu' },
  { id: 'annapurna', label: 'Annapurna' },
  { id: 'langtang', label: 'Langtang' },
  { id: 'pokhara', label: 'Pokhara' },
  { id: 'manaslu', label: 'Manaslu' },
];

export const LodgesPanel: React.FC<LodgesPanelProps> = ({
  selectedRegion,
  onRegionFilter,
  bookings,
  onCreateBooking,
  onCancelBooking,
}) => {
  const [bookingLodge, setBookingLodge] = useState<LodgeItem | null>(null);
  const [checkInDate, setCheckInDate] = useState(() => {
    const d = new Date(Date.now() + 86400000 * 2);
    return d.toISOString().slice(0, 10);
  });
  const [nights, setNights] = useState(1);
  const [guests, setGuests] = useState(2);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [brokenImg, setBrokenImg] = useState<Record<string, boolean>>({});
  const [statusMsg, setStatusMsg] = useState<string>('');

  const filtered =
    selectedRegion === 'all'
      ? NEPAL_LODGES
      : NEPAL_LODGES.filter((l) => l.region === selectedRegion);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingLodge) return;
    setSubmitting(true);
    try {
      await onCreateBooking({
        lodge: bookingLodge,
        checkInDate,
        nights,
        guests,
        notes,
      });
      setStatusMsg(`Reservation confirmed at ${bookingLodge.name} for ${checkInDate}.`);
      setBookingLodge(null);
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-zinc-50">
            Teahouses &amp; Mountain Lodges
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Pre-book trailside beds along long-distance Himalayan corridors; cached for offline reference.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onRegionFilter(r.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedRegion === r.id
                  ? 'bg-slate-950 text-white dark:bg-white dark:text-black'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-medium text-emerald-950 dark:text-emerald-200 flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {statusMsg}
          </span>
          <button
            type="button"
            onClick={() => setStatusMsg('')}
            className="text-xs underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Lodge Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((lodge) => (
          <article
            key={lodge.id}
            className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/3] w-full bg-slate-200 dark:bg-zinc-900 relative overflow-hidden">
              {!brokenImg[lodge.id] ? (
                <img
                  src={lodge.image}
                  alt={lodge.name}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenImg((p) => ({ ...p, [lodge.id]: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 dark:from-zinc-900 dark:to-black p-4 text-center">
                  <Mountain className="w-8 h-8 text-slate-600 dark:text-zinc-400 mb-2" />
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    {lodge.name}
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                <div className="text-xs font-mono tabular-nums opacity-95">
                  {lodge.village} · {lodge.elevationM}m
                </div>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-950 dark:text-zinc-50">
                  {lodge.name}
                </h3>
                <div className="text-xs text-slate-600 dark:text-zinc-400">
                  {lodge.amenities.join(' · ')}
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-800 dark:text-zinc-200 pt-1">
                  <span className="font-bold">NPR {lodge.priceNpr}/night</span>
                  <span>·</span>
                  <span>{lodge.bedsAvailable} beds open</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setBookingLodge(lodge)}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
                >
                  <BedDouble className="w-4 h-4" />
                  Book Bed
                </button>
                <a
                  href={`tel:${lodge.phone}`}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900"
                  aria-label={`Call ${lodge.name}`}
                >
                  <Phone className="w-4 h-4" />
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* User's Active Bookings */}
      {bookings.length > 0 && (
        <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-950 dark:text-zinc-50">
            Your Lodge Reservations ({bookings.length})
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {bookings.map((b) => (
              <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-950 dark:text-zinc-50">
                    {b.lodgeName}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400 font-mono tabular-nums">
                    Check-in {b.checkInDate} · {b.nights} night(s) · {b.guests} guest(s) ·{' '}
                    <span
                      className={
                        b.status === 'confirmed'
                          ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                          : 'text-slate-500 line-through'
                      }
                    >
                      {b.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                    </span>
                    {b.pendingSync ? ' · Queued Offline' : ''}
                  </div>
                </div>
                {b.status === 'confirmed' && (
                  <button
                    type="button"
                    onClick={() => onCancelBooking(b.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    Cancel Booking
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingLodge && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-950 dark:text-zinc-50">
                  Reserve {bookingLodge.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-zinc-400 inline-flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {bookingLodge.village} ({bookingLodge.elevationM}m) · NPR {bookingLodge.priceNpr}/night
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingLodge(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-950 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block sm:col-span-3">
                <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300 inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Check-in Date
                </span>
                <input
                  type="date"
                  required
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="mt-1 w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
                />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Nights</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={nights}
                  onChange={(e) => setNights(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm font-mono text-slate-950 dark:text-zinc-50"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Trekkers</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  required
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm font-mono text-slate-950 dark:text-zinc-50"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Arrival Note (Meals / Porter / Dietary)
              </span>
              <textarea
                rows={2}
                maxLength={250}
                placeholder="Arriving around 15:30 via Namche trail, need hot thermos..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-sm text-slate-950 dark:text-zinc-50"
              />
            </label>

            <div className="flex items-center justify-between pt-2">
              <div className="text-xs font-mono font-bold text-slate-900 dark:text-zinc-100">
                Est. NPR {(bookingLodge.priceNpr * nights * Math.ceil(guests / 2)).toLocaleString()}
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting ? 'Confirming...' : 'Confirm Reservation'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
