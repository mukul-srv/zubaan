import {
  BrickWall,
  Briefcase,
  CalendarDays,
  Car,
  ChefHat,
  Clock,
  Gift,
  Hammer,
  HardHat,
  HeartHandshake,
  IndianRupee,
  Paintbrush,
  Scissors,
  Shield,
  Sparkles,
  Sprout,
  UserRound,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { createElement } from 'react'
import { tradeKey } from '../services/parser/trade'
import type { DraftField } from '../types/pact'

const TRADE_ICONS: Record<string, LucideIcon> = {
  painting: Paintbrush,
  cooking: ChefHat,
  carpentry: Hammer,
  plumbing: Wrench,
  electrical: Zap,
  cleaning: Sparkles,
  masonry: BrickWall,
  driving: Car,
  gardening: Sprout,
  tailoring: Scissors,
  care: HeartHandshake,
  security: Shield,
  labour: HardHat,
}

/** Picture for the kind of work, so people who do not read can still tell agreements apart. */
export function TradeIcon({ trade, className = 'size-7' }: { trade: string | null; className?: string }) {
  const key = tradeKey(trade)
  return createElement((key && TRADE_ICONS[key]) || Briefcase, { className: `shrink-0 ${className}`, 'aria-hidden': true })
}

const FIELD_ICONS: Partial<Record<DraftField, LucideIcon>> = {
  rate_amount: IndianRupee,
  rate_unit: IndianRupee,
  duration: Clock,
  settlement_day: CalendarDays,
  perks: Gift,
  worker_name: UserRound,
  employer_name: UserRound,
}

/** Picture for a term (pay, how long, payment day…); the trade row uses TradeIcon. */
export function TermIcon({ field, trade = null, className = 'size-6' }: { field: DraftField; trade?: string | null; className?: string }) {
  if (field === 'trade') return <TradeIcon trade={trade} className={className} />
  return createElement(FIELD_ICONS[field] ?? Briefcase, { className: `shrink-0 ${className}`, 'aria-hidden': true })
}
