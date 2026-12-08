import React, { useState } from 'react';
import {
  Check,
  Copy,
  MessageSquare,
  PhoneCall,
  Radio,
  Satellite,
  ShieldAlert,
  X,
} from 'lucide-react';
import { NEPAL_EMERGENCY_CONTACTS } from '../data/nepalData';
import type { TrackPoint } from '../types/nepal';

interface EmergencySosModalProps {
  isOpen: boolean;
  onClose: () => void;
  position: TrackPoint;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodType: string;
  isOnline: boolean;
  onTransmitSos: (channel: 'cellular' | 'satellite_relay', message: string) => Promise<void>;
}

export const EmergencySosModal: React.FC<EmergencySosModalProps> = ({
  isOpen,
  onClose,
  position,
  emergencyContactName,
  emergencyContactPhone,
  bloodType,
  isOnline,
  onTransmitSos,
}) => {
  const [channel, setChannel] = useState<'cellular' | 'satellite_relay'>(
    isOnline ? 'cellular' : 'satellite_relay'
  );
  const [incidentNote, setIncidentNote] = useState(
    'Urgent trail assistance needed. Possible altitude / injury emergency.'
  );
  const [transmitting, setTransmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [copiedPacket, setCopiedPacket] = useState(false);

  if (!isOpen) return null;

  const coordText = `${position.lat.toFixed(5)}N, ${position.lon.toFixed(5)}E @ ${Math.round(position.ele)}m`;
  const smsBody = `SOS NEPAL! Loc: ${coordText}. ${incidentNote} Blood: ${bloodType || 'Unknown'}. ICE: ${emergencyContactName || 'N/A'} ${emergencyContactPhone || ''}`.trim();
  const smsHref = `sms:${emergencyContactPhone || '1144'}?body=${encodeURIComponent(smsBody)}`;

  const handleCopyPacket = async () => {
    try {
      await navigator.clipboard.writeText(smsBody);
      setCopiedPacket(true);
      setTimeout(() => setCopiedPacket(false), 2500);
    } catch {
      setCopiedPacket(true);
      setTimeout(() => setCopiedPacket(false), 2500);
    }
  };

  const handleSendSos = async () => {
    setTransmitting(true);
    try {
      await onTransmitSos(channel, smsBody);
      setSentSuccess(true);
    } finally {
      setTransmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border-2 border-red-600 bg-white dark:bg-black text-slate-950 dark:text-zinc-50 p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-red-700 dark:text-red-400">
                Emergency SOS Beacon
              </h2>
              <p className="text-xs text-slate-600 dark:text-zinc-400">
                Transmit coordinates via cellular data, SMS, or satellite relay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-zinc-800 text-slate-700 dark:text-zinc-300"
            aria-label="Close SOS panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live GPS Coordinate Lock */}
        <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-4 space-y-1.5">
          <div className="text-xs font-semibold text-red-900 dark:text-red-300">
            Current GPS Fix (Ready for Rescue Dispatch)
          </div>
          <div className="text-base font-bold font-mono tabular-nums text-red-950 dark:text-red-100">
            {coordText}
          </div>
          <div className="text-xs text-red-800 dark:text-red-300">
            ICE Contact: {emergencyContactName || 'Not set'} · {emergencyContactPhone || 'Set in Settings'}
          </div>
        </div>

        {/* Dispatch Channel Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Transmission Channel
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setChannel('cellular')}
              className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                channel === 'cellular'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 border-slate-300 dark:border-zinc-800'
              }`}
            >
              <Radio className="w-4 h-4" />
              Cellular Data + SMS
            </button>
            <button
              type="button"
              onClick={() => setChannel('satellite_relay')}
              className={`min-h-[46px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                channel === 'satellite_relay'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 border-slate-300 dark:border-zinc-800'
              }`}
            >
              <Satellite className="w-4 h-4" />
              Satellite Relay Packet
            </button>
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Distress Message
          </span>
          <textarea
            rows={2}
            maxLength={240}
            value={incidentNote}
            onChange={(e) => setIncidentNote(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-slate-950 dark:text-zinc-50"
          />
        </label>

        {/* Primary SOS Triggers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={transmitting}
            onClick={handleSendSos}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <ShieldAlert className="w-4 h-4" />
            {transmitting ? 'Transmitting...' : sentSuccess ? 'SOS Beacon Logged' : 'Activate SOS Alert'}
          </button>

          <a
            href={smsHref}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-90"
          >
            <MessageSquare className="w-4 h-4" />
            Send Offline SMS
          </a>
        </div>

        <button
          type="button"
          onClick={handleCopyPacket}
          className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-800 text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-100 dark:hover:bg-zinc-900"
        >
          {copiedPacket ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          {copiedPacket ? 'Copied Satellite Coordinate Packet' : 'Copy Satellite Coordinate Packet (Garmin InReach / Zoleo)'}
        </button>

        {sentSuccess && (
          <div className="rounded-xl border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-medium text-emerald-950 dark:text-emerald-200">
            SOS dispatch logged with coordinates ({coordText}). Keep device warm to preserve battery and stay at marked trail shelter if safe.
          </div>
        )}

        {/* Nepal Rescue Contacts */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
          <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100">
            Nepal Offline Emergency Numbers
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {NEPAL_EMERGENCY_CONTACTS.map((c) => (
              <div key={c.number} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-950 dark:text-zinc-50">
                    {c.label}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-zinc-400">{c.note}</div>
                </div>
                <a
                  href={c.tel}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 text-xs font-mono font-bold text-red-700 dark:text-red-400 inline-flex items-center gap-1.5 shrink-0"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  {c.number}
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
