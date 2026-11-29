import { z } from 'zod';

// Zod validation schemas shared by the forms.
export const loginSchema = z.object({
  email: z.string().min(1, 'Enter your email').email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email address'),
    phone: z.string().regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number'),
    role: z.enum(['citizen', 'center', 'recycler', 'organization']),
    password: z.string().min(8, 'Use at least 8 characters'),
    confirmPassword: z.string(),
    // Required for centers, recyclers and organizations (checked below)
    registrationId: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postalCode: z.string().optional(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
  .superRefine((v, ctx) => {
    if (v.role === 'citizen') return;
    const need = { registrationId: 'Enter your registration / licence number', address: 'Enter the business address', city: 'Enter the city', state: 'Enter the state', postalCode: 'Enter the PIN code' };
    Object.entries(need).forEach(([k, msg]) => {
      if (!v[k] || !String(v[k]).trim()) ctx.addIssue({ code: 'custom', path: [k], message: msg });
    });
  });

export const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export const pickupSchema = z.object({
  category: z.string().min(1, 'Choose an e-waste category'),
  itemCount: z.coerce.number().int().min(1, 'At least 1 item'),
  estimatedWeight: z.coerce.number().min(0.1, 'Enter an estimated weight'),
  address: z.string().min(8, 'Enter the full pickup address'),
  city: z.string().min(2, 'Enter the city'),
  state: z.string().min(2, 'Enter the state'),
  postalCode: z.string().min(3, 'Enter the PIN code'),
  preferredDate: z.string().min(1, 'Choose a pickup date'),
  notes: z.string().optional(),
});

export const contactSchema = z.object({
  name: z.string().min(2, 'Enter your name'),
  email: z.string().email('Enter a valid email address'),
  subject: z.string().min(3, 'Add a subject'),
  message: z.string().min(10, 'Write at least 10 characters'),
});

export const profileSchema = z.object({
  name: z.string().min(2, 'Enter your name'),
  phone: z.string().regex(/^[0-9+\-\s]{10,15}$/, 'Enter a valid phone number'),
  address: z.string().optional(),
});

export const weightSchema = z.object({
  verifiedWeight: z.coerce.number().min(0.1, 'Enter the verified weight in kg'),
  remarks: z.string().optional(),
});
