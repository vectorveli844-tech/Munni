import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white dark:bg-black text-slate-950 dark:text-zinc-50 p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-300 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-6 space-y-4">
            <h2 className="text-xl font-bold font-display">Application Recovery</h2>
            <p className="text-sm text-slate-700 dark:text-zinc-300 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-orange-600 text-white font-semibold text-sm px-4 py-2.5 hover:bg-orange-700 transition-colors"
            >
              Reload HimalTrail
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
