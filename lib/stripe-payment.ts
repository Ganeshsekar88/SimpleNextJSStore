import Stripe from 'stripe';
import db from '@/utils/db';

const developmentReconciliationDelayMs = 10_000;

/**
 * Retrieve the current Checkout Session state from Stripe and reconcile a paid
 * session with the local order. Both the browser return route and the webhook
 * use this function so Stripe remains the source of truth in either path.
 */
export async function reconcilePaidCheckoutSession(
  stripe: Stripe,
  sessionId: string
): Promise<boolean> {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ['payment_intent.payment_method'],
  });

  if (
    session.payment_status === 'paid' &&
    process.env.NODE_ENV === 'development'
  ) {
    console.info(
      `Delaying payment reconciliation by ${developmentReconciliationDelayMs}ms for checkout inspection`
    );
    await new Promise((resolve) =>
      setTimeout(resolve, developmentReconciliationDelayMs)
    );
  }

  if (session.payment_status !== 'paid') {
    return false;
  }

  const orderId = session.metadata?.orderId;
  const cartId = session.metadata?.cartId;

  if (!orderId || !cartId) {
    throw new Error('Stripe Checkout Session is missing order or cart metadata');
  }

  const paymentIntent = session.payment_intent;
  const paymentId =
    typeof paymentIntent === 'string' ? paymentIntent : paymentIntent?.id;
  const paymentMethod =
    typeof paymentIntent === 'object' &&
    paymentIntent !== null &&
    typeof paymentIntent.payment_method === 'object' &&
    paymentIntent.payment_method !== null
      ? paymentIntent.payment_method.type
      : null;

  if (!paymentId) {
    throw new Error('Stripe PaymentIntent ID not found');
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      isPaid: true,
      paymentStatus: true,
    },
  });

  if (!order) {
    throw new Error(`Order ${orderId} was not found`);
  }

  // Conditional update keeps repeated webhook deliveries and a concurrent
  // browser return from overwriting the payment details of an already paid order.
  if (
    !order.isPaid ||
    order.paymentStatus === 'PENDING' ||
    order.paymentStatus === 'FAILED'
  ) {
    await db.order.updateMany({
      where: {
        id: orderId,
        OR: [{ isPaid: false }, { paymentStatus: 'PENDING' }, { paymentStatus: 'FAILED' }],
      },
      data: {
        isPaid: true,
        paymentStatus: 'PAID',
        paymentId,
        paymentMethod,
      },
    });
  }

  // Safe to retry if Stripe redelivers the event after a partial failure.
  await db.cart.deleteMany({ where: { id: cartId } });

  return true;
}

export async function markCheckoutSessionFailed(
  stripe: Stripe,
  sessionId: string
): Promise<boolean> {
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  // A late failure or expiry event must never replace a confirmed payment.
  if (session.payment_status === 'paid') {
    return false;
  }

  const orderId = session.metadata?.orderId;

  if (!orderId) {
    throw new Error('Stripe Checkout Session is missing order metadata');
  }

  await db.order.updateMany({
    where: { id: orderId, isPaid: false },
    data: { paymentStatus: 'FAILED' },
  });

  return true;
}

export async function markOrderRefunded(charge: Stripe.Charge): Promise<boolean> {
  const paymentIntent = charge.payment_intent;
  const paymentId =
    typeof paymentIntent === 'string' ? paymentIntent : paymentIntent?.id;

  if (!paymentId) {
    return false;
  }

  const paymentStatus =
    charge.amount_refunded >= charge.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

  await db.order.updateMany({
    where: { paymentId },
    data: { paymentStatus, isPaid: true },
  });

  return true;
}
