import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import useFetch from '../../hooks/useFetch';
import { userService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { profileSchema } from '../../utils/schemas';
import { ROLE_LABELS } from '../../constants/roles';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import { Input, Textarea } from '../../components/FormField';
import { PageLoader } from '../../components/Spinner';
import { ErrorState } from '../../components/EmptyState';
import { formatDate } from '../../utils/format';

const passwordSchema = z.object({
  currentPassword: z.string().min(6, 'Enter your current password'),
  newPassword: z.string().min(8, 'Use at least 8 characters'),
}).refine((v) => v.currentPassword !== v.newPassword, { message: 'New password must be different', path: ['newPassword'] });

// Profile page: edit personal details and change password.
export default function Profile() {
  const { updateUser } = useAuth();
  const { data, loading, error, reload } = useFetch(() => userService.getProfile(), []);
  const [tab, setTab] = useState('details');

  const details = useForm({ resolver: zodResolver(profileSchema) });
  const pw = useForm({ resolver: zodResolver(passwordSchema) });

  // Fill the form once the profile has loaded.
  useEffect(() => { if (data) details.reset({ name: data.name, phone: data.phone, address: data.address || '' }); }, [data]); // eslint-disable-line

  const saveDetails = async (values) => {
    try { const res = await userService.updateProfile(values); updateUser({ name: res.data.name }); toast.success('Profile saved'); reload(); }
    catch (e) { toast.error(e.message); }
  };
  const savePassword = async (values) => {
    try { await userService.changePassword(values); toast.success('Password updated'); pw.reset(); }
    catch (e) { toast.error(e.message); }
  };

  if (loading) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Profile" description="Manage your account details and password." />
      <div className="card mb-4 flex items-center gap-4 p-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-forest text-xl font-bold text-white">{data.name.charAt(0)}</span>
        <div>
          <p className="font-semibold">{data.name}</p>
          <p className="text-sm text-muted">{data.email} · {ROLE_LABELS[data.role]} · Member since {formatDate(data.joinedOn)}</p>
        </div>
        <div className="ml-auto"><StatusBadge status={data.status} /></div>
      </div>

      <div className="mb-4 flex gap-1 border-b border-slate-200" role="tablist">
        {[['details', 'Personal details'], ['security', 'Password']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === k ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{label}</button>
        ))}
      </div>

      {tab === 'details' ? (
        <form onSubmit={details.handleSubmit(saveDetails)} className="card space-y-5 p-6" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Full name" error={details.formState.errors.name?.message} {...details.register('name')} />
            <Input label="Phone" error={details.formState.errors.phone?.message} {...details.register('phone')} />
          </div>
          <Input label="Email" value={data.email} disabled readOnly hint="Email can’t be changed. Contact support if you need to update it." />
          <Textarea label="Address" rows={2} {...details.register('address')} />
          <div className="flex justify-end"><Button type="submit" loading={details.formState.isSubmitting} disabled={!details.formState.isDirty}>Save changes</Button></div>
        </form>
      ) : (
        <form onSubmit={pw.handleSubmit(savePassword)} className="card space-y-5 p-6" noValidate>
          <Input label="Current password" type="password" autoComplete="current-password" error={pw.formState.errors.currentPassword?.message} {...pw.register('currentPassword')} />
          <Input label="New password" type="password" autoComplete="new-password" error={pw.formState.errors.newPassword?.message} {...pw.register('newPassword')} />
          <div className="flex justify-end"><Button type="submit" loading={pw.formState.isSubmitting}>Update password</Button></div>
        </form>
      )}
    </div>
  );
}
