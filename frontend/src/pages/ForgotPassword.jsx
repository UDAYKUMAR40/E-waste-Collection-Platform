import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import Button from '../components/Button';
import { Input } from '../components/FormField';
import { authService } from '../services';
import { forgotSchema } from '../utils/schemas';

export default function ForgotPassword() {
  const [sentTo, setSentTo] = useState('');
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (v) => {
    setServerError('');
    try { await authService.forgotPassword(v); setSentTo(v.email); } catch (e) { setServerError(e.message); }
  };

  return (
    <AuthLayout title="Reset your password" subtitle="We’ll email you a link to choose a new one." footer={<Link to="/login" className="font-medium text-brand hover:underline">Back to log in</Link>}>
      {sentTo ? (
        <div className="py-4 text-center">
          <MailCheck size={40} className="mx-auto text-brand" />
          <h2 className="mt-3 font-semibold">Check your inbox</h2>
          <p className="mt-1 text-sm text-muted">If <b>{sentTo}</b> has an account, a reset link is on its way.</p>
          <Button variant="outline" className="mt-5" onClick={() => setSentTo('')}>Use a different email</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
          <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
          <Button type="submit" className="w-full" loading={isSubmitting}>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}
