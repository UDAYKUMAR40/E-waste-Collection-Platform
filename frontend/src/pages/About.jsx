import { Link } from 'react-router-dom';
import { Users, Boxes, Factory, Building2 } from 'lucide-react';
import PageHero from '../components/PageHero';

const ROLES = [
  [Users, 'Citizens', 'Book pickups, track them and earn credits for what they recycle.'],
  [Boxes, 'Collection centers', 'Accept requests, schedule pickups and manage inventory.'],
  [Factory, 'Recyclers', 'Receive shipments, verify weights and complete recycling.'],
  [Building2, 'Organizations', 'Meet EPR targets with verified credits and compliance reports.'],
];

export default function About() {
  return (
    <>
      <PageHero title="About E-WasteEPR" text="A shared record for everyone who handles e-waste, from the household that discards a phone to the producer that answers for it." />
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl font-bold">Our purpose</h2>
          <p className="mt-3 text-muted">Extended Producer Responsibility (EPR) makes producers accountable for the e-waste their products become. It only works when every kilogram is traceable. E-WasteEPR gives each participant a clear role and a common, verified record.</p>
          <p className="mt-3 text-muted">Weights are checked by recyclers, approvals are reviewed by administrators, and every change is written to an audit log.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {ROLES.map(([Icon, t, d]) => (
            <div key={t} className="card p-5"><Icon size={22} className="text-brand" /><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-1 text-sm text-muted">{d}</p></div>
          ))}
        </div>
      </section>
      <section className="bg-mint"><div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <h2 className="text-xl font-bold text-forest">Join the platform</h2><Link to="/register" className="btn-dark px-6 py-3">Create account</Link>
      </div></section>
    </>
  );
}
