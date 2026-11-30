/** @jest-environment node */

jest.mock('stripe', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({
    webhooks: { constructEvent: jest.fn() },
    parseEventNotificationAsync: jest.fn(),
    charges: { retrieve: jest.fn() },
  })),
}));

jest.mock('@/lib/stripe-payment', () => ({
  markCheckoutSessionFailed: jest.fn(),
  markOrderRefunded: jest.fn(),
  reconcilePaidCheckoutSession: jest.fn(),
}));

import { POST } from '@/app/api/webhooks/stripe/route';
import Stripe from 'stripe';
import {
  markCheckoutSessionFailed,
  markOrderRefunded,
  reconcilePaidCheckoutSession,
} from '@/lib/stripe-payment';

const stripeClient = (Stripe as unknown as jest.Mock).mock.results[0].value;
const mockConstructEvent = stripeClient.webhooks.constructEvent as jest.Mock;
const mockParseEventNotification = stripeClient.parseEventNotificationAsync as jest.Mock;
const mockReconcile = reconcilePaidCheckoutSession as jest.Mock;
const mockMarkFailed = markCheckoutSessionFailed as jest.Mock;
const mockMarkRefunded = markOrderRefunded as jest.Mock;
const mockRetrieveCharge = stripeClient.charges.retrieve as jest.Mock;

describe('Stripe webhook route', () => {
  const originalSecret = process.env.STRIPE_WEBHOOK_SECRET;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  });

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.STRIPE_WEBHOOK_SECRET;
    } else {
      process.env.STRIPE_WEBHOOK_SECRET = originalSecret;
    }
  });

  it('verifies thin Checkout notifications and reconciles the referenced session', async () => {
    const payload = JSON.stringify({ id: 'evt_thin', object: 'v2.core.event' });
    mockParseEventNotification.mockResolvedValue({
      type: 'v1.checkout.session.completed',
      related_object: { id: 'cs_test_123', type: 'checkout.session' },
    });

    const response = await POST(
      new Request('https://store.test/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 'signature' },
        body: payload,
      }) as any
    );

    expect(response.status).toBe(200);
    expect(mockParseEventNotification).toHaveBeenCalledWith(
      payload,
      'signature',
      'whsec_test'
    );
    expect(mockConstructEvent).not.toHaveBeenCalled();
    expect(mockReconcile).toHaveBeenCalledWith(stripeClient, 'cs_test_123');
  });

  it('continues to process snapshot Checkout events', async () => {
    const payload = JSON.stringify({ id: 'evt_snapshot', object: 'event' });
    mockConstructEvent.mockReturnValue({
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_test_456' } },
    });

    const response = await POST(
      new Request('https://store.test/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 'signature' },
        body: payload,
      }) as any
    );

    expect(response.status).toBe(200);
    expect(mockReconcile).toHaveBeenCalledWith(stripeClient, 'cs_test_456');
  });

  it('retrieves a refund charge referenced by a thin notification', async () => {
    const payload = JSON.stringify({ id: 'evt_refund', object: 'v2.core.event' });
    const charge = { id: 'ch_test_123', payment_intent: 'pi_test_123' };
    mockParseEventNotification.mockResolvedValue({
      type: 'v1.charge.refunded',
      related_object: { id: 'ch_test_123', type: 'charge' },
    });
    mockRetrieveCharge.mockResolvedValue(charge);

    const response = await POST(
      new Request('https://store.test/api/webhooks/stripe', {
        method: 'POST',
        headers: { 'stripe-signature': 'signature' },
        body: payload,
      }) as any
    );

    expect(response.status).toBe(200);
    expect(mockRetrieveCharge).toHaveBeenCalledWith('ch_test_123');
    expect(mockMarkRefunded).toHaveBeenCalledWith(charge);
    expect(mockMarkFailed).not.toHaveBeenCalled();
  });
});
