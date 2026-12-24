import { z } from 'zod'
import { GOVERNORATES } from './governorates'
import { normalizeTunisianPhone } from './phone'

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

/** Les messages sont des clés i18n, traduites à l'affichage */
export const checkoutSchema = z.object({
  nom: z.string().trim().min(2, 'validation.nameRequired'),
  telephone: z
    .string()
    .trim()
    .min(1, 'validation.phoneRequired')
    .refine((v) => v === '' || normalizeTunisianPhone(v) !== null, 'validation.phoneInvalid'),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || z.email().safeParse(v).success, 'validation.emailInvalid')
    .optional(),
  adresse: z.string().trim().min(5, 'validation.addressMin'),
  gouvernorat: z
    .string()
    .refine(
      (v) => (GOVERNORATES as readonly string[]).includes(v),
      'validation.governorateRequired',
    ),
  notes: z.string().optional(),
  couponCode: z.string().optional(),
  paiement: z.enum(['cod', 'online']),
})

export type CheckoutValues = z.infer<typeof checkoutSchema>
