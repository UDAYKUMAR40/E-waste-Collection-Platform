import { useEffect, useState } from 'react';

// Returns value after it stops changing for `ms` milliseconds (used for search boxes).
export default function useDebounce(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
