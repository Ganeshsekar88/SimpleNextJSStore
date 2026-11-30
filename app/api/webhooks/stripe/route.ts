import Stripe from 'stripe';
import { type NextRequest } from 'next/server';
import { reconcilePaidCheckoutSession } from '@/lib/stripe-payment';

export const runtime = 'nodejs';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

const handledCheckoutEvents = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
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

  if (!handledCheckoutEvents.has(event.type)) {
    return Response.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;

  try {
    await reconcilePaidCheckoutSession(stripe, session.id);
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
