import React from 'react';
import { Spinner } from './basics';

/**
 * columns: [{ key, label, render?(row), className? }]
 * rowKey: field or function used as the React key (defaults to id / _id).
 */
export function Table({ columns, rows = [], emptyMessage = 'No records found.', loading = false, onRowClick, rowKey }) {
  const keyOf = (row, i) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey || 'id'] ?? row._id ?? i);

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-white">
      <table className="min-w-full divide-y divide-[var(--border)] text-sm">
        <thead className="bg-[var(--surface-soft)] text-left text-[11px] uppercase tracking-[0.2em] text-[var(--text-muted)]">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={`whitespace-nowrap px-4 py-3 font-semibold ${column.className || ''}`}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {loading ? (
            <tr>
              <td className="px-4 py-10" colSpan={columns.length}>
                <Spinner />
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td className="px-4 py-10 text-center text-[var(--text-muted)]" colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr
                key={keyOf(row, i)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`hover:bg-[var(--surface-soft)]/60 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((column) => (
                  <td key={column.key} className={`px-4 py-3 align-top text-[var(--text)] ${column.className || ''}`}>
                    {column.render ? column.render(row) : row[column.key] ?? '-'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
