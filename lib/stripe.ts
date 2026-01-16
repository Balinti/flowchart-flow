import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) {
    return null;
  }

  if (!stripeInstance) {
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2025-12-15.clover",
    });
  }

  return stripeInstance;
}

export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function getStripePriceIds(): { pro: string | null; studio: string | null } {
  return {
    pro: process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID ?? null,
    studio: process.env.NEXT_PUBLIC_STRIPE_STUDIO_PRICE_ID ?? null,
  };
}

export function getPlanFromPriceId(priceId: string): "pro" | "studio" | "free" {
  const prices = getStripePriceIds();

  if (priceId === prices.pro) return "pro";
  if (priceId === prices.studio) return "studio";

  return "free";
}
