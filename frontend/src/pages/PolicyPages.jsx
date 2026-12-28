import React from "react";
import { BUSINESS_INFO } from "../config/businessInfo";

function PolicyCard({ title, updated = "December 2026", children }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          Last updated: {updated}
        </p>
        <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
          {children}
        </div>
      </article>
    </div>
  );
}

export function ContactPage() {
  return (
    <PolicyCard title="Contact Us">
      <p>
        For order inquiries, delivery updates, payment questions, or refund requests,
        please contact <strong>{BUSINESS_INFO.name}</strong> using the details below:
      </p>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Business Name
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">{BUSINESS_INFO.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Phone Number
            </dt>
            <dd className="mt-0.5">
              <a
                href={BUSINESS_INFO.phoneHref}
                className="font-semibold text-indigo-600 hover:underline"
              >
                {BUSINESS_INFO.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Email Address
            </dt>
            <dd className="mt-0.5">
              <a
                href={BUSINESS_INFO.emailHref}
                className="font-semibold text-indigo-600 hover:underline"
              >
                {BUSINESS_INFO.email}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Registered / Pickup Address
            </dt>
            <dd className="mt-0.5 text-slate-700">{BUSINESS_INFO.address}</dd>
          </div>
        </dl>
      </div>
    </PolicyCard>
  );
}

export function TermsPage() {
  return (
    <PolicyCard title="Terms & Conditions">
      <p>
        By accessing this website or making a payment to <strong>{BUSINESS_INFO.name}</strong>,
        you agree to the following terms and conditions.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">1. Orders &amp; Eligibility</h2>
      <p>
        All orders are subject to item availability, service-area coverage (up to{" "}
        {BUSINESS_INFO.deliveryPricing.maxDistanceKm} km road distance from our Madhapur
        store), and applicable legal requirements. Where a valid prescription is required
        by law, it must be verified before order fulfillment.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">2. Pricing &amp; Payments</h2>
      <p>
        All charges are displayed in Indian Rupees (INR). Delivery charges are calculated
        from the road distance between our store and the customer&apos;s delivery address.
        Online payments are processed securely through Razorpay.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">3. Accurate Delivery Details</h2>
      <p>
        Customers are responsible for providing a valid 10-digit phone number and accurate
        delivery address/pin location. Delays or re-delivery charges caused by incorrect
        contact or location details are borne by the customer.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">4. Contact</h2>
      <p>
        Questions regarding these terms may be sent to{" "}
        <a href={BUSINESS_INFO.emailHref} className="font-semibold text-indigo-600 hover:underline">
          {BUSINESS_INFO.email}
        </a>{" "}
        or {BUSINESS_INFO.phone}.
      </p>
    </PolicyCard>
  );
}

export function PrivacyPage() {
  return (
    <PolicyCard title="Privacy Policy">
      <p>
        <strong>{BUSINESS_INFO.name}</strong> respects your privacy and handles customer
        information solely to fulfill deliveries, communicate order updates, and process
        payments.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">1. Information We Collect</h2>
      <p>
        We collect your name, 10-digit phone number, delivery address, and map
        coordinates provided during order coordination.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">2. How We Use Information</h2>
      <p>
        Your address and coordinates are used to compute road distance and delivery fees
        via OpenStreetMap Nominatim and OSRM. Your payment details are processed directly
        by Razorpay; we do not store your card, UPI PIN, or bank credentials on our servers.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">3. Data Sharing</h2>
      <p>
        We do not sell personal customer information. Data is shared only with delivery
        personnel and payment processors (such as Razorpay) as required to complete your
        order.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">4. Contact for Privacy Requests</h2>
      <p>
        To request correction or deletion of your stored contact details, email{" "}
        <a href={BUSINESS_INFO.emailHref} className="font-semibold text-indigo-600 hover:underline">
          {BUSINESS_INFO.email}
        </a>{" "}
        or call {BUSINESS_INFO.phone}.
      </p>
    </PolicyCard>
  );
}

export function RefundPolicyPage() {
  return (
    <PolicyCard title="Refund & Cancellation Policy">
      <h2 className="text-base font-bold text-slate-900">1. Order Cancellations</h2>
      <p>
        Orders may be cancelled before dispatch by contacting {BUSINESS_INFO.name} at{" "}
        {BUSINESS_INFO.phone} or{" "}
        <a href={BUSINESS_INFO.emailHref} className="font-semibold text-indigo-600 hover:underline">
          {BUSINESS_INFO.email}
        </a>
        . Once an order is out for delivery, cancellation may not be possible.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">2. Refund Eligibility</h2>
      <p>
        Full or partial refunds are issued if an order is cancelled prior to dispatch, if
        an item is unavailable after payment, or if a damaged/incorrect order is confirmed
        within 24 hours of delivery.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">3. Refund Processing Time</h2>
      <p>
        Approved refunds are initiated back to the original payment method via Razorpay
        within 5–7 business days, subject to your bank or UPI provider&apos;s settlement
        timeline.
      </p>
    </PolicyCard>
  );
}

export function ShippingPolicyPage() {
  const { deliveryPricing } = BUSINESS_INFO;

  return (
    <PolicyCard title="Shipping & Delivery Policy">
      <p>
        <strong>{BUSINESS_INFO.name}</strong> provides local delivery from our store at{" "}
        {BUSINESS_INFO.address}.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">1. Service Area &amp; Range</h2>
      <p>
        Deliveries are available within a maximum road distance of{" "}
        <strong>{deliveryPricing.maxDistanceKm} km</strong> from our Madhapur store.
        Addresses beyond {deliveryPricing.maxDistanceKm} km are marked as out of delivery
        range.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">2. Delivery Charges</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Base delivery fee: <strong>₹{deliveryPricing.baseFee}</strong> (covers the first{" "}
          {deliveryPricing.baseDistanceKm} km)
        </li>
        <li>
          Additional distance beyond {deliveryPricing.baseDistanceKm} km:{" "}
          <strong>₹{deliveryPricing.perKmRate}/km</strong>
        </li>
        <li>
          Minimum charge: <strong>₹{deliveryPricing.minCharge}</strong>
        </li>
        <li>
          Peak-hour / surge surcharge (when enabled):{" "}
          <strong>+{deliveryPricing.surgePercent}%</strong>
        </li>
      </ul>
      <h2 className="pt-2 text-base font-bold text-slate-900">3. Estimated Delivery Timeline</h2>
      <p>
        Local deliveries are typically dispatched after order verification and payment
        confirmation, with same-day delivery depending on distance, stock availability, and
        local traffic conditions.
      </p>
      <h2 className="pt-2 text-base font-bold text-slate-900">4. Delivery Support</h2>
      <p>
        For delivery assistance, contact us at {BUSINESS_INFO.phone} or{" "}
        <a href={BUSINESS_INFO.emailHref} className="font-semibold text-indigo-600 hover:underline">
          {BUSINESS_INFO.email}
        </a>
        .
      </p>
    </PolicyCard>
  );
}
