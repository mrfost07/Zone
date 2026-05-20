import { z } from 'zod';
import { LIMITS } from './constants.js';

/**
 * Public session/identity surface returned to clients.
 * Never includes password hashes, raw email, or secrets.
 */
export const SessionUserSchema = z.object({
  id: z.string().min(1),
  handle: z.string().min(LIMITS.HANDLE_MIN).max(LIMITS.HANDLE_MAX),
  isAnonymous: z.boolean(),
  createdAt: z.string().datetime(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const SessionSchema = z.object({
  user: SessionUserSchema,
  expiresAt: z.string().datetime(),
});
export type Session = z.infer<typeof SessionSchema>;

/**
 * Optional account upgrade — anonymous user attaches email + password.
 */
export const UpgradeAccountInputSchema = z
  .object({
    email: z.string().email().max(254),
    password: z.string().min(12).max(128),
  })
  .strict();
export type UpgradeAccountInput = z.infer<typeof UpgradeAccountInputSchema>;

export const LoginInputSchema = z
  .object({
    email: z.string().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();
export type LoginInput = z.infer<typeof LoginInputSchema>;
