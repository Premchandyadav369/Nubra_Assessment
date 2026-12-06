import type { OrderEvent, OrderRecord, OrderStatus } from '@/types/trading';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ['VALIDATED', 'REJECTED'],
  VALIDATED: ['SUBMITTED', 'REJECTED'],
  SUBMITTED: ['OPEN', 'PARTIALLY_FILLED', 'EXECUTED', 'REJECTED', 'CANCELLED'],
  OPEN: ['PARTIALLY_FILLED', 'EXECUTED', 'CANCELLED', 'EXPIRED', 'REJECTED'],
  PARTIALLY_FILLED: ['PARTIALLY_FILLED', 'EXECUTED', 'CANCELLED', 'EXPIRED'],
  EXECUTED: [],
  REJECTED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export const TERMINAL_ORDER_STATES = new Set<OrderStatus>([
  'EXECUTED',
  'REJECTED',
  'CANCELLED',
  'EXPIRED',
]);

export const CANCELLABLE_ORDER_STATES = new Set<OrderStatus>([
  'SUBMITTED',
  'OPEN',
  'PARTIALLY_FILLED',
]);

export class IllegalStateTransitionError extends Error {
  readonly from: OrderStatus;
  readonly to: OrderStatus;

  constructor(from: OrderStatus, to: OrderStatus) {
    super(`Illegal order state transition from ${from} to ${to}`);
    this.name = 'IllegalStateTransitionError';
    this.from = from;
    this.to = to;
  }
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isCancellableOrder(status: OrderStatus): boolean {
  return CANCELLABLE_ORDER_STATES.has(status);
}

export function isTerminalOrder(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATES.has(status);
}

export function createOrderEvent(
  orderId: string,
  fromStatus: OrderStatus | null,
  toStatus: OrderStatus,
  reason: string,
  metadata?: Record<string, string | number>,
): OrderEvent {
  return {
    id: `evt_${crypto.randomUUID().slice(0, 8)}`,
    orderId,
    fromStatus,
    toStatus,
    reason,
    timestamp: new Date().toISOString(),
    metadata,
  };
}

export function transitionOrderRecord(
  order: OrderRecord,
  toStatus: OrderStatus,
  reason: string,
  metadata?: Record<string, string | number>,
): OrderRecord {
  if (!canTransitionOrder(order.status, toStatus)) {
    throw new IllegalStateTransitionError(order.status, toStatus);
  }
  const event = createOrderEvent(order.id, order.status, toStatus, reason, metadata);
  return {
    ...order,
    status: toStatus,
    updatedAt: event.timestamp,
    events: [...order.events, event],
  };
}
