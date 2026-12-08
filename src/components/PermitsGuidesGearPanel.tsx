import React, { useState } from 'react';
import { Award, Backpack, CheckSquare, FileText, ShieldCheck, Square, UserCheck } from 'lucide-react';
import { NEPAL_GEAR, NEPAL_GUIDES, NEPAL_PERMITS } from '../data/nepalData';
import type { AdventureType, RegionId } from '../types/nepal';

interface PermitsGuidesGearPanelProps {
  selectedRegion: RegionId | 'all';
  gearCheckedIds: string[];
  permitsObtainedIds: string[];
  onToggleGear: (id: string) => void;
  onTogglePermit: (id: string) => void;
}

export const PermitsGuidesGearPanel: React.FC<PermitsGuidesGearPanelProps> = ({
  selectedRegion,
  gearCheckedIds,
  permitsObtainedIds,
  onToggleGear,
  onTogglePermit,
}) => {
  const [subTab, setSubTab] = useState<'permits' | 'gear' | 'guides'>('permits');
  const [gearFilter, setGearFilter] = useState<AdventureType | 'all'>('all');
  const [requestedGuideId, setRequestedGuideId] = useState<string | null>(null);

  const permits =
    selectedRegion === 'all'
      ? NEPAL_PERMITS
      : NEPAL_PERMITS.filter((p) => p.region === selectedRegion);

  const guides =
    selectedRegion === 'all'
      ? NEPAL_GUIDES
      : NEPAL_GUIDES.filter((g) => g.region === selectedRegion);

  const gearList = NEPAL_GEAR.filter(
    (item) => gearFilter === 'all' || item.category === 'all' || item.category === gearFilter
  );

  const checkedWeightKg = (
    NEPAL_GEAR.filter((g) => gearCheckedIds.includes(g.id)).reduce(
      (sum, g) => sum + g.weightGrams,
      0
    ) / 1000
  ).toFixed(2);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950 dark:text-zinc-50">
            Permits, Gear &amp; Certified Guides
          </h2>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            Official entry documentation, alpine packing weights, and licensed NMA/TAAN/CAAN professionals.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setSubTab('permits')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'permits'
                ? 'bg-slate-950 text-white dark:bg-white dark:text-black'
                : 'text-slate-700 dark:text-zinc-300'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Permits
          </button>
          <button
            type="button"
            onClick={() => setSubTab('gear')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'gear'
                ? 'bg-slate-950 text-white dark:bg-white dark:text-black'
                : 'text-slate-700 dark:text-zinc-300'
            }`}
          >
            <Backpack className="w-3.5 h-3.5" />
            Gear Checklist
          </button>
          <button
            type="button"
            onClick={() => setSubTab('guides')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              subTab === 'guides'
                ? 'bg-slate-950 text-white dark:bg-white dark:text-black'
                : 'text-slate-700 dark:text-zinc-300'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Guides &amp; Pilots
          </button>
        </div>
      </div>

      {/* Permits View */}
      {subTab === 'permits' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {permits.map((permit) => {
            const obtained = permitsObtainedIds.includes(permit.id);
            return (
              <div
                key={permit.id}
                className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-zinc-50">
                      {permit.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                      {permit.authority} · Region: {permit.region.toUpperCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePermit(permit.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                      obtained
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white dark:bg-zinc-900 text-slate-800 dark:text-zinc-200 border-slate-300 dark:border-zinc-700'
                    }`}
                  >
                    {obtained ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                    {obtained ? 'Obtained' : 'Mark Ready'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-black rounded-xl p-3 border border-slate-200 dark:border-zinc-800">
                  <div>
                    <span className="text-slate-500 dark:text-zinc-400 block">Foreign Fee</span>
                    <span className="font-mono font-bold text-slate-950 dark:text-zinc-50">
                      {permit.feeForeignNpr}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-zinc-400 block">SAARC Fee</span>
                    <span className="font-mono font-bold text-slate-950 dark:text-zinc-50">
                      {permit.feeSaarcNpr}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-700 dark:text-zinc-300 space-y-1">
                  <div>
                    <strong>Where to obtain:</strong> {permit.whereToObtain}
                  </div>
                  <div>
                    <strong>Checklist:</strong> {permit.requirements.join(' · ')}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Gear Checklist View */}
      {subTab === 'gear' && (
        <div className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'trekking', 'hiking', 'cycling', 'paragliding'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGearFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold capitalize transition-colors ${
                    gearFilter === cat
                      ? 'bg-slate-950 text-white border-slate-950 dark:bg-white dark:text-black dark:border-white'
                      : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-300 dark:border-zinc-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="text-xs font-mono tabular-nums font-bold text-slate-900 dark:text-zinc-100">
              Packed: {gearCheckedIds.length}/{NEPAL_GEAR.length} items · {checkedWeightKg} kg
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {gearList.map((item) => {
              const checked = gearCheckedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleGear(item.id)}
                  className="w-full min-h-[52px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-zinc-900/60 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {checked ? (
                      <CheckSquare className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-400 dark:text-zinc-600 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate ${
                          checked
                            ? 'line-through text-slate-500 dark:text-zinc-500'
                            : 'text-slate-950 dark:text-zinc-50'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {item.essential ? 'Mandatory Safety Gear' : 'Recommended'} · {item.category}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-400 shrink-0">
                    {item.weightGrams}g
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Recommended Certified Guides */}
      {subTab === 'guides' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {guides.map((guide) => {
            const isRequested = requestedGuideId === guide.id;
            return (
              <div
                key={guide.id}
                className="rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-bold text-slate-950 dark:text-zinc-50">
                        {guide.name}
                      </h3>
                      {guide.verified && (
                        <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                      {guide.role} · {guide.experienceYears} yrs exp · License {guide.licenseId}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-slate-950 dark:text-zinc-50">
                      ${guide.dailyRateUsd}/day
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400 uppercase">
                      {guide.region}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-700 dark:text-zinc-300 space-y-1">
                  <div>
                    <strong>Specialties:</strong> {guide.specialties.join(' · ')}
                  </div>
                  <div>
                    <strong>Languages:</strong> {guide.languages.join(', ')}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setRequestedGuideId(isRequested ? null : guide.id)}
                  className={`w-full min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                    isRequested
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-950 dark:bg-white text-white dark:text-black hover:opacity-90'
                  }`}
                >
                  <Award className="w-4 h-4" />
                  {isRequested ? 'Guide Dispatch Card Saved Offline' : 'Request Availability & Briefing'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
