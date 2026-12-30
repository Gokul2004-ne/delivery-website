import React from "react";
import { BUSINESS_INFO } from "../config/businessInfo";
import { PRODUCTS } from "../config/products";
import ProductCard from "../components/ProductCard";

export default function HomePage({ onNavigate }) {
  const { deliveryPricing } = BUSINESS_INFO;

  function go(e, path) {
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Madhapur, Hyderabad • Local Delivery
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {BUSINESS_INFO.name}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
          Local pharmacy delivery coordination and transparent distance-based payment
          collection across {BUSINESS_INFO.serviceArea}. Reach us directly to confirm
          availability, verify prescriptions where required, and receive your exact
          delivery fare before paying.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/products"
            onClick={(e) => go(e, "/products")}
            className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            Browse Inventory ({PRODUCTS.length})
          </a>
          <a
            href="/shipping-policy"
            onClick={(e) => go(e, "/shipping-policy")}
            className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            View Delivery Charges
          </a>
          <a
            href="/contact"
            onClick={(e) => go(e, "/contact")}
            className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Contact Store
          </a>
          <a
            href="/dashboard"
            onClick={(e) => go(e, "/dashboard")}
            className="rounded-xl bg-indigo-50 px-5 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            Staff Delivery Dashboard
          </a>
        </div>
      </section>

      {/* Medicine & Medical Supply Inventory */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Medicine Inventory</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Available wound-care kits, topical gels, supplements, and Rx injections.
              Prescription items require valid prescription verification before dispatch.
            </p>
          </div>
          <a
            href="/products"
            onClick={(e) => go(e, "/products")}
            className="text-sm font-semibold text-indigo-600 hover:underline"
          >
            Filter &amp; search inventory &rarr;
          </a>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </section>

      {/* Delivery Pricing & How It Works */}
      <section className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">
            Transparent Delivery Charges
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Calculated using road distance from our Madhapur store address.
          </p>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">
                Base fee (first {deliveryPricing.baseDistanceKm} km)
              </dt>
              <dd className="font-semibold text-slate-900">
                ₹{deliveryPricing.baseFee}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">
                After {deliveryPricing.baseDistanceKm} km
              </dt>
              <dd className="font-semibold text-slate-900">
                ₹{deliveryPricing.perKmRate} / km
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Minimum delivery charge</dt>
              <dd className="font-semibold text-slate-900">
                ₹{deliveryPricing.minCharge}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Maximum delivery distance</dt>
              <dd className="font-semibold text-slate-900">
                {deliveryPricing.maxDistanceKm} km
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-600">Optional peak-hour surcharge</dt>
              <dd className="font-semibold text-slate-900">
                +{deliveryPricing.surgePercent}% (when active)
              </dd>
            </div>
          </dl>

          <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Example: A 6 km road delivery costs ₹{deliveryPricing.baseFee} + (4 × ₹
            {deliveryPricing.perKmRate}) = <strong>₹70</strong> (plus product amount, if
            applicable).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">How Ordering &amp; Payment Works</h2>
          <ol className="mt-4 space-y-3 text-sm text-slate-600">
            <li className="flex gap-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                1
              </span>
              <span>
                Contact {BUSINESS_INFO.name} with your inquiry and delivery address.
                Prescription items require a valid prescription verified before dispatch.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                2
              </span>
              <span>
                We calculate the road distance from our Madhapur store and confirm the
                exact item total and delivery charge in INR.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                3
              </span>
              <span>
                Pay securely online via Razorpay (UPI, cards, netbanking, or wallets)
                through a verified payment link or checkout modal.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                4
              </span>
              <span>
                Once payment is confirmed, your order is dispatched to your address within
                our {deliveryPricing.maxDistanceKm} km service radius.
              </span>
            </li>
          </ol>
        </div>
      </section>

      {/* Store Contact Summary */}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Store Information</h2>
        <div className="mt-3 grid gap-4 text-sm text-slate-700 sm:grid-cols-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Phone
            </div>
            <a
              href={BUSINESS_INFO.phoneHref}
              className="mt-1 inline-block font-semibold text-indigo-600 hover:underline"
            >
              {BUSINESS_INFO.phone}
            </a>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Email
            </div>
            <a
              href={BUSINESS_INFO.emailHref}
              className="mt-1 inline-block font-semibold text-indigo-600 hover:underline"
            >
              {BUSINESS_INFO.email}
            </a>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Address
            </div>
            <p className="mt-1 text-slate-600">{BUSINESS_INFO.address}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
