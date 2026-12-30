import React, { useState } from "react";
import { PRODUCT_CATEGORIES, PRODUCTS } from "../config/products";
import { BUSINESS_INFO } from "../config/businessInfo";
import ProductCard from "../components/ProductCard";

export default function ProductsPage({ onNavigate }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [search, setSearch] = useState("");

  const filtered = PRODUCTS.filter((item) => {
    const matchesCategory =
      selectedCategory === "All" || item.category === selectedCategory;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          {BUSINESS_INFO.name} • Inventory
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Medicine &amp; Medical Supply Inventory
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Current wound-care dressings, topical gels, supplements, and injections stocked
          for local Hyderabad delivery (up to {BUSINESS_INFO.deliveryPricing.maxDistanceKm}{" "}
          km from our Madhapur store). Delivery charges apply separately based on road
          distance (₹{BUSINESS_INFO.deliveryPricing.baseFee} base for first{" "}
          {BUSINESS_INFO.deliveryPricing.baseDistanceKm} km + ₹
          {BUSINESS_INFO.deliveryPricing.perKmRate}/km).
        </p>

        {/* Compliance Notice */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <strong>Prescription Notice:</strong> Items marked <strong>Rx Required</strong>{" "}
          are supplied only after verification of a valid prescription from a registered
          medical practitioner. Call{" "}
          <a href={BUSINESS_INFO.phoneHref} className="underline">
            {BUSINESS_INFO.phone}
          </a>{" "}
          or email{" "}
          <a href={BUSINESS_INFO.emailHref} className="underline">
            {BUSINESS_INFO.email}
          </a>{" "}
          to confirm availability before payment.
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {PRODUCT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === category
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product or brand..."
          aria-label="Search medicine inventory"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 sm:w-64"
        />
      </section>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-700">No matching products found.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("All");
              setSearch("");
            }}
            className="mt-3 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onNavigate={onNavigate}
            />
          ))}
        </section>
      )}
    </div>
  );
}
