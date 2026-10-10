// Petits hooks de chargement (sans bibliothèque) + cache mémoire partagé pour le contenu stable.
import { useCallback, useEffect, useState } from "react";

const cache = new Map<string, unknown>();

export function useLoad<T>(key: string, fn: () => Promise<T>, { cached = false } = {}) {
  const [data, setData] = useState<T | undefined>(() => (cached ? (cache.get(key) as T | undefined) : undefined));
  const [error, setError] = useState<Error | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  useEffect(() => {
    let live = true;
    fn()
      .then((d) => {
        if (!live) return;
        if (cached) cache.set(key, d);
        setData(d);
        setError(null);
      })
      .catch((e: Error) => live && setError(e));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  return { data, error, reload, setData };
}
