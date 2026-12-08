import React, { useState } from 'react';
import { Download, FileCode2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

function downloadAndroidBuildKit() {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://himaltrail.app';
  const host = typeof window !== 'undefined' ? window.location.host : 'himaltrail.app';

  const twaManifest = {
    packageId: 'np.himaltrail.offline',
    host,
    name: 'HimalTrail Nepal',
    launcherName: 'HimalTrail',
    display: 'standalone',
    themeColor: '#000000',
    navigationColor: '#000000',
    backgroundColor: '#000000',
    startUrl: '/',
    iconUrl: `${origin}/pwa-512x512.png`,
    maskableIconUrl: `${origin}/pwa-maskable-512x512.png`,
    enableNotifications: false,
    fallbackType: 'customtabs',
    appVersionName: '1.0.0',
    appVersionCode: 1,
    signingKey: {
      path: './android.keystore',
      alias: 'himaltrail',
    },
    buildScript: 'npx @bubblewrap/cli init --manifest ' + origin + '/manifest.webmanifest && npx @bubblewrap/cli build',
  };

  const blob = new Blob([JSON.stringify(twaManifest, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'twa-manifest-android-apk.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showApkModal, setShowApkModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            install();
          } else {
            setShowApkModal(true);
          }
        }}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-black font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'w-full min-h-[44px] px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4" />
        {isInstallable ? 'Install Android App' : 'Android App / APK'}
      </button>

      {showApkModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-950 dark:text-zinc-50 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0" />
                <h3 className="text-base font-bold">Android App &amp; APK Export</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowApkModal(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-950 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3.5 text-xs text-slate-700 dark:text-zinc-300 space-y-1.5">
                <div className="font-bold text-slate-950 dark:text-zinc-50">Install on iPhone / iPad</div>
                <p>Tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong> for full offline use.</p>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3.5 text-xs text-slate-700 dark:text-zinc-300 space-y-1.5">
                <div className="font-bold text-slate-950 dark:text-zinc-50">
                  1. Direct Android Chrome Install (Instant WebAPK)
                </div>
                <p>
                  Open this URL in <strong>Chrome on Android</strong>, tap the browser menu (<strong>⋮</strong>), and tap <strong>Install app</strong> / <strong>Add to Home screen</strong>. Chrome packages it as a standalone offline Android app.
                </p>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-black p-3.5 text-xs text-slate-700 dark:text-zinc-300 space-y-2">
              <div className="font-bold text-slate-950 dark:text-zinc-50">
                2. Compile Signed Android .APK Package
              </div>
              <p>
                Signed <code>.apk</code> binaries require the Android SDK (not present in browser sandboxes). Download the Bubblewrap TWA manifest below and run <code>npx @bubblewrap/cli build</code> or upload this app URL to PWABuilder to generate your signed <code>.apk</code>.
              </p>
              <button
                type="button"
                onClick={downloadAndroidBuildKit}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs transition-colors"
              >
                <FileCode2 className="w-4 h-4" />
                Download Android TWA APK Config
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
