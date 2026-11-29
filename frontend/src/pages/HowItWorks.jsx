import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';

const STEPS = [
  ['Request', 'Citizen', 'Choose the e-waste category, item count, estimated weight, address and a preferred date.'],
  ['Accept and schedule', 'Collection center', 'A center accepts the request and confirms a pickup slot.'],
  ['Collect', 'Collection center', 'The center collects the items and adds them to its inventory.'],
  ['Dispatch and receive', 'Collection center → Recycler', 'Inventory is dispatched. The recycler marks the shipment as received.'],
  ['Verify weight', 'Recycler', 'The recycler weighs the shipment and records the verified weight.'],
  ['Complete recycling', 'Recycler', 'Recycling is completed and EPR credits are issued from the verified weight.'],
  ['Report and certify', 'Organization · Admin', 'Organizations buy and retire credits and download compliance certificates. Admins review approvals.'],
];

export default function HowItWorks() {
  return (
    <>
      <PageHero title="How it works" text="Seven steps from a pickup request to a verified EPR credit." />
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <ol className="relative border-l-2 border-mint">
          {STEPS.map(([t, who, d], i) => (
            <li key={t} className="mb-8 ml-8 last:mb-0">
              <span className="absolute -left-[17px] flex h-8 w-8 items-center justify-center rounded-full bg-forest text-sm font-bold text-white">{i + 1}</span>
              <h2 className="font-semibold">{t}</h2>
              <p className="text-xs font-medium text-brand">{who}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <Link to="/register" className="btn-primary mt-10">Get started</Link>
      </section>
    </>
  );
}
