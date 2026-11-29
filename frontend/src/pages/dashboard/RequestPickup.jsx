import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { pickupService } from '../../services';
import { pickupSchema } from '../../utils/schemas';
import { EWASTE_CATEGORIES } from '../../constants/roles';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import { Input, Select, Textarea } from '../../components/FormField';

// Citizen: request an e-waste pickup. Validated with Zod, sent to POST /pickups.
export default function RequestPickup() {
  const [created, setCreated] = useState(null);
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(pickupSchema),
    defaultValues: { category: '', itemCount: 1, estimatedWeight: '', address: '', city: '', state: '', postalCode: '', preferredDate: '', notes: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await pickupService.create(values);
      setCreated(res.data);
      toast.success('Pickup requested');
    } catch (e) { setServerError(e.message); toast.error('Request failed'); }
  };

  if (created) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="card p-8 text-center">
          <CheckCircle2 size={44} className="mx-auto text-brand" />
          <h1 className="mt-3 text-xl font-bold">Pickup requested</h1>
          <p className="mt-1 text-sm text-muted">Your request <b>{created.id}</b> is with nearby collection centers. We’ll notify you when one accepts it.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Link to="/citizen/my-pickups" className="btn-primary">Track my pickups</Link>
            <Button variant="outline" onClick={() => { setCreated(null); reset(); }}>Request another</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Request pickup" description="Tell us what you’d like recycled and when we can collect it." />
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5 p-6" noValidate>
        {serverError && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label="E-waste category" placeholder="Choose a category" options={EWASTE_CATEGORIES} error={errors.category?.message} {...register('category')} />
          <Input label="Number of items" type="number" min="1" error={errors.itemCount?.message} {...register('itemCount')} />
          <Input label="Estimated weight (kg)" type="number" step="0.1" error={errors.estimatedWeight?.message} hint="A rough estimate is fine. The recycler verifies the final weight." {...register('estimatedWeight')} />
          <Input label="Preferred pickup date" type="date" error={errors.preferredDate?.message} {...register('preferredDate')} />
        </div>
        <Textarea label="Pickup address" rows={2} error={errors.address?.message} {...register('address')} />
        <div className="grid gap-5 sm:grid-cols-3">
          <Input label="City" error={errors.city?.message} {...register('city')} />
          <Input label="State" error={errors.state?.message} {...register('state')} />
          <Input label="PIN code" error={errors.postalCode?.message} {...register('postalCode')} />
        </div>
        <Textarea label="Notes for the collector (optional)" rows={2} placeholder="Gate code, landmark, best time…" {...register('notes')} />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={() => reset()}>Clear form</Button>
          <Button type="submit" loading={isSubmitting}>Submit request</Button>
        </div>
      </form>
    </div>
  );
}
