import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

/** Returns a configured Stripe client, or null if billing isn't set up. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!client) {
    client = new Stripe(key, { apiVersion: "2025-02-24.acacia" });
  }
  return client;
}

export function isBillingEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_PRO);
}
