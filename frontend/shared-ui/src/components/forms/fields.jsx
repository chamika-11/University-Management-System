import React, { forwardRef, useId, useState } from 'react';
import { useApi } from '../../api/ApiProvider';
import { parseError } from '../../utils/errorParser';

const CONTROL =
  'w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text)] outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-sky-100 disabled:bg-[var(--surface-soft)] aria-[invalid=true]:border-red-400';

/**
 * Label, control, hint and error message. The child control receives `id`
 * and `aria-invalid` automatically.
 */
export function FormField({ label, error, hint, children, required, className = '' }) {
  const id = useId();
  const message = typeof error === 'string' ? error : error?.message;
  const control = React.isValidElement(children)
    ? React.cloneElement(children, { id: children.props.id || id, 'aria-invalid': message ? true : undefined })
    : children;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-semibold text-[var(--text)]">
          {label}
          {required && <span className="text-[var(--danger)]"> *</span>}
        </label>
      )}
      {control}
      {hint && !message && <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p>}
      {message && <p className="mt-1 text-xs font-medium text-[var(--danger)]">{message}</p>}
    </div>
  );
}

export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
  return <input ref={ref} {...props} className={`${CONTROL} ${className}`} />;
});

export const Textarea = forwardRef(function Textarea({ className = '', rows = 4, ...props }, ref) {
  return <textarea ref={ref} rows={rows} {...props} className={`${CONTROL} ${className}`} />;
});

/** options: [{ value, label }] or strings. */
export const Select = forwardRef(function Select({ options = [], placeholder, className = '', ...props }, ref) {
  return (
    <select ref={ref} {...props} className={`${CONTROL} ${className}`}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o;
        return (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        );
      })}
    </select>
  );
});

/** withTime switches to datetime-local. */
export const DatePicker = forwardRef(function DatePicker({ withTime = false, className = '', ...props }, ref) {
  return <input ref={ref} type={withTime ? 'datetime-local' : 'date'} {...props} className={`${CONTROL} ${className}`} />;
});

export function Checkbox({ label, ...props }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--text)]">
      <input type="checkbox" {...props} className="h-4 w-4 rounded border-[var(--border)] accent-[var(--brand)]" />
      {label}
    </label>
  );
}

/**
 * Uploads a file through the gateway (POST /api/v1/documents/upload) and
 * calls onUploaded(file) with the stored file record ({ _id, originalName, ... }).
 * `fileUrl(file)` gives the gateway download path for it.
 */
export function FileUpload({ onUploaded, accept, maxSizeMb = 10, isPublic = false, label = 'Choose file', disabled }) {
  const api = useApi();
  const [state, setState] = useState({ busy: false, error: null, name: null, progress: 0 });

  const onChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > maxSizeMb * 1024 * 1024) {
      setState({ busy: false, error: `File is larger than ${maxSizeMb} MB`, name: null, progress: 0 });
      return;
    }
    const form = new FormData();
    form.append('file', file);
    form.append('isPublic', String(isPublic));
    setState({ busy: true, error: null, name: file.name, progress: 0 });
    try {
      const res = await api.post('/api/v1/documents/upload', form, {
        onUploadProgress: (p) => p.total && setState((s) => ({ ...s, progress: Math.round((p.loaded / p.total) * 100) })),
      });
      const stored = res.data.data.file;
      setState({ busy: false, error: null, name: file.name, progress: 100 });
      onUploaded?.(stored);
    } catch (err) {
      setState({ busy: false, error: parseError(err, 'Upload failed'), name: null, progress: 0 });
    }
  };

  return (
    <div>
      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--brand)] bg-[var(--surface-soft)] px-4 py-2 text-sm font-semibold text-[var(--brand)] ${disabled || state.busy ? 'pointer-events-none opacity-50' : ''}`}>
        <input type="file" className="sr-only" accept={accept} onChange={onChange} disabled={disabled || state.busy} />
        {state.busy ? `Uploading ${state.progress}%` : label}
      </label>
      {state.name && !state.busy && !state.error && <p className="mt-1 text-xs text-[var(--success)]">Uploaded {state.name}</p>}
      {state.error && <p className="mt-1 text-xs font-medium text-[var(--danger)]">{state.error}</p>}
    </div>
  );
}

/** Gateway path that downloads a stored file (needs the Authorization header; see downloadFile). */
export const fileUrl = (fileOrId) => `/api/v1/documents/files/${typeof fileOrId === 'string' ? fileOrId : fileOrId?._id || fileOrId?.id}`;

/** Downloads a file through the API client (so the bearer token is sent) and saves it. */
export async function downloadFile(api, pathOrUrl, filename = 'download') {
  const res = await api.get(pathOrUrl, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
