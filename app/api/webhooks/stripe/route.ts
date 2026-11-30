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

const normalizeEventType = (eventType: string) =>
  eventType.startsWith('v1.') ? eventType.slice(3) : eventType;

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

  let eventType: string;
  let relatedObjectId: string | undefined;
  let snapshotCharge: Stripe.Charge | undefined;

  try {
    // Stripe requires the unparsed request body for signature verification.
    const payload = await request.text();
    const parsedPayload = JSON.parse(payload) as { object?: string };

    if (parsedPayload.object === 'v2.core.event') {
      // Thin notifications contain a related object reference instead of
      // snapshot data. Verify with Stripe's notification parser, then fetch
      // the resource through the normal reconciliation path below.
      const notification = await stripe.parseEventNotificationAsync(
        payload,
        signature,
        webhookSecret
      );
      eventType = normalizeEventType(notification.type);
      if ('related_object' in notification) {
        relatedObjectId = (
          notification.related_object as { id?: string } | null | undefined
        )?.id;
      }
    } else {
      const event = stripe.webhooks.constructEvent(
        payload,
        signature,
        webhookSecret
      );
      eventType = normalizeEventType(event.type);

      const relatedObject = event.data.object as
        | Stripe.Checkout.Session
        | Stripe.Charge;
      relatedObjectId = relatedObject.id;
      if (eventType === 'charge.refunded') {
        snapshotCharge = relatedObject as Stripe.Charge;
      }
    }
  } catch (error) {
    console.warn('Stripe webhook verification or parsing failed:', error);
    return Response.json(
      { error: 'Invalid Stripe webhook signature' },
      { status: 400 }
    );
  }

  if (!handledEvents.has(eventType)) {
    return Response.json({ received: true });
  }

  try {
    if (eventType === 'charge.refunded') {
      const charge =
        snapshotCharge ??
        (relatedObjectId ? await stripe.charges.retrieve(relatedObjectId) : null);

      if (!charge) {
        throw new Error('Stripe refund notification is missing its charge ID');
      }

      await markOrderRefunded(charge);
    } else {
      if (!relatedObjectId) {
        throw new Error('Stripe Checkout notification is missing its session ID');
      }

      if (
        eventType === 'checkout.session.async_payment_failed' ||
        eventType === 'checkout.session.expired'
      ) {
        await markCheckoutSessionFailed(stripe, relatedObjectId);
      } else {
        await reconcilePaidCheckoutSession(stripe, relatedObjectId);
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
