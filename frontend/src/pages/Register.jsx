import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import AuthLayout from '../layouts/AuthLayout';
import Button from '../components/Button';
import { Input, Select } from '../components/FormField';
import { authService } from '../services';
import { registerSchema } from '../utils/schemas';
import { REGISTRABLE_ROLES, ROLE_LABELS } from '../constants/roles';

export default function Register() {
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { role: 'citizen' } });
  const role = watch('role');
  const idLabel = { center: 'Collection centre licence number', recycler: 'Recycler certification number', organization: 'Company registration number' }[role];

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await authService.register(values);
      toast.success(values.role === 'citizen' ? 'Account created. Log in to continue.' : 'Account created. An administrator must approve it before you can log in.');
      navigate('/login');
    } catch (e) { setServerError(e.message); }
  };

  return (
    <AuthLayout wide title="Create your account" subtitle="Choose the role that matches how you’ll use the platform." footer={<>Already registered? <Link to="/login" className="font-medium text-brand hover:underline">Log in</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name / organization" error={errors.name?.message} {...register('name')} />
          <Select label="I am a" options={REGISTRABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} error={errors.role?.message} {...register('role')} />
          <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Input label="Phone" type="tel" error={errors.phone?.message} {...register('phone')} />
          <Input label="Password" type="password" autoComplete="new-password" error={errors.password?.message} hint="At least 8 characters." {...register('password')} />
          <Input label="Confirm password" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        </div>
        {role !== 'citizen' && (
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Input label={idLabel} error={errors.registrationId?.message} {...register('registrationId')} /></div>
            <div className="sm:col-span-2"><Input label="Business address" error={errors.address?.message} {...register('address')} /></div>
            <Input label="City" error={errors.city?.message} {...register('city')} />
            <Input label="State" error={errors.state?.message} {...register('state')} />
            <Input label="PIN code" error={errors.postalCode?.message} {...register('postalCode')} />
          </div>
        )}
        <p className="text-xs text-muted">Collection centers, recyclers and organizations are reviewed by an administrator before they can log in.</p>
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
