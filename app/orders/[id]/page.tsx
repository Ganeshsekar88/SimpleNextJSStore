import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import OrderTrackingTimeline from '@/components/orders/OrderTrackingTimeline';
import { fetchUserOrderDetails } from '@/utils/actions';
import { formatCurrency, formatDate } from '@/utils/format';

export default async function OrderDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await fetchUserOrderDetails(id);

  if (!order) {
    notFound();
  }

  const subtotal = order.orderTotal - order.tax - order.shipping;

  return (
    <section className='mx-auto min-w-0 max-w-4xl space-y-6'>
      <Button asChild variant='outline' size='sm'>
        <Link href='/orders'>Back to orders</Link>
      </Button>

      <header className='space-y-2 rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-sm sm:p-8'>
        <p className='text-sm font-semibold uppercase tracking-[0.18em] text-primary'>Order details</p>
        <h1 className='break-all text-2xl font-semibold tracking-tight sm:text-3xl'>
          Order #{order.id.slice(-8).toUpperCase()}
        </h1>
        <p className='text-sm text-muted-foreground'>Placed {formatDate(order.createdAt)}</p>
      </header>

      <Card className='space-y-4 p-5 sm:p-6'>
        <div>
          <h2 className='font-semibold'>Track your order</h2>
          <p className='mt-1 text-sm text-muted-foreground'>Follow each fulfillment stage and its latest update.</p>
        </div>
        <OrderTrackingTimeline
          orderId={order.id}
          isPaid={order.isPaid}
          paymentStatus={order.paymentStatus}
          fulfillmentStatus={order.fulfillmentStatus}
          trackingNumber={order.trackingNumber}
          createdAt={order.createdAt}
          processingStartedAt={order.processingStartedAt}
          shippedAt={order.shippedAt}
          deliveredAt={order.deliveredAt}
        />
        {order.paymentMethod && (
          <p className='border-t pt-3 text-sm text-muted-foreground'>
            Payment method: <span className='font-medium capitalize text-foreground'>{order.paymentMethod}</span>
          </p>
        )}
      </Card>

      <Card className='overflow-hidden'>
        <div className='border-b bg-muted/30 px-5 py-4 sm:px-6'>
          <h2 className='font-semibold'>Items</h2>
          <p className='text-sm text-muted-foreground'>
            {order.orderItems.reduce((quantity, item) => quantity + item.quantity, 0)} items
          </p>
        </div>
        <ul className='divide-y px-5 sm:px-6'>
          {order.orderItems.map((item) => (
            <li key={item.id} className='flex items-start justify-between gap-4 py-4'>
              <div className='min-w-0'>
                <p className='font-medium'>{item.productName}</p>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {item.quantity} × {formatCurrency(item.unitPrice)}
                </p>
              </div>
              <p className='shrink-0 font-medium tabular-nums'>
                {formatCurrency(item.quantity * item.unitPrice)}
              </p>
            </li>
          ))}
        </ul>
        <dl className='space-y-2 border-t bg-muted/20 px-5 py-4 text-sm sm:px-6'>
          <div className='flex justify-between gap-4'>
            <dt className='text-muted-foreground'>Subtotal</dt>
            <dd className='tabular-nums'>{formatCurrency(subtotal)}</dd>
          </div>
          <div className='flex justify-between gap-4'>
            <dt className='text-muted-foreground'>Tax</dt>
            <dd className='tabular-nums'>{formatCurrency(order.tax)}</dd>
          </div>
          <div className='flex justify-between gap-4'>
            <dt className='text-muted-foreground'>Shipping</dt>
            <dd className='tabular-nums'>{formatCurrency(order.shipping)}</dd>
          </div>
          <div className='flex justify-between gap-4 border-t pt-3 text-base font-semibold'>
            <dt>Total</dt>
            <dd className='tabular-nums'>{formatCurrency(order.orderTotal)}</dd>
          </div>
        </dl>
      </Card>
    </section>
  );
}
