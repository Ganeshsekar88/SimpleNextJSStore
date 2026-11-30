'use client';

import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import FulfillmentUpdateForm from '@/components/admin/FulfillmentUpdateForm';
import OrderTrackingTimeline from '@/components/orders/OrderTrackingTimeline';
import { resolvePaymentStatus } from '@/utils/order-status';

type Props = {
  orderId: string;
  customerEmail: string;
  isPaid: boolean;
  paymentStatus: string | null;
  fulfillmentStatus: string;
  trackingNumber?: string | null;
  createdAt: Date;
  processingStartedAt?: Date | null;
  shippedAt?: Date | null;
  deliveredAt?: Date | null;
};

const fulfillmentLabels: Record<string, string> = {
  UNFULFILLED: 'Order received',
  PROCESSING: 'Preparing your order',
  SHIPPED: 'On the way',
  DELIVERED: 'Delivered',
};

const paymentLabels: Record<string, string> = {
  PENDING: 'Payment pending',
  PAID: 'Payment confirmed',
  FAILED: 'Payment failed',
  PARTIALLY_REFUNDED: 'Partially refunded',
  REFUNDED: 'Refunded',
};

export default function AdminOrderTrackingDialog(props: Props) {
  const { customerEmail, ...trackingProps } = props;
  const resolvedPaymentStatus = resolvePaymentStatus(props.paymentStatus, props.isPaid);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant='outline'
          size='sm'
          className='h-auto w-full justify-between gap-3 py-2 text-left'
        >
          <span className='min-w-0 truncate'>
            <span className='block text-[10px] font-normal text-muted-foreground'>
              {paymentLabels[resolvedPaymentStatus] ?? 'Payment pending'}
            </span>
            <span className='block truncate font-medium'>
              {fulfillmentLabels[props.fulfillmentStatus] ?? 'Order received'}
            </span>
          </span>
          <span className='inline-flex shrink-0 items-center gap-1 text-primary'>
            Manage <ArrowUpRight className='h-3.5 w-3.5' />
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className='max-h-[90vh] overflow-y-auto p-0 sm:max-w-xl'>
        <div className='space-y-5 p-6'>
          <DialogHeader>
            <DialogTitle>Order fulfillment</DialogTitle>
            <DialogDescription className='break-all'>
              {customerEmail} · Order #{props.orderId.slice(-8).toUpperCase()}
            </DialogDescription>
          </DialogHeader>

          <OrderTrackingTimeline {...trackingProps} compact />

          <div className='space-y-3 border-t pt-4'>
            <div>
              <h3 className='text-sm font-semibold'>Post a fulfillment update</h3>
              <p className='mt-1 text-xs text-muted-foreground'>
                Starting processing generates the store shipment reference automatically.
              </p>
            </div>
            <FulfillmentUpdateForm
              orderId={props.orderId}
              paymentStatus={resolvedPaymentStatus}
              fulfillmentStatus={props.fulfillmentStatus}
              trackingNumber={props.trackingNumber}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
