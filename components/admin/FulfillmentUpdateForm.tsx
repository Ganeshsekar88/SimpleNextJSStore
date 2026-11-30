'use client';

import FormContainer from '@/components/form/FormContainer';
import { SubmitButton } from '@/components/form/Buttons';
import { updateOrderFulfillmentAction } from '@/utils/actions';

type Props = {
  orderId: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  trackingNumber?: string | null;
};

export default function FulfillmentUpdateForm({
  orderId,
  paymentStatus,
  fulfillmentStatus,
  trackingNumber,
}: Props) {
  if (!['PAID', 'PARTIALLY_REFUNDED'].includes(paymentStatus)) {
    return <p className='text-xs text-muted-foreground'>Available after payment</p>;
  }

  if (fulfillmentStatus === 'DELIVERED') {
    return <p className='text-xs font-medium text-emerald-700 dark:text-emerald-300'>Fulfillment complete</p>;
  }

  const needsProcessingStart =
    fulfillmentStatus === 'UNFULFILLED' ||
    (fulfillmentStatus === 'PROCESSING' && !trackingNumber);
  const nextStatus = needsProcessingStart
    ? 'PROCESSING'
    : fulfillmentStatus === 'PROCESSING'
      ? 'SHIPPED'
      : 'DELIVERED';
  const buttonText =
    nextStatus === 'PROCESSING'
      ? 'Start processing'
      : nextStatus === 'SHIPPED'
        ? 'Mark shipped'
        : 'Mark delivered';

  return (
    <FormContainer action={updateOrderFulfillmentAction}>
      <input type='hidden' name='orderId' value={orderId} />
      <input type='hidden' name='fulfillmentStatus' value={nextStatus} />
      <SubmitButton text={buttonText} size='sm' />
    </FormContainer>
  );
}
