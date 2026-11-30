import Stripe from 'stripe';
import { type NextRequest } from 'next/server';
import {
  markCheckoutSessionFailed,
  markOrderRefunded,
  reconcilePaidCheckoutSession,
} from '@/lib/stripe-payment';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

const handledEvents = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
  'charge.refunded',
]);

export const POST = async (request: NextRequest) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error('Stripe webhook secret is not configured');
    return Response.json(
      { error: 'Webhook is not configured' },
      { status: 500 }
    );
  }

  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return Response.json(
      { error: 'Missing Stripe signature' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    // Stripe requires the unparsed request body for signature verification.
    const payload = await request.text();
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    console.warn('Invalid Stripe webhook signature:', error);
    return Response.json(
      { error: 'Invalid Stripe webhook signature' },
      { status: 400 }
    );
  }

  if (!handledEvents.has(event.type)) {
    return Response.json({ received: true });
  }

  try {
    if (event.type === 'charge.refunded') {
      await markOrderRefunded(event.data.object as Stripe.Charge);
    } else {
      const session = event.data.object as Stripe.Checkout.Session;

      if (
        event.type === 'checkout.session.async_payment_failed' ||
        event.type === 'checkout.session.expired'
      ) {
        await markCheckoutSessionFailed(stripe, session.id);
      } else {
        await reconcilePaidCheckoutSession(stripe, session.id);
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    // A non-2xx response asks Stripe to retry delivery after transient failures.
    console.error('Stripe checkout webhook processing failed:', error);
    return Response.json(
      { error: 'Webhook processing failed' },
      { status: 500 }
    );
  }
};
