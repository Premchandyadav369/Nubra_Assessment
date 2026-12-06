import type { OrderSide, OrderStatus, ProductType } from '@/types/trading';

const STATUS_STYLES: Record<OrderStatus, string> = {
  DRAFT: 'bg-zinc-500/10 text-muted border-subtle',
  VALIDATED: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
  SUBMITTED: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
  OPEN: 'bg-amber-500/10 text-amber-500 border-amber-500/25',
  PARTIALLY_FILLED: 'bg-orange-500/10 text-orange-400 border-orange-500/25',
  EXECUTED: 'bg-emerald-500/10 text-pos border-emerald-500/25',
  REJECTED: 'bg-rose-500/10 text-neg border-rose-500/25',
  CANCELLED: 'bg-zinc-500/10 text-muted border-subtle',
  EXPIRED: 'bg-zinc-500/10 text-muted border-subtle',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${STATUS_STYLES[status]}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}

export function SideBadge({ side }: { side: OrderSide }) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
        side === 'BUY'
          ? 'bg-emerald-500/15 text-pos'
          : 'bg-rose-500/15 text-neg'
      }`}
    >
      {side}
    </span>
  );
}

export function ProductBadge({ product }: { product: ProductType }) {
  return (
    <span className="inline-flex items-center rounded border border-subtle px-1.5 py-0.5 text-[11px] font-medium text-muted">
      {product === 'DELIVERY' ? 'Delivery' : 'Intraday'}
    </span>
  );
}

export function SimulatedBadge({ label = 'Simulated data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-subtle bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] font-medium text-amber-500">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
      {label}
    </span>
  );
}
