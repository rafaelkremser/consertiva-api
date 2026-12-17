import { z } from 'zod'

// Wherever a password is chosen: the owner's at sign-up, a new teammate's,
// and one's own new one. Signing in takes any length, so a password chosen
// before the minimum went up from 6 still works
export const PASSWORD_MIN_LENGTH = 8

export const newPasswordSchema = z.string().min(PASSWORD_MIN_LENGTH)
