import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import { Input } from '../../components/FormField';
import { PageLoader } from '../../components/Spinner';
import { ErrorState } from '../../components/EmptyState';

const Toggle = ({ label, hint, ...props }) => (
  <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
    <span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted">{hint}</span></span>
    <input type="checkbox" className="mt-1 h-4 w-4 accent-green-600" {...props} />
  </label>
);

// Admin platform settings (GET/PUT /admin/settings).
export default function Settings() {
  const { data, loading, error, reload } = useFetch(() => adminService.getSettings(), []);
  const { register, handleSubmit, reset, formState: { isSubmitting, isDirty } } = useForm();
  useEffect(() => { if (data) reset(data); }, [data]); // eslint-disable-line

  const onSubmit = async (v) => {
    try { await adminService.saveSettings({ ...v, creditPerKg: Number(v.creditPerKg), minPickupWeight: Number(v.minPickupWeight) }); toast.success('Settings saved'); reload(); }
    catch (e) { toast.error(e.message); }
  };

  if (loading) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description="Platform-wide rules for credits, pickups and registration." />
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5 p-6">
        <Input label="Platform name" {...register('platformName')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="EPR credits per verified kg" type="number" step="0.1" {...register('creditPerKg')} />
          <Input label="Minimum pickup weight (kg)" type="number" step="0.1" {...register('minPickupWeight')} />
        </div>
        <div className="divide-y divide-slate-100 border-t border-slate-100">
          <Toggle label="Allow new registrations" hint="Turn off to pause sign-ups for all roles." {...register('allowRegistrations')} />
          <Toggle label="Send email notifications" hint="Email users when pickups change status." {...register('emailNotifications')} />
          <Toggle label="Auto-approve collection centers" hint="Skip manual verification for new centers." {...register('autoApproveCenters')} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={!isDirty} onClick={() => reset(data)}>Discard changes</Button>
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save settings</Button>
        </div>
      </form>
    </div>
  );
}
