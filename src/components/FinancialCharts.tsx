import { formatNok } from '../lib/finance'

type Month = { key: string; label: string; income: number; expenses: number }
type Category = { name: string; amount: number }
const palette = ['#164b36', '#508464', '#88ae83', '#b9caab', '#d8b978', '#918d80', '#d6d0c3']

export function MonthlyTrend({ months }: { months: Month[] }) {
  const maxValue = Math.max(0, ...months.flatMap(m => [m.income, m.expenses]))
  const rawStep = Math.max(100, maxValue / 4)
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const step = Math.ceil(rawStep / magnitude) * magnitude
  const max = step * 4
  const x = (i: number) => 76 + (i * 460 / Math.max(1, months.length - 1))
  const y = (v: number) => 188 - v / max * 160
  const points = (key: 'income' | 'expenses') => months.map((m, i) => `${x(i)},${y(m[key])}`).join(' ')
  const moneyTick = (v: number) => new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0, notation: v > 10000000 ? 'compact' : 'standard' }).format(v / 100)
  return <>
    <svg className="pilot-trend" viewBox="0 0 550 220" role="img" aria-label="Inntekter og utgifter i kroner for de siste seks kalendermånedene">
      {[0, 1, 2, 3, 4].map(i => <g key={i}><line x1="76" y1={y(step * i)} x2="536" y2={y(step * i)} className="chart-gridline"/><text x="68" y={y(step * i) + 4} textAnchor="end" className="chart-axis-label">{moneyTick(step * i)}</text></g>)}
      <polygon points={`${x(0)},188 ${points('income')} ${x(months.length - 1)},188`} fill="#dcebdc" opacity=".65"/>
      <polyline points={points('income')} fill="none" stroke="#164b36" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
      <polyline points={points('expenses')} fill="none" stroke="#719e68" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
      {months.map((m, i) => <g key={m.key}>
        <circle cx={x(i)} cy={y(m.income)} r="4" fill="#fff" stroke="#164b36" strokeWidth="2.5"><title>{m.label}: {formatNok(m.income)} inntekter</title></circle>
        <circle cx={x(i)} cy={y(m.expenses)} r="4" fill="#fff" stroke="#719e68" strokeWidth="2.5"><title>{m.label}: {formatNok(m.expenses)} utgifter</title></circle>
        <text x={x(i)} y="210" textAnchor="middle" className="chart-axis-label">{m.label}</text>
      </g>)}
    </svg>
    <details className="chart-data"><summary>Vis månedstall</summary><table><thead><tr><th>Måned</th><th>Inntekter</th><th>Utgifter</th></tr></thead><tbody>{months.map(m => <tr key={m.key}><td>{m.label}</td><td>{formatNok(m.income)}</td><td>{formatNok(m.expenses)}</td></tr>)}</tbody></table></details>
  </>
}

export function CategoryDonut({ categories, total }: { categories: Category[]; total: number }) {
  const segments = categories.map((category, i) => {
    const start = total ? categories.slice(0, i).reduce((sum, item) => sum + item.amount, 0) / total * 100 : 0
    const end = total ? start + category.amount / total * 100 : 0
    return `${palette[i % palette.length]} ${start}% ${i === categories.length - 1 ? 100 : end}%`
  })
  return <div className="pilot-category-chart">
    <div className="pilot-donut" style={{ background: `conic-gradient(${segments.join(', ')})` }} aria-hidden="true"><div className="pilot-donut-center"><strong>{formatNok(total)}</strong><span>Utgifter</span></div></div>
    <ul className="pilot-category-legend">{categories.map((category, i) =>
      <li key={category.name}><span className="category-color" style={{ background: palette[i % palette.length] }}/><span>{category.name}</span><strong>{formatNok(category.amount)}</strong><span className="category-percent">{total ? Math.round(category.amount / total * 100) : 0} %</span></li>
    )}</ul>
  </div>
}
