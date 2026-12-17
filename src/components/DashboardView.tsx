import Link from 'next/link'
import React from 'react'
import type { FinancialTransaction } from '../lib/financial-summary'
import { formatNok } from '../lib/finance'
import { MonthlyTrend, CategoryDonut } from './FinancialCharts'
import { PilotIcon } from './AppShell'

type MonthlyTotals = { income: number; expenses: number }
type ExpenseCategory = { name: string; amount: number }

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat('nb-NO', { month: 'short' }).format(date)
}

export default function DashboardView({ transactions, now, recentTransactions, preview = false }: {
  transactions: FinancialTransaction[]
  now: Date
  recentTransactions: React.ReactNode
  preview?: boolean
}) {
  const currentMonthKey = monthKey(now)
  const currentMonth = transactions.filter((item) => monthKey(item.occurredAt) === currentMonthKey)
  const totalIncome = transactions.reduce((sum, item) => sum + (item.type === 'income' ? item.amount : 0), 0)
  const totalExpenses = transactions.reduce((sum, item) => sum + (item.type === 'expense' ? item.amount : 0), 0)
  const monthIncome = currentMonth.reduce((sum, item) => sum + (item.type === 'income' ? item.amount : 0), 0)
  const monthExpenses = currentMonth.reduce((sum, item) => sum + (item.type === 'expense' ? item.amount : 0), 0)
  const monthlyTotals = new Map<string, MonthlyTotals>()
  const categoryTotals = new Map<string, number>()

  for (const item of transactions) {
    const key = monthKey(item.occurredAt)
    const totals = monthlyTotals.get(key) ?? { income: 0, expenses: 0 }
    if (item.type === 'income') totals.income += item.amount
    if (item.type === 'expense') totals.expenses += item.amount
    monthlyTotals.set(key, totals)
  }

  for (const item of currentMonth) {
    if (item.type === 'expense') {
      categoryTotals.set(item.category, (categoryTotals.get(item.category) ?? 0) + item.amount)
    }
  }

  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
    return { key: monthKey(date), label: monthLabel(date), ...monthlyTotals.get(monthKey(date)) ?? { income: 0, expenses: 0 } }
  })
  const categories: ExpenseCategory[] = Array.from(categoryTotals, ([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
  const largestCategory = categories[0]
  const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const previousExpenses = monthlyTotals.get(monthKey(previousMonth))?.expenses ?? 0
  const suggestions: string[] = []

  if (monthExpenses > 0 && largestCategory && largestCategory.amount / monthExpenses >= 0.4) {
    suggestions.push(
      `${largestCategory.name} utgjør ${Math.round((largestCategory.amount / monthExpenses) * 100)} % av utgiftene denne måneden (${formatNok(largestCategory.amount)}). Se om noen av kostnadene kan planlegges eller reduseres.`,
    )
  }
  if (previousExpenses > 0 && monthExpenses > previousExpenses * 1.2 && monthExpenses - previousExpenses >= 50000) {
    suggestions.push(
      `Utgiftene er høyere enn forrige måned med ${formatNok(monthExpenses - previousExpenses)}. Gå gjennom de største postene for å se hva som har endret seg.`,
    )
  }

  return (
    <div className="dashboard">
      <div className="page-heading">
        <div>
          <h1>Din økonomiske oversikt</h1>
          <p className="muted">{preview ? "Kun oppdiktede eksempeltransaksjoner." : "Få oversikt over inntekter, utgifter og det du har til overs."}</p>
        </div>
        {!preview && <Link className="button" href="/transactions">Legg til transaksjon</Link>}
      </div>

      <section className="summary-grid pilot-summary-grid" aria-label="Økonomisk oversikt">
        <article className="summary-card pilot-income">
          <span className="stat-icon"><PilotIcon icon="up"/></span>
          <div><span className="summary-label">Inntekter denne måneden</span>
          <strong className="summary-value">{formatNok(monthIncome)}</strong>
          <span className="summary-note">Registrerte inntekter</span></div>
        </article>
        <article className="summary-card pilot-expense">
          <span className="stat-icon"><PilotIcon icon="down"/></span>
          <div><span className="summary-label">Utgifter denne måneden</span>
          <strong className="summary-value">{formatNok(monthExpenses)}</strong>
          <span className="summary-note">Registrerte utgifter</span></div>
        </article>
        <article className="summary-card pilot-net">
          <span className="stat-icon"><PilotIcon icon="wallet"/></span>
          <div><span className="summary-label">Til overs denne måneden</span>
          <strong className="summary-value">{formatNok(monthIncome - monthExpenses)}</strong>
          <span className="summary-note">Inntekter minus utgifter · ikke banksaldo</span></div>
        </article>
      </section>
      <p className="pilot-total-note">Netto alle registrerte perioder: <strong>{formatNok(totalIncome - totalExpenses)}</strong></p>

      <section className="content-grid pilot-dashboard-grid">
        <article className="card panel">
          <div className="panel-heading">
            <div>
              <h2>Månedlig oversikt</h2>
              <p className="muted">Inntekter og utgifter de siste seks månedene</p>
            </div>
            <div className="chart-legend" aria-label="Tegnforklaring">
              <span><i className="legend-dot income-dot" />Inntekter</span>
              <span><i className="legend-dot expense-dot" />Utgifter</span>
            </div>
          </div>
          {transactions.length === 0 ? (
            <p className="empty-state">Registrer en transaksjon for å se månedsoversikten.</p>
          ) : (
            <MonthlyTrend months={months} />
          )}
        </article>

        <article className="card panel">
          <div className="panel-heading">
            <div>
              <h2>Utgifter per kategori</h2>
              <p className="muted">Fordeling denne måneden</p>
            </div>
          </div>
          {categories.length === 0 ? (
            <p className="empty-state">Ingen utgifter registrert denne måneden.</p>
          ) : (
            <CategoryDonut categories={categories} total={monthExpenses} />
          )}
        </article>
      </section>

      <section className="content-grid lower-grid">
        <article className="card panel pilot-insight">
          <div className="panel-heading">
            <div>
              <h2>Din økonomiske innsikt</h2>
              <p className="muted">Regelbaserte observasjoner fra registrerte utgifter</p>
            </div>
          </div>
          {suggestions.length ? (
            <ul className="suggestion-list">
              {suggestions.map((suggestion) => <li key={suggestion}>{suggestion}</li>)}
            </ul>
          ) : (
            <p className="empty-state">Vi har ikke nok registrerte utgifter til å foreslå noe ennå.</p>
          )}
          <p className="disclaimer">Dette er enkle observasjoner, ikke personlig økonomisk rådgivning.</p>
        </article>

        <article className="card panel recent-panel">
          <div className="panel-heading">
            <div>
              <h2>Siste transaksjoner</h2>
              <p className="muted">De nyeste registreringene</p>
            </div>
            {!preview && <Link className="text-link" href="/transactions">Se alle</Link>}
          </div>
          {recentTransactions}
        </article>
      </section>
    </div>
  )
}
