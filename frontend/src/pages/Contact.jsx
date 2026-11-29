import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { toast } from 'sonner';
import PageHero from '../components/PageHero';
import Button from '../components/Button';
import { Input, Textarea } from '../components/FormField';
import { contactSchema } from '../utils/schemas';
import { reportService } from '../services';

export default function Contact() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(contactSchema) });
  const onSubmit = async (v) => {
    try { await reportService.contact(v); setSent(true); reset(); toast.success('Message sent'); }
    catch (e) { toast.error(e.message); }
  };
  return (
    <>
      <PageHero title="Contact us" text="Questions about pickups, credits or onboarding? We reply within one working day." />
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          {[[Mail, 'Email', 'support@ewasteepr.in'], [Phone, 'Phone', '1800 123 4567 (Mon–Sat, 9–6)'], [MapPin, 'Office', 'Sector 17, Chandigarh, India']].map(([Icon, t, d]) => (
            <div key={t} className="card flex items-center gap-4 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-md bg-mint text-deep"><Icon size={20} /></span><div><p className="text-sm font-semibold">{t}</p><p className="text-sm text-muted">{d}</p></div></div>
          ))}
        </div>
        <div className="card p-6">
          {sent ? (
            <div className="py-10 text-center"><CheckCircle2 size={40} className="mx-auto text-brand" /><h2 className="mt-3 font-semibold">Message sent</h2><p className="text-sm text-muted">Thanks for getting in touch. We’ll reply by email.</p><Button variant="outline" className="mt-5" onClick={() => setSent(false)}>Send another message</Button></div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Your name" error={errors.name?.message} {...register('name')} />
                <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
              </div>
              <Input label="Subject" error={errors.subject?.message} {...register('subject')} />
              <Textarea label="Message" error={errors.message?.message} {...register('message')} />
              <div className="flex justify-end"><Button type="submit" loading={isSubmitting}>Send message</Button></div>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
