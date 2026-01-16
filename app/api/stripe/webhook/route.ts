import { NextResponse } from "next/server";
import { getStripe, getPlanFromPriceId } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";
import Stripe from "stripe";

export async function POST(request: Request) {
  try {
    const stripe = getStripe();
    const body = await request.text();

    let event: Stripe.Event;

    // Verify webhook signature if secret is configured
    if (process.env.STRIPE_WEBHOOK_SECRET && stripe) {
      const signature = request.headers.get("stripe-signature");

      if (!signature) {
        console.error("No stripe-signature header found");
        return NextResponse.json({ received: true }, { status: 200 });
      }

      try {
        event = stripe.webhooks.constructEvent(
          body,
          signature,
          process.env.STRIPE_WEBHOOK_SECRET
        );
      } catch (err) {
        console.error("Webhook signature verification failed:", err);
        // Still return 200 as per requirements
        return NextResponse.json({ received: true }, { status: 200 });
      }
    } else {
      // No signature verification - parse JSON directly
      try {
        event = JSON.parse(body) as Stripe.Event;
      } catch {
        console.error("Failed to parse webhook body");
        return NextResponse.json({ received: true }, { status: 200 });
      }
    }

    const supabase = await createServiceClient();

    // Handle different event types
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const workspaceId = session.metadata?.workspace_id;
        const plan = session.metadata?.plan as "pro" | "studio" | undefined;

        if (!workspaceId) {
          console.error("No workspace_id in checkout session metadata");
          break;
        }

        // Update subscription
        await supabase
          .from("subscriptions")
          .upsert(
            {
              workspace_id: workspaceId,
              stripe_customer_id: session.customer as string,
              stripe_subscription_id: session.subscription as string,
              plan: plan || "pro",
              status: "active",
              updated_at: new Date().toISOString(),
            },
            { onConflict: "workspace_id" }
          );

        // Update entitlements based on plan
        const aiCredits = plan === "studio" ? 1000 : 100;
        await supabase
          .from("entitlements")
          .upsert(
            {
              workspace_id: workspaceId,
              ai_credits_remaining: aiCredits,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "workspace_id" }
          );

        console.log(`Subscription created for workspace ${workspaceId}: ${plan}`);
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription & { current_period_end?: number };
        const customerId = subscription.customer as string;

        // Find workspace by customer ID
        const { data: existingSub } = await supabase
          .from("subscriptions")
          .select("workspace_id")
          .eq("stripe_customer_id", customerId)
          .single();

        if (!existingSub) {
          console.error(`No subscription found for customer ${customerId}`);
          break;
        }

        // Get price ID from subscription
        const priceId = subscription.items.data[0]?.price?.id;
        const plan = priceId ? getPlanFromPriceId(priceId) : "free";

        // Map Stripe status to our status
        let status = subscription.status;
        if (status === "trialing") status = "active";

        const periodEnd = subscription.current_period_end
          ? new Date(subscription.current_period_end * 1000).toISOString()
          : null;

        await supabase
          .from("subscriptions")
          .update({
            stripe_subscription_id: subscription.id,
            plan,
            status,
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          })
          .eq("workspace_id", existingSub.workspace_id);

        console.log(
          `Subscription updated for workspace ${existingSub.workspace_id}: ${plan} (${status})`
        );
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;

        // Find workspace by customer ID
        const { data: existingSub } = await supabase
          .from("subscriptions")
          .select("workspace_id")
          .eq("stripe_customer_id", customerId)
          .single();

        if (!existingSub) {
          console.error(`No subscription found for customer ${customerId}`);
          break;
        }

        // Downgrade to free
        await supabase
          .from("subscriptions")
          .update({
            plan: "free",
            status: "canceled",
            stripe_subscription_id: null,
            updated_at: new Date().toISOString(),
          })
          .eq("workspace_id", existingSub.workspace_id);

        // Reset entitlements to free tier
        await supabase
          .from("entitlements")
          .update({
            ai_credits_remaining: 10,
            updated_at: new Date().toISOString(),
          })
          .eq("workspace_id", existingSub.workspace_id);

        console.log(
          `Subscription canceled for workspace ${existingSub.workspace_id}, downgraded to free`
        );
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    // Always return 200
    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Webhook error:", error);
    // Always return 200 even on error
    return NextResponse.json({ received: true }, { status: 200 });
  }
}
