import { describe, expect, it, vi } from 'vitest'
import { categoryForType, formatNok } from '../src/lib/finance'
import { getFinancialTransactions, monthTransactions, summarizeMonths, sumType, type FinancialTransaction } from '../src/lib/financial-summary'

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), requirePageUser: vi.fn() }))
vi.mock('../src/lib/prisma', () => ({ getPrisma: () => ({ mockTransaction: { findMany: mocks.findMany } }) }))
vi.mock('../src/lib/page-auth', () => ({ requirePageUser: mocks.requirePageUser }))

describe('financial data loader used by dashboard, budget, analysis and coach', () => {
  it('queries only the current verified account', async () => {
    mocks.requirePageUser.mockResolvedValueOnce({ id: 'user-a' })
    mocks.findMany.mockResolvedValueOnce([])
    await getFinancialTransactions()
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'user-a' } }))
  })
  it('does not query financial data if the page authorization fails', async () => {
    mocks.findMany.mockClear()
    mocks.requirePageUser.mockRejectedValueOnce(new Error('login required'))
    await expect(getFinancialTransactions()).rejects.toThrow('login required')
    expect(mocks.findMany).not.toHaveBeenCalled()
  })
})

describe('transaction categories', () => {
  it('only offers the income category for income', () => {
    expect(categoryForType('income')).toEqual(['Inntekt'])
  })

  it('offers expense categories without income', () => {
    expect(categoryForType('expense')).toEqual([
      'Mat', 'Bolig', 'Transport', 'Abonnement', 'Fritid', 'Helse', 'Annet',
    ])
    expect(categoryForType('expense')).not.toContain('Inntekt')
  })
})

describe('currency formatting', () => {
  it('converts integer øre to Norwegian kroner without losing cents', () => {
    expect(formatNok(12345)).toBe('123,45 kr')
    expect(formatNok(1)).toBe('0,01 kr')
    expect(formatNok(0)).toBe('0 kr')
  })
})

const now = new Date(2026, 0, 15)
function transaction(id: string, type: 'income' | 'expense', amount: number, occurredAt: Date): FinancialTransaction {
  return { id, description: id, type, amount, category: categoryForType(type)[0], occurredAt }
}

const transactions = [
  transaction('salary', 'income', 2500000, new Date(2026, 0, 1)),
  transaction('food', 'expense', 12345, new Date(2026, 0, 5)),
  transaction('transport', 'expense', 5678, new Date(2026, 0, 6)),
  transaction('last-month', 'expense', 90000, new Date(2025, 11, 31)),
  transaction('outside-window', 'income', 50000, new Date(2025, 6, 31)),
  transaction('future', 'income', 999, new Date(2026, 1, 1)),
]

describe('financial summaries', () => {
  it('filters transactions to the exact current calendar month', () => {
    expect(monthTransactions(transactions, now).map((item) => item.id)).toEqual(['salary', 'food', 'transport'])
  })

  it('sums income and expense independently in integer øre', () => {
    const current = monthTransactions(transactions, now)
    expect(sumType(current, 'income')).toBe(2500000)
    expect(sumType(current, 'expense')).toBe(18023)
    expect(sumType([], 'expense')).toBe(0)
  })

  it('returns six months in order, including zero months and a year boundary', () => {
    const result = summarizeMonths(transactions, now)
    expect(result.map(({ key }) => key)).toEqual([
      '2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01',
    ])
    expect(result.slice(0, 4).every(({ income, expenses }) => income === 0 && expenses === 0)).toBe(true)
    expect(result[4]).toMatchObject({ income: 0, expenses: 90000 })
    expect(result[5]).toMatchObject({ income: 2500000, expenses: 18023 })
  })

  it('returns six zero-valued months for an empty account', () => {
    const result = summarizeMonths([], now)
    expect(result).toHaveLength(6)
    expect(result.every(({ income, expenses }) => income === 0 && expenses === 0)).toBe(true)
  })
})
