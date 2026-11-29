import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';

const FAQ = [
  ['What is an EPR credit?', 'A credit is issued for each verified kilogram of e-waste that is recycled. Producers use credits to show they have met their recycling targets.'],
  ['Who issues credits?', 'Credits are issued only after the recycler verifies the weight and completes recycling. Administrators can review and adjust the ledger, and every change is logged.'],
  ['Can organizations buy credits?', 'Yes. Organizations can buy credits from recyclers and retire them against their annual target.'],
  ['Where do I find my certificates?', 'Organizations can download certificates from their dashboard after each compliance period is filed.'],
];

export default function EprCredits() {
  return (
    <>
      <PageHero title="EPR credits" text="How credits are earned, traded and reported." />
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-3">
        {[['Earn', 'Citizens and recyclers earn credits from verified recycling.'], ['Buy and retire', 'Organizations buy credits and retire them against targets.'], ['Report', 'Compliance reports and certificates are generated from the ledger.']].map(([t, d]) => (
          <div key={t} className="card p-6"><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></div>
        ))}
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <h2 className="text-xl font-bold">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-4"><summary className="cursor-pointer text-sm font-semibold">{q}</summary><p className="mt-2 text-sm text-muted">{a}</p></details>
          ))}
        </div>
        <Link to="/register" className="btn-primary mt-8">Create account</Link>
      </section>
    </>
  );
}
