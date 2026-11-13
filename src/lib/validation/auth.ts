import { z } from 'zod';
import { ROLES } from '@/lib/auth/roles';

export const OFFICIAL_DOMAIN = '@spid.gov.lk';

export const officialEmailSchema = z
  .string()
  .trim()
  .min(1, 'Official email is required.')
  .email('Enter a valid email address.')
  .refine((value) => value.toLowerCase().endsWith(OFFICIAL_DOMAIN), {
    message: `Use your official ${OFFICIAL_DOMAIN} address.`,
  });

export const loginSchema = z.object({
  email: officialEmailSchema,
  password: z.string().min(1, 'Password is required.'),
  rememberEmail: z.boolean().optional(),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: officialEmailSchema,
});

export const newPasswordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .regex(/[A-Z]/, 'Include an uppercase letter.')
  .regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/[0-9]/, 'Include a number.')
  .regex(/[^A-Za-z0-9]/, 'Include a symbol.');

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirm: z.string().min(1, 'Confirm the new password.'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match.',
  });

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, 'Enter your full name as it appears in departmental records.')
      .max(120, 'Use 120 characters or fewer.'),
    designation: z.string().trim().min(1, 'Select your designation.'),
    division: z.string().trim().min(1, 'Select your division.'),
    email: officialEmailSchema,
    password: newPasswordSchema,
    confirm: z.string().min(1, 'Confirm your password.'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match.',
  });

export const reauthSchema = z.object({
  password: z.string().min(1, 'Enter your password.'),
});

export const roleChangeSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(ROLES),
});

export const profileIdSchema = z.object({
  userId: z.string().min(1),
});

export const rejectSchema = z.object({
  userId: z.string().min(1),
  reason: z.string().trim().max(240).optional(),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ReauthValues = z.infer<typeof reauthSchema>;
