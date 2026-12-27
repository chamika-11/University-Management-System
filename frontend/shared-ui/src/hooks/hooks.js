import { useCallback, useEffect, useState } from 'react';

export function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Page/limit state for paginated lists; filters reset the page to 1. */
export function usePagination({ limit = 20, initialFilters = {} } = {}) {
  const [page, setPage] = useState(1);
  const [filters, setFiltersState] = useState(initialFilters);
  const setFilters = useCallback((next) => {
    setFiltersState((prev) => (typeof next === 'function' ? next(prev) : next));
    setPage(1);
  }, []);
  const params = { page, limit, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v != null)) };
  return { page, setPage, limit, filters, setFilters, params };
}

/** Seconds remaining until `deadline` (Date | ISO string), ticking every second. */
export function useCountdown(deadline) {
  const target = deadline ? new Date(deadline).getTime() : null;
  const calc = () => (target ? Math.max(0, Math.round((target - Date.now()) / 1000)) : null);
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (!target) return undefined;
    const id = window.setInterval(() => setLeft(calc()), 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return left;
}
