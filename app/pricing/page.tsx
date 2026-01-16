"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Perfect for trying out FlowChart Flow",
    features: [
      "Up to 3 workflows",
      "Unlimited versions",
      "Comments on nodes",
      "Branded embed player",
      "10 AI parsing credits",
    ],
    limitations: [
      "No approvals",
      "No version diffs",
    ],
    cta: "Get started",
    href: "/app",
    popular: false,
  },
  {
    name: "Pro",
    price: "$29",
    period: "/month",
    description: "For teams managing multiple workflows",
    features: [
      "Up to 50 workflows",
      "Unlimited versions",
      "Comments on nodes",
      "Unbranded embed player",
      "100 AI parsing credits/month",
      "Required approvals",
      "Version diffs & history",
      "Audit trail",
    ],
    limitations: [],
    cta: "Upgrade to Pro",
    plan: "pro",
    popular: true,
  },
  {
    name: "Studio",
    price: "$99",
    period: "/month",
    description: "For organizations with advanced needs",
    features: [
      "Unlimited workflows",
      "Unlimited versions",
      "Comments on nodes",
      "Unbranded embed player",
      "1000 AI parsing credits/month",
      "Required approvals",
      "Version diffs & history",
      "Full audit trail",
      "Priority support",
    ],
    limitations: [],
    cta: "Upgrade to Studio",
    plan: "studio",
    popular: false,
  },
];

export default function PricingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  const handleUpgrade = async (plan: string) => {
    setLoading(plan);

    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      } else if (data.error) {
        alert(data.error === "Authentication required"
          ? "Please sign in first to upgrade"
          : data.error);

        if (data.error === "Authentication required") {
          router.push("/auth/sign-in");
        }
      }
    } catch {
      alert("Failed to start checkout. Please try again.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <span className="text-xl font-bold text-gray-900">FlowChart Flow</span>
            </Link>
            <nav className="flex items-center gap-4">
              <Link href="/auth/sign-in" className="text-gray-600 hover:text-gray-900">
                Sign in
              </Link>
              <Link
                href="/app"
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Try it now
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Pricing */}
      <main className="py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Simple, transparent pricing
            </h1>
            <p className="text-xl text-gray-600">
              Start free, upgrade when you need more features
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`bg-white rounded-2xl shadow-sm border ${
                  plan.popular ? "border-blue-600 ring-2 ring-blue-600" : "border-gray-200"
                } p-8 relative`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <span className="bg-blue-600 text-white text-sm font-medium px-3 py-1 rounded-full">
                      Most popular
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <h2 className="text-xl font-bold text-gray-900">{plan.name}</h2>
                  <div className="mt-2">
                    <span className="text-4xl font-bold text-gray-900">{plan.price}</span>
                    <span className="text-gray-500">{plan.period}</span>
                  </div>
                  <p className="mt-2 text-gray-600">{plan.description}</p>
                </div>

                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <svg className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-gray-600">{feature}</span>
                    </li>
                  ))}
                  {plan.limitations.map((limitation) => (
                    <li key={limitation} className="flex items-start gap-2">
                      <svg className="w-5 h-5 text-gray-300 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      <span className="text-gray-400">{limitation}</span>
                    </li>
                  ))}
                </ul>

                {plan.href ? (
                  <Link
                    href={plan.href}
                    className={`block w-full text-center py-3 px-4 rounded-lg font-medium transition-colors ${
                      plan.popular
                        ? "bg-blue-600 text-white hover:bg-blue-700"
                        : "bg-gray-100 text-gray-900 hover:bg-gray-200"
                    }`}
                  >
                    {plan.cta}
                  </Link>
                ) : (
                  <button
                    onClick={() => plan.plan && handleUpgrade(plan.plan)}
                    disabled={loading === plan.plan}
                    className={`block w-full text-center py-3 px-4 rounded-lg font-medium transition-colors disabled:opacity-50 ${
                      plan.popular
                        ? "bg-blue-600 text-white hover:bg-blue-700"
                        : "bg-gray-100 text-gray-900 hover:bg-gray-200"
                    }`}
                  >
                    {loading === plan.plan ? "Loading..." : plan.cta}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-16 text-center">
            <p className="text-gray-600">
              Questions? Contact us at{" "}
              <a href="mailto:support@flowchart-flow.com" className="text-blue-600 hover:underline">
                support@flowchart-flow.com
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
