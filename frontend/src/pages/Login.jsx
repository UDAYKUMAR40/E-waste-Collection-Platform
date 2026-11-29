import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import AuthLayout from '../layouts/AuthLayout';
import Button from '../components/Button';
import { Input } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { loginSchema } from '../utils/schemas';
import { ROLE_BASE_PATH } from '../constants/roles';
import { USE_MOCK } from '../api/client';

// Demo accounts shown only when VITE_USE_MOCK=true
const DEMOS = [['Citizen', 'citizen@demo.com'], ['Center', 'center@demo.com'], ['Recycler', 'recycler@demo.com'], ['Organization', 'org@demo.com'], ['Admin', 'admin@demo.com']];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      // Send people back to the page they were trying to open, else their dashboard.
      navigate(location.state?.from || `${ROLE_BASE_PATH[user.role]}/dashboard`, { replace: true });
    } catch (e) { setServerError(e.message); }
  };

  return (
    <AuthLayout title="Log in" subtitle="Use your E-WasteEPR account to continue." footer={<>New here? <Link to="/register" className="font-medium text-brand hover:underline">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">{serverError}</p>}
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <div className="text-right"><Link to="/forgot-password" className="text-sm text-brand hover:underline">Forgot password?</Link></div>
        <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
      </form>
      {USE_MOCK && (
        <div className="mt-6 border-t border-slate-100 pt-4">
          <p className="mb-2 text-xs text-muted">Demo mode: pick a role (password is <b>password123</b>)</p>
          <div className="flex flex-wrap gap-2">
            {DEMOS.map(([label, email]) => (
              <button key={email} type="button" className="btn-outline btn-sm" onClick={() => { setValue('email', email); setValue('password', 'password123'); }}>{label}</button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
