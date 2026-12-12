import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorText } from './api.js';

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Fetches a list/object. Keeps old data on screen while reloading, so lists do not flash. */
export function useData(url, { skip = false, interval = 0, pick = (r) => r.data } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!skip);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (skip) return;
    let live = true;
    if (first.current || !interval) setLoading(true);
    api
      .get(url)
      .then((r) => {
        if (!live) return;
        setData(pick(r));
        setError('');
      })
      .catch((e) => live && setError(errorText(e)))
      .finally(() => {
        if (live) {
          setLoading(false);
          first.current = false;
        }
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, skip, tick]);
  useEffect(() => {
    if (!interval || skip) return;
    const id = setInterval(
      () => document.visibilityState === 'visible' && setTick((t) => t + 1),
      interval
    );
    return () => clearInterval(id);
  }, [interval, skip]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload, setData };
}
