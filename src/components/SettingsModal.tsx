import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  HardDrive,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Trash2,
  Vibrate,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { OFFLINE_MAP_PACKS } from '../data/nepalData';
import type { RegionId } from '../types/nepal';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  onTestHaptic: () => void;
  cachedPacks: Record<string, number>;
  onDownloadPack: (region: RegionId) => Promise<void>;
  onDeletePack: (region: RegionId) => Promise<void>;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodType: string;
  onSaveEmergencyInfo: (name: string, phone: string, blood: string) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  isDarkMode,
  onToggleTheme,
  hapticsEnabled,
  onToggleHaptics,
  onTestHaptic,
  cachedPacks,
  onDownloadPack,
  onDeletePack,
  user,
  onSignIn,
  onSignOut,
  emergencyContactName,
  emergencyContactPhone,
  bloodType,
  onSaveEmergencyInfo,
}) => {
  const [name, setName] = useState(emergencyContactName);
  const [phone, setPhone] = useState(emergencyContactPhone);
  const [blood, setBlood] = useState(bloodType);
  const [downloadingRegion, setDownloadingRegion] = useState<RegionId | null>(null);
  const [savedIce, setSavedIce] = useState(false);

  if (!isOpen) return null;

  const handleSaveIce = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveEmergencyInfo(name.trim(), phone.trim(), blood.trim());
    setSavedIce(true);
    setTimeout(() => setSavedIce(false), 2000);
  };

  const handleDownload = async (region: RegionId) => {
    setDownloadingRegion(region);
    try {
      await onDownloadPack(region);
    } finally {
      setDownloadingRegion(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-black text-slate-950 dark:text-zinc-50 p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Trail Settings &amp; Offline Storage</h2>
            <p className="text-xs text-slate-600 dark:text-zinc-400">
              Display visibility, haptic waypoints, offline region packs &amp; cloud backup
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-zinc-800"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Display Mode: Daylight High-Contrast vs OLED True Black */}
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isDarkMode ? (
                <Moon className="w-5 h-5 text-orange-400 shrink-0" />
              ) : (
                <Sun className="w-5 h-5 text-orange-600 shrink-0" />
              )}
              <div>
                <div className="text-sm font-bold">
                  {isDarkMode ? 'OLED Black Mode (Night / Battery Saver)' : 'Daylight High-Contrast Mode'}
                </div>
                <div className="text-xs text-slate-600 dark:text-zinc-400">
                  {isDarkMode
                    ? 'Pure #000000 canvas reduces AMOLED power draw on multi-day treks.'
                    : 'Maximized glare resistance for direct Himalayan sunlight.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Switch to {isDarkMode ? 'Daylight' : 'Black Mode'}
            </button>
          </div>
        </div>

        {/* Haptic Feedback Alerts */}
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Vibrate className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <div>
              <div className="text-sm font-bold">Critical Waypoint Haptics</div>
              <div className="text-xs text-slate-600 dark:text-zinc-400">
                Vibrate when approaching passes, bridges, or avalanche chutes
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTestHaptic}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 text-xs font-semibold"
            >
              Test Pulse
            </button>
            <button
              type="button"
              onClick={onToggleHaptics}
              className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold ${
                hapticsEnabled
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-300 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200'
              }`}
            >
              {hapticsEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>
        </div>

        {/* Cloud Sync & Google Account */}
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <div className="text-sm font-bold">Cross-Device Cloud Sync</div>
                <div className="text-xs text-slate-600 dark:text-zinc-400">
                  {user
                    ? `Signed in as ${user.displayName || user.email}`
                    : 'Sign in with Google to back up GPX routes, bookings & checklists'}
                </div>
              </div>
            </div>
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 text-xs font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Google
              </button>
            )}
          </div>
          <PWAInstallButton />
        </div>

        {/* Private Emergency Contact (ICE) */}
        <form
          onSubmit={handleSaveIce}
          className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-4 space-y-3"
        >
          <div className="text-sm font-bold">Personal Emergency Contact (ICE)</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              placeholder="Contact Name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-xs"
            />
            <input
              type="tel"
              placeholder="Phone (+977...)"
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-xs font-mono"
            />
            <input
              type="text"
              placeholder="Blood Type (e.g. O+)"
              maxLength={10}
              value={blood}
              onChange={(e) => setBlood(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-black text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black text-xs font-semibold"
          >
            {savedIce ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : null}
            {savedIce ? 'ICE Saved & Synced' : 'Save Emergency Profile'}
          </button>
        </form>

        {/* Offline Regional Topographic Cache Manager */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <h3 className="text-sm font-bold">Offline Regional Topographic Map Packs</h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-800 px-4">
            {OFFLINE_MAP_PACKS.map((pack) => {
              const isCached = Boolean(cachedPacks[pack.region]);
              const isBusy = downloadingRegion === pack.region;
              return (
                <div key={pack.region} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-950 dark:text-zinc-50 truncate">
                      {pack.label}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                      {pack.sizeMb} MB · {pack.tileCount.toLocaleString()} tiles · {pack.contoursResolutionM}m contours
                    </div>
                  </div>
                  {isCached ? (
                    <button
                      type="button"
                      onClick={() => onDeletePack(pack.region)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-400 text-xs font-semibold shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Cached
                      <Trash2 className="w-3.5 h-3.5 ml-1 opacity-70" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownload(pack.region)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 dark:bg-white text-white dark:text-black text-xs font-semibold shrink-0 disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {isBusy ? 'Caching...' : 'Download'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
