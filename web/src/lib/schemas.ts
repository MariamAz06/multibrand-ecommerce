import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

export type LoginValues = z.infer<typeof loginSchema>

export const registerSchema = z
  .object({
    nom: z.string().min(2),
    email: z.string().email(),
    telephone: z.string().min(8),
    password: z.string().min(8),
    confirm: z.string().min(8),
  })
  .refine((data) => data.password === data.confirm, {
    path: ['confirm'],
    message: 'mismatch',
  })

export type RegisterValues = z.infer<typeof registerSchema>

export const checkoutSchema = z.object({
  nom: z.string().min(2),
  telephone: z.string().min(8),
  email: z.string().email().or(z.literal('')).optional(),
  adresse: z.string().min(5),
  gouvernorat: z.string().min(2),
  notes: z.string().optional(),
  couponCode: z.string().optional(),
  paiement: z.enum(['cod', 'online']),
})

export type CheckoutValues = z.infer<typeof checkoutSchema>
