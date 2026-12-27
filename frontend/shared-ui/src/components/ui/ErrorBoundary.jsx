import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center px-6 text-center">
        <div className="portal-card max-w-xl rounded-3xl p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-[var(--accent)]">{this.props.portalName || 'ULMS'}</p>
          <h1 className="mt-3 text-3xl font-semibold text-[var(--brand-strong)]">Something went wrong</h1>
          <p className="mt-4 text-sm leading-6 text-[var(--text-muted)]">The page hit an unexpected error. Reload to try again.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-6 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white">
            Reload
          </button>
        </div>
      </div>
    );
  }
}
