import { Check, Package, PackageCheck, Truck, House } from 'lucide-react';
import { formatDate } from '@/utils/format';
import { resolvePaymentStatus } from '@/utils/order-status';

type Props = {
  orderId: string;
  isPaid: boolean;
  paymentStatus: string | null;
  fulfillmentStatus: string;
  trackingNumber?: string | null;
  createdAt: Date;
  processingStartedAt?: Date | null;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
  compact?: boolean;
};

const paymentLabels: Record<string, string> = {
  PENDING: 'Payment pending',
  PAID: 'Payment confirmed',
  FAILED: 'Payment failed',
  PARTIALLY_REFUNDED: 'Partially refunded',
  REFUNDED: 'Refunded',
};

const steps = [
  { label: 'Order placed', Icon: Package },
  { label: 'Processing', Icon: PackageCheck },
  { label: 'Shipped', Icon: Truck },
  { label: 'Delivered', Icon: House },
];

const fulfillmentLabels: Record<string, string> = {
  UNFULFILLED: 'Order received',
  PROCESSING: 'Preparing your order',
  SHIPPED: 'On the way',
  DELIVERED: 'Delivered',
};

export default function OrderTrackingTimeline({
  orderId,
  isPaid,
  paymentStatus,
  fulfillmentStatus,
  trackingNumber,
  createdAt,
  processingStartedAt,
  shippedAt,
  deliveredAt,
  compact = false,
}: Props) {
  const resolvedPaymentStatus = resolvePaymentStatus(paymentStatus, isPaid);
  const currentStep = Math.max(
    0,
    ['UNFULFILLED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].indexOf(fulfillmentStatus)
  );
  const milestoneDates = [createdAt, processingStartedAt, shippedAt, deliveredAt];

  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <p className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>Current status</p>
          <h3 className='mt-1 text-lg font-semibold'>{fulfillmentLabels[fulfillmentStatus] ?? 'Order received'}</h3>
        </div>
        <span
          className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${
            resolvedPaymentStatus === 'PAID'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : resolvedPaymentStatus === 'FAILED' || resolvedPaymentStatus === 'REFUNDED'
                ? 'border-destructive/30 bg-destructive/10 text-destructive'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          {paymentLabels[resolvedPaymentStatus] ?? 'Payment pending'}
        </span>
      </div>

      <ol aria-label='Order tracking progress' className='space-y-0'>
        {steps.map(({ label, Icon }, index) => {
          const complete = index <= currentStep;
          const date = milestoneDates[index];
          const stepDescription = date
            ? formatDate(date)
            : index === 0
              ? 'Order received'
              : index === 1
                ? 'Awaiting fulfillment'
                : `Waiting for ${label.toLowerCase()}`;

          return (
            <li key={label} className='flex min-h-[68px] gap-3 last:min-h-0'>
              <div className='flex w-8 shrink-0 flex-col items-center'>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                    complete
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground'
                  }`}
                >
                  {complete && index < currentStep ? <Check className='h-4 w-4' /> : <Icon className='h-4 w-4' />}
                </span>
                {index < steps.length - 1 && (
                  <span className={`my-1 w-px flex-1 ${index < currentStep ? 'bg-primary' : 'bg-border'}`} />
                )}
              </div>
              <div className='min-w-0 pb-4'>
                <p className={`text-sm font-medium ${complete ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {label}
                  {index === currentStep && fulfillmentStatus !== 'DELIVERED' && (
                    <span className='ml-2 text-xs font-normal text-primary'>Current</span>
                  )}
                </p>
                <p className='mt-0.5 text-xs text-muted-foreground'>{stepDescription}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {trackingNumber && (
        <div className='rounded-xl border bg-muted/30 p-4'>
          <p className='text-xs font-medium uppercase tracking-wider text-muted-foreground'>Shipment reference</p>
          <p className='mt-1 break-all font-mono text-sm font-semibold'>{trackingNumber}</p>
          <p className='mt-2 text-xs text-muted-foreground'>Internal shipment reference; carrier scans are not connected.</p>
        </div>
      )}

      {!compact && (
        <p className='border-t pt-4 text-xs text-muted-foreground'>
          Order #{orderId.slice(-8).toUpperCase()} · Status updates are posted by the store team.
        </p>
      )}
    </div>
  );
}
