import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Input, Select, useDebounce } from '@ulms/shared-ui';
import { academics, users } from '../api/admin';

/** Dropdown of users of one profile type (e.g. FACULTY), labelled by email. */
export function UserSelect({ profileType, value, onChange, placeholder = 'Select…', ...rest }) {
  const q = useQuery({ queryKey: ['users', 'picker', profileType], queryFn: () => users.list({ profileType, limit: 100 }), staleTime: 60_000 });
  const options = (q.data?.items || []).map((u) => ({ value: String(u._id || u.id), label: u.email }));
  return <Select {...rest} value={value || ''} onChange={(e) => onChange(e.target.value)} options={options} placeholder={q.isPending ? 'Loading…' : placeholder} />;
}

/**
 * Find a user by email and pick them. Calls onPick(user) with { _id, email, profileType }.
 * Used wherever an admin works on one student's records.
 */
export function UserLookup({ profileType = 'STUDENT', onPick, label = 'Find student by email' }) {
  const [text, setText] = useState('');
  const search = useDebounce(text.trim(), 300);
  const q = useQuery({
    queryKey: ['users', 'lookup', profileType, search],
    queryFn: () => users.list({ profileType, search, limit: 8 }),
    enabled: search.length >= 2,
  });
  const results = q.data?.items || [];

  return (
    <div className="relative max-w-md">
      <label className="mb-1 block text-sm font-semibold">{label}</label>
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="name@ulms.edu" autoComplete="off" />
      {search.length >= 2 && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
          {q.isPending && <li className="px-3 py-2 text-sm text-[var(--text-muted)]">Searching…</li>}
          {!q.isPending && results.length === 0 && <li className="px-3 py-2 text-sm text-[var(--text-muted)]">No matches</li>}
          {results.map((u) => (
            <li key={u._id}>
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-sm hover:bg-[var(--surface-soft)]"
                onClick={() => {
                  onPick({ ...u, _id: String(u._id || u.id) });
                  setText('');
                }}
              >
                {u.email} <span className="text-xs text-[var(--text-muted)]">· {u.profileType}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Chip showing the picked user with a clear button. */
export function PickedUser({ user, onClear }) {
  if (!user) return null;
  return (
    <div className="inline-flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-white px-4 py-2 text-sm">
      <span className="font-semibold">{user.email}</span>
      <span className="font-mono text-xs text-[var(--text-muted)]">{user._id}</span>
      <Button size="sm" variant="ghost" onClick={onClear}>Change</Button>
    </div>
  );
}

/** Semester dropdown (newest first); value is the semester id. */
export function SemesterSelect({ value, onChange, placeholder = 'Select semester', ...rest }) {
  const q = useQuery({ queryKey: ['academics', 'semesters'], queryFn: academics.semestersAll, staleTime: 60_000 });
  const options = (q.data?.semesters || []).map((s) => ({ value: s._id, label: `${s.name}${s.status === 'ACTIVE' ? ' (active)' : ''} · ${s.academicYearId?.year || ''}` }));
  return <Select {...rest} value={value || ''} onChange={(e) => onChange(e.target.value)} options={options} placeholder={placeholder} />;
}

/** Course dropdown; value is the course id. */
export function CourseSelect({ value, onChange, placeholder = 'Select course', ...rest }) {
  const q = useQuery({ queryKey: ['academics', 'courses', 'all'], queryFn: () => academics.courses({ limit: 100 }), staleTime: 60_000 });
  const options = (q.data?.items || []).map((c) => ({ value: c._id, label: `${c.code} · ${c.title}` }));
  return <Select {...rest} value={value || ''} onChange={(e) => onChange(e.target.value)} options={options} placeholder={placeholder} />;
}

/** Map of user id → email for one profile type (≤100 users), for labelling ids in tables. */
export function useUserEmails(profileType) {
  const q = useQuery({ queryKey: ['users', 'picker', profileType], queryFn: () => users.list({ profileType, limit: 100 }), staleTime: 60_000 });
  const map = {};
  (q.data?.items || []).forEach((u) => { map[String(u._id || u.id)] = u.email; });
  return map;
}

/** Map of course id → "CODE" (≤100 courses), for labelling ids in tables. */
export function useCourseCodes() {
  const q = useQuery({ queryKey: ['academics', 'courses', 'all'], queryFn: () => academics.courses({ limit: 100 }), staleTime: 60_000 });
  const map = {};
  (q.data?.items || []).forEach((c) => { map[String(c._id)] = c.code; });
  return map;
}
