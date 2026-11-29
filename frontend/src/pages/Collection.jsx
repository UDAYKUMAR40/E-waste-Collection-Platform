import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import PageHero from '../components/PageHero';
import { EWASTE_CATEGORIES } from '../constants/roles';

const NOT_ACCEPTED = ['Broken glass or loose mercury', 'Medical or radioactive equipment', 'Wet or leaking batteries (call us first)', 'General household waste'];

export default function Collection() {
  return (
    <>
      <PageHero title="E-waste collection" text="What we collect, how to prepare it and how to book." />
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-semibold">We accept</h2>
          <ul className="mt-4 space-y-2">{EWASTE_CATEGORIES.map((c) => <li key={c} className="flex items-center gap-2 text-sm"><Check size={16} className="text-brand" />{c}</li>)}</ul>
        </div>
        <div className="card p-6">
          <h2 className="font-semibold">We can’t accept</h2>
          <ul className="mt-4 space-y-2">{NOT_ACCEPTED.map((c) => <li key={c} className="flex items-center gap-2 text-sm"><X size={16} className="text-red-500" />{c}</li>)}</ul>
          <h2 className="mt-8 font-semibold">Before your pickup</h2>
          <p className="mt-2 text-sm text-muted">Back up and sign out of your devices, remove SIM and memory cards, and keep batteries in their devices where possible.</p>
        </div>
      </section>
      <section className="bg-mint"><div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <h2 className="text-xl font-bold text-forest">Book a pickup in two minutes</h2><Link to="/login" className="btn-dark px-6 py-3">Request pickup</Link>
      </div></section>
    </>
  );
}
