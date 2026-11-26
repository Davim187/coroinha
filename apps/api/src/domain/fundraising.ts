import Decimal from 'decimal.js'
import { money } from './common.js'

export function summarizeFundraising(
  transactions: { type: 'INCOME' | 'EXPENSE'; amount: Decimal.Value }[],
  goalAmount: Decimal.Value | null,
  participantCount: number,
) {
  const income = transactions
    .filter((item) => item.type === 'INCOME')
    .reduce((sum, item) => sum.plus(item.amount), new Decimal(0))
  const expense = transactions
    .filter((item) => item.type === 'EXPENSE')
    .reduce((sum, item) => sum.plus(item.amount), new Decimal(0))
  const balance = income.minus(expense)
  const goal = goalAmount === null ? null : new Decimal(goalAmount)
  return {
    income: money(income),
    expense: money(expense),
    balance: money(balance),
    goalAmount: goal ? money(goal) : null,
    goalPercent:
      goal && goal.greaterThan(0) ? Math.round(balance.div(goal).times(1000).toNumber()) / 10 : null,
    participantCount,
  }
}
