import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';

/** Accessible modal dialog: Escape and backdrop click close it, focus moves inside. */
export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size] || 'max-w-xl';

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`portal-card max-h-[92vh] w-full ${width} overflow-y-auto rounded-t-3xl bg-white p-6 outline-none sm:rounded-3xl`}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold text-[var(--brand-strong)]">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg px-2 text-xl leading-none text-[var(--text-muted)] hover:bg-[var(--surface-soft)]">
            ×
          </button>
        </div>
        <div className="mt-4">{children}</div>
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title = 'Are you sure?', message, confirmLabel = 'Confirm', danger = false, loading = false, onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message && <p className="text-sm text-[var(--text-muted)]">{message}</p>}
    </Modal>
  );
}

/** tabs: [{ key, label }]; controlled through value/onChange. */
export function Tabs({ tabs, value, onChange }) {
  const listRef = useRef(null);
  // On narrow screens the strip scrolls; keep the selected tab visible (e.g. when opened from a link).
  useEffect(() => {
    const el = listRef.current?.querySelector('[aria-selected="true"]');
    if (el && listRef.current.scrollWidth > listRef.current.clientWidth) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value]);
  return (
    <div ref={listRef} role="tablist" className="flex gap-1 overflow-x-auto rounded-2xl border border-[var(--border)] bg-white p-1">
      {tabs.map((tab) => {
        const active = tab.key === value;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition ${active ? 'bg-[var(--brand)] text-white' : 'text-[var(--text-muted)] hover:bg-[var(--surface-soft)]'}`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total } = pagination;
  return (
    <div className="flex items-center justify-between gap-3 pt-4 text-sm text-[var(--text-muted)]">
      <span>
        Page {page} of {totalPages} · {total} total
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}

/* ── Toasts ─────────────────────────────────────────────────────────────── */

const ToastContext = createContext(null);
let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (message, tone = 'info', duration = 3500) => {
      const id = ++toastSeq;
      setToasts((list) => [...list, { id, message, tone }]);
      if (duration) window.setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss],
  );

  const api = useRef(null);
  api.current = {
    show,
    success: (m) => show(m, 'success'),
    error: (m) => show(m, 'error', 6000),
    info: (m) => show(m, 'info'),
    dismiss,
  };

  const tones = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    error: 'border-red-200 bg-red-50 text-red-900',
    info: 'border-[var(--border)] bg-white text-[var(--text)]',
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg ${tones[t.tone] || tones.info}`}>
            <span>{t.message}</span>
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-base leading-none opacity-60 hover:opacity-100">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** toast.success('Saved'), toast.error(msg), toast.info(msg) */
export function useToast() {
  const ref = useContext(ToastContext);
  if (!ref) throw new Error('useToast must be used inside <ToastProvider>');
  // Stable wrapper whose methods always call the latest implementation.
  const [wrapper] = useState(() => ({
    show: (...a) => ref.current.show(...a),
    success: (m) => ref.current.success(m),
    error: (m) => ref.current.error(m),
    info: (m) => ref.current.info(m),
    dismiss: (id) => ref.current.dismiss(id),
  }));
  return wrapper;
}
