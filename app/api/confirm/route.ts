import Stripe from 'stripe';
import { redirect } from 'next/navigation';
import { type NextRequest } from 'next/server';
import { reconcilePaidCheckoutSession } from '@/lib/stripe-payment';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

export const GET = async (req: NextRequest) => {
  const { searchParams } = new URL(req.url);

  const sessionId = searchParams.get('session_id');

  if (!sessionId) {
    return Response.json(
      { error: 'Missing Stripe session ID' },
      { status: 400 }
    );
  }

  try {
    await reconcilePaidCheckoutSession(stripe, sessionId);
  } catch (error) {
    console.error('Stripe payment confirmation error:', error);

    return Response.json(
      { error: 'Payment confirmation failed' },
      { status: 500 }
    );
  }

  redirect('/orders');
};
