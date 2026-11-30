import { formatDate } from '@/utils/format';
import { resolvePaymentStatus } from '@/utils/order-status';

type Props = {
  isPaid: boolean;
  paymentStatus: string | null;
  fulfillmentStatus: string;
  trackingNumber?: string | null;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
  className?: string;
};

const paymentLabels: Record<string, string> = {
  PENDING: 'Pending',
  PAID: 'Paid',
  FAILED: 'Failed',
  PARTIALLY_REFUNDED: 'Partially refunded',
  REFUNDED: 'Refunded',
};

const fulfillmentLabels: Record<string, string> = {
  UNFULFILLED: 'Not started',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
};

const paymentStyles: Record<string, string> = {
  PENDING: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  PAID: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  FAILED: 'border-destructive/30 bg-destructive/10 text-destructive',
  PARTIALLY_REFUNDED: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  REFUNDED: 'border-muted bg-muted text-muted-foreground',
};

const fulfillmentStyles: Record<string, string> = {
  UNFULFILLED: 'border-muted bg-muted text-muted-foreground',
  PROCESSING: 'border-primary/30 bg-primary/10 text-primary',
  SHIPPED: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  DELIVERED: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${className}`}>
      {label}
    </span>
  );
}

export default function OrderLifecycle({
  isPaid,
  paymentStatus,
  fulfillmentStatus,
  trackingNumber,
  shippedAt,
  deliveredAt,
  className = '',
}: Props) {
  const resolvedPaymentStatus = resolvePaymentStatus(paymentStatus, isPaid);
  const paymentLabel = paymentLabels[resolvedPaymentStatus] ?? 'Pending';
  const fulfillmentLabel = fulfillmentLabels[fulfillmentStatus] ?? 'Not started';

  return (
    <div className={`space-y-3 ${className}`}>
      <div className='flex flex-wrap gap-2'>
        <div className='flex items-center gap-2'>
          <span className='text-xs text-muted-foreground'>Payment</span>
          <StatusPill
            label={paymentLabel}
            className={paymentStyles[resolvedPaymentStatus] ?? paymentStyles.PENDING}
          />
        </div>
        <div className='flex items-center gap-2'>
          <span className='text-xs text-muted-foreground'>Fulfillment</span>
          <StatusPill
            label={fulfillmentLabel}
            className={fulfillmentStyles[fulfillmentStatus] ?? fulfillmentStyles.UNFULFILLED}
          />
        </div>
      </div>

      {(trackingNumber || shippedAt || deliveredAt) && (
        <dl className='grid gap-1 text-xs text-muted-foreground sm:grid-cols-2'>
          {trackingNumber && (
            <div className='min-w-0'>
              <dt className='inline'>Shipment ref: </dt>
              <dd className='inline break-all font-medium text-foreground'>{trackingNumber}</dd>
            </div>
          )}
          {shippedAt && (
            <div>
              <dt className='inline'>Shipped: </dt>
              <dd className='inline'>{formatDate(shippedAt)}</dd>
            </div>
          )}
          {deliveredAt && (
            <div>
              <dt className='inline'>Delivered: </dt>
              <dd className='inline'>{formatDate(deliveredAt)}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}
