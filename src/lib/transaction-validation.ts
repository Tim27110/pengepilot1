import { z } from 'zod'
import { EXPENSE_CATEGORIES, INCOME_CATEGORY } from './finance'

const description = z.string().trim().min(1, 'Beskrivelse er påkrevd').max(120)
const amount = z.number().int().positive().max(2147483647)
const date = z.iso.date()

export function validCategory(type: string, category: string) {
  return type === 'income' ? category === INCOME_CATEGORY
    : type === 'expense' && EXPENSE_CATEGORIES.some(value => value === category)
}

export const createTransactionSchema = z.object({
  description,
  amount,
  type: z.enum(['income', 'expense']),
  category: z.string().min(1),
  date: date.optional(),
}).strict().refine(tx => validCategory(tx.type, tx.category), {
  path: ['category'], message: 'Velg en gyldig kategori for transaksjonstypen.',
})

export const patchTransactionSchema = z.object({
  description: description.optional(),
  amount: amount.optional(),
  category: z.string().min(1).optional(),
  date: date.optional(),
}).strict().refine(tx => Object.keys(tx).length > 0, { message: 'Ingen endringer oppgitt.' })

export const transactionSelect = {
  id: true, description: true, amount: true, type: true, category: true, occurredAt: true, createdAt: true,
} as const
