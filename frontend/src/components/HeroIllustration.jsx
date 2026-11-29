// Simple e-waste recycling illustration: devices flowing into a recycling loop.
export default function HeroIllustration() {
  return (
    <svg viewBox="0 0 480 400" className="h-auto w-full" role="img" aria-label="Devices entering a recycling loop and coming out as reusable materials">
      <rect x="8" y="8" width="464" height="384" rx="12" fill="#0A4A3F" />
      {/* loop arrows */}
      <g fill="none" stroke="#16A34A" strokeWidth="10" strokeLinecap="round">
        <path d="M290 120a95 95 0 0 1 80 70" />
        <path d="M372 250a95 95 0 0 1-110 70" />
        <path d="M200 300a95 95 0 0 1-40-130" />
      </g>
      <g fill="#16A34A">
        <path d="M376 172l14 28-30 2z" />
        <path d="M246 328l28-16-6 30z" />
        <path d="M154 150l-6 30-24-18z" />
      </g>
      {/* centre leaf */}
      <circle cx="240" cy="220" r="46" fill="#DCFCE7" />
      <path d="M240 246c-22-6-26-28-22-46 24 0 40 10 44 30-4 8-12 14-22 16z" fill="#16A34A" />
      <path d="M240 246c4-14 10-24 20-32" stroke="#064E3B" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* laptop */}
      <g transform="translate(40 50)">
        <rect x="0" y="0" width="92" height="58" rx="5" fill="#F4F8F5" /><rect x="7" y="7" width="78" height="44" rx="2" fill="#063B32" />
        <path d="M-10 64h112l-10 10H0z" fill="#CBD5E1" />
      </g>
      {/* phone */}
      <g transform="translate(350 40)">
        <rect width="48" height="86" rx="8" fill="#F4F8F5" /><rect x="5" y="9" width="38" height="62" rx="2" fill="#063B32" /><circle cx="24" cy="79" r="3" fill="#94A3B8" />
      </g>
      {/* battery */}
      <g transform="translate(60 300)">
        <rect width="76" height="38" rx="6" fill="#F4F8F5" /><rect x="76" y="12" width="7" height="14" rx="2" fill="#F4F8F5" />
        <rect x="6" y="6" width="26" height="26" rx="3" fill="#16A34A" />
      </g>
      {/* monitor */}
      <g transform="translate(340 292)">
        <rect width="96" height="62" rx="5" fill="#F4F8F5" /><rect x="6" y="6" width="84" height="46" rx="2" fill="#063B32" /><rect x="38" y="62" width="20" height="10" fill="#CBD5E1" /><rect x="26" y="72" width="44" height="5" rx="2" fill="#CBD5E1" />
      </g>
    </svg>
  );
}
