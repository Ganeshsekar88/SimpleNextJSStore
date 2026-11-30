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
import OrderTrackingTimeline from '@/components/orders/OrderTrackingTimeline';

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
};

const currentLabels: Record<string, string> = {
  UNFULFILLED: 'Order received',
  PROCESSING: 'Preparing your order',
  SHIPPED: 'On the way',
  DELIVERED: 'Delivered',
};

export default function OrderTrackingDialog(props: Props) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant='outline' size='sm' className='h-auto w-full justify-between gap-3 py-2 text-left'>
          <span className='min-w-0 truncate font-medium'>
            {currentLabels[props.fulfillmentStatus] ?? 'Order received'}
          </span>
          <span className='inline-flex shrink-0 items-center gap-1 text-primary'>
            Track order <ArrowUpRight className='h-3.5 w-3.5' />
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className='max-h-[90vh] overflow-y-auto p-0 sm:max-w-xl'>
        <div className='space-y-5 p-6'>
          <DialogHeader>
            <DialogTitle>Track your order</DialogTitle>
            <DialogDescription>
              {currentLabels[props.fulfillmentStatus] ?? 'Order received'} · Order #{props.orderId.slice(-8).toUpperCase()}
            </DialogDescription>
          </DialogHeader>
          <OrderTrackingTimeline {...props} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
