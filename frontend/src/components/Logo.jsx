import { Link } from 'react-router-dom';

// Brand mark: a hexagon (recycling loop) + wordmark.
export default function Logo({ to = '/', light = true }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="E-WasteEPR home">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill={light ? '#16A34A' : '#063B32'} />
        <path d="M16 7l7 4v8l-7 4-7-4v-8z" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="16" cy="15" r="2.4" fill="#DCFCE7" />
      </svg>
      <span className={`text-lg font-bold ${light ? 'text-white' : 'text-forest'}`}>
        E-Waste<span className={light ? 'text-green-300' : 'text-brand'}>EPR</span>
      </span>
    </Link>
  );
}
