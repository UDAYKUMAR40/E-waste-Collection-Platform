import { useCallback, useEffect, useRef, useState } from 'react';

// Runs an async function and tracks { data, loading, error }.
// Call reload() to run it again (e.g. after an action succeeds).
export default function useFetch(fn, deps = []) {
  const [state, setState] = useState({ data: null, meta: null, loading: true, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await fnRef.current();
      setState({ data: res?.data ?? null, meta: res?.meta ?? null, loading: false, error: null });
    } catch (err) {
      setState({ data: null, meta: null, loading: false, error: err });
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run(); }, deps);

  return { ...state, reload: run };
}
