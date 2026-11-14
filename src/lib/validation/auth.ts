import { z } from 'zod';
import { DISTRICTS } from '@/lib/org';
import { ROLES } from '@/lib/auth/roles';

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required.')
  .max(254, 'Use 254 characters or fewer.')
  .email('Enter a valid email address.')
  .transform((value) => value.toLowerCase());

export const mobileSchema = z
  .string()
  .trim()
  .min(1, 'Mobile number is required.')
  .regex(/^7\d{8}$/, 'Enter the 9-digit mobile number without the leading 0.');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.'),
  rememberEmail: z.boolean().optional(),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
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
      .max(120, 'Use 120 characters or fewer.')
      .regex(/^[A-Za-z .'-]+$/, 'Use letters, spaces, apostrophes and hyphens only.'),
    role: z.enum(ROLES, { message: 'Select a portal role.' }),
    district: z.enum(DISTRICTS, { message: 'Select your district.' }).optional(),
    phone: mobileSchema,
    email: emailSchema,
    password: newPasswordSchema,
    confirm: z.string().min(1, 'Confirm your password.'),
    terms: z.boolean().refine(Boolean, {
      message: 'Accept the Department Data Protection & Archival Security Protocols.',
    }),
  })
  .refine(
    (values) => values.role === 'provincial_director' || Boolean(values.district),
    { path: ['district'], message: 'Select your district office.' },
  )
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
  district: z.enum(DISTRICTS).optional(),
});

export const profileIdSchema = z.object({
  userId: z.string().min(1),
});

export const rejectSchema = z.object({
  userId: z.string().min(1),
  reason: z.string().trim().max(240).optional(),
});

export const fullNameSchema = z
  .string()
  .trim()
  .min(3, 'Enter the full name as it appears in departmental records.')
  .max(120, 'Use 120 characters or fewer.')
  .regex(/^[A-Za-z .'-]+$/, 'Use letters, spaces, apostrophes and hyphens only.');

/**
 * Provisioning a verified account straight from governance — same validation
 * as the public registration form, minus the terms checkbox.
 */
export const provisionSchema = z
  .object({
    fullName: fullNameSchema,
    role: z.enum(ROLES, { message: 'Select a portal role.' }),
    district: z.enum(DISTRICTS, { message: 'Select a district.' }).optional(),
    phone: mobileSchema,
    email: emailSchema,
    password: newPasswordSchema.optional().or(z.literal('')),
    confirm: z.string().optional(),
  })
  .refine(
    (values) => values.role === 'provincial_director' || Boolean(values.district),
    { path: ['district'], message: 'Select the district office.' },
  )
  .refine((values) => !values.password || values.password === values.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match.',
  });

/** Provincial Director editing an admin or officer profile. */
export const managedProfileSchema = z.object({
  userId: z.string().min(1),
  fullName: fullNameSchema,
  designation: z.string().trim().max(160, 'Use 160 characters or fewer.').optional(),
  phone: mobileSchema,
  district: z.enum(DISTRICTS, { message: 'Select a district.' }),
});

/** A signed-in official editing their own staff details. */
export const ownProfileSchema = z.object({
  fullName: fullNameSchema,
  phone: mobileSchema,
  district: z.enum(DISTRICTS, { message: 'Select your district.' }).optional(),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password.'),
    password: newPasswordSchema,
    confirm: z.string().min(1, 'Confirm the new password.'),
  })
  .refine((values) => values.password === values.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match.',
  });

/** Governance editing any managed account (name, contact, role, status). */
export const accountEditSchema = z.object({
  userId: z.string().min(1),
  fullName: fullNameSchema,
  email: emailSchema,
  phone: mobileSchema,
  designation: z.string().trim().max(160, 'Use 160 characters or fewer.').optional(),
  district: z.enum(DISTRICTS, { message: 'Select a district.' }).optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(['active', 'blocked']).optional(),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ReauthValues = z.infer<typeof reauthSchema>;
export type ProvisionValues = z.infer<typeof provisionSchema>;
export type ManagedProfileValues = z.infer<typeof managedProfileSchema>;
export type OwnProfileValues = z.infer<typeof ownProfileSchema>;
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
export type AccountEditValues = z.infer<typeof accountEditSchema>;
