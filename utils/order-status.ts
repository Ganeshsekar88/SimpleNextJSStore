export const paymentStatuses = [
  'PENDING',
  'PAID',
  'FAILED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;

export type PaymentStatus = (typeof paymentStatuses)[number];

export const fulfillmentStatuses = [
  'UNFULFILLED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
] as const;

export type FulfillmentStatus = (typeof fulfillmentStatuses)[number];

export function resolvePaymentStatus(
  paymentStatus: string | null | undefined,
  isPaid: boolean
): PaymentStatus {
  // Orders created before paymentStatus was added still have an isPaid value.
  if (!paymentStatus || (paymentStatus === 'PENDING' && isPaid)) {
    return isPaid ? 'PAID' : 'PENDING';
  }

  return paymentStatuses.includes(paymentStatus as PaymentStatus)
    ? (paymentStatus as PaymentStatus)
    : 'PENDING';
}
