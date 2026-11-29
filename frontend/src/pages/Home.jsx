import { Link } from 'react-router-dom';
import { Truck, Scale, Leaf, ShieldCheck, CalendarCheck, Award, Smartphone, Laptop, Tv, BatteryCharging, Printer, Plug, Refrigerator, Cable, Trees, Droplets, Wind } from 'lucide-react';
import HeroIllustration from '../components/HeroIllustration';
import useFetch from '../hooks/useFetch';
import { reportService } from '../services';
import { formatNumber } from '../utils/format';

const FEATURES = [
  { icon: Truck, title: 'Doorstep pickup', text: 'Book a collection slot online. A verified collection center comes to you.' },
  { icon: Scale, title: 'Verified weights', text: 'Recyclers weigh every shipment, so credits are based on real numbers.' },
  { icon: Leaf, title: 'EPR credit tracking', text: 'Follow each kilogram from your address to a credit on the ledger.' },
  { icon: ShieldCheck, title: 'Audit-ready records', text: 'Certificates and compliance reports are generated from verified data.' },
];
const STEPS = [
  { icon: CalendarCheck, title: 'Request a pickup', text: 'Choose the items, weight and a date that suits you.' },
  { icon: Truck, title: 'Center collects', text: 'A nearby collection center accepts, schedules and collects.' },
  { icon: Scale, title: 'Recycler verifies', text: 'The recycler receives the shipment and verifies its weight.' },
  { icon: Award, title: 'Credits issued', text: 'Recycling is completed and EPR credits are recorded.' },
];
const CATEGORIES = [
  [Smartphone, 'Mobile phones'], [Laptop, 'Laptops & computers'], [Tv, 'Televisions & monitors'], [BatteryCharging, 'Batteries'],
  [Printer, 'Printers & scanners'], [Plug, 'Small appliances'], [Refrigerator, 'Large appliances'], [Cable, 'Cables & accessories'],
];

export default function Home() {
  const { data: stats, loading } = useFetch(() => reportService.publicStats(), []);
  return (
    <>
      {/* Hero */}
      <section className="bg-forest text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Recycle e-waste responsibly and keep every credit on record.</h1>
            <p className="mt-5 max-w-xl text-lg text-green-100/90">E-WasteEPR connects citizens, collection centers, recyclers and producers on one platform for pickups, verified recycling and EPR credits.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login" className="btn-primary px-6 py-3">Request pickup</Link>
              <Link to="/how-it-works" className="btn border border-green-600 px-6 py-3 text-white hover:bg-deep">Learn more</Link>
            </div>
          </div>
          <HeroIllustration />
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-md bg-mint text-deep"><Icon size={22} /></span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold sm:text-3xl">How it works</h2>
          <p className="mt-2 max-w-2xl text-muted">From your doorstep to a verified credit in four steps.</p>
          <ol className="mt-10 grid gap-6 md:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">{i + 1}</span>
                  <Icon size={20} className="text-brand" />
                </div>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ol>
          <Link to="/how-it-works" className="btn-outline mt-8">See the full process</Link>
        </div>
      </section>

      {/* Platform statistics (from GET /public/stats) */}
      <section className="bg-deep text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {(loading ? Array.from({ length: 4 }) : stats || []).map((s, i) => (
            <div key={s?.key || i}>
              {s ? <p className="text-3xl font-bold">{formatNumber(s.value)}</p> : <div className="h-9 w-24 animate-pulse rounded bg-white/20" />}
              <p className="mt-1 text-sm text-green-100/80">{s?.label || ' '}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Accepted categories */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold sm:text-3xl">Accepted e-waste</h2>
        <p className="mt-2 max-w-2xl text-muted">If it has a plug, battery or circuit board, we can probably take it.</p>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {CATEGORIES.map(([Icon, label]) => (
            <Link key={label} to="/collection" className="card flex items-center gap-3 p-4 hover:border-brand">
              <Icon size={22} className="text-brand" /><span className="text-sm font-medium">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Environmental impact */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Why proper recycling matters</h2>
            <p className="mt-3 text-muted">Discarded electronics leak lead, mercury and cadmium into soil and water. Recovered properly, the same devices return copper, gold, aluminium and plastics to manufacturing.</p>
            <Link to="/about" className="btn-dark mt-6">About E-WasteEPR</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[[Trees, 'Less landfill', 'Devices are dismantled, not dumped.'], [Droplets, 'Cleaner water', 'Hazardous parts are handled safely.'], [Wind, 'Lower emissions', 'Recovered metals replace mined ore.']].map(([Icon, t, d]) => (
              <div key={t} className="rounded-lg bg-canvas p-5">
                <Icon size={22} className="text-brand" /><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-mint">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center">
          <div><h2 className="text-xl font-bold text-forest">Ready to recycle your old devices?</h2><p className="text-sm text-deep/80">Create a free account and book your first pickup in under two minutes.</p></div>
          <Link to="/register" className="btn-dark px-6 py-3">Create account</Link>
        </div>
      </section>
    </>
  );
}
