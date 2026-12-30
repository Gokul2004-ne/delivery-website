import React from "react";
import { BUSINESS_INFO } from "../config/businessInfo";

export default function ProductCard({ product, onNavigate }) {
  function handleInquire(e) {
    e.preventDefault();
    onNavigate("/contact");
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md">
      {/* Real Product Packaging Image */}
      <div className="relative flex h-48 items-center justify-center overflow-hidden bg-slate-100 p-3">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full rounded-lg object-contain"
        />
        <span
          className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${
            product.prescriptionRequired
              ? "bg-rose-600 text-white"
              : "bg-emerald-600 text-white"
          }`}
        >
          {product.badge}
        </span>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
          {product.category}
        </p>
        <h3 className="mt-1 text-base font-bold text-slate-900">{product.name}</h3>
        <p className="mt-0.5 text-xs font-medium text-slate-600">{product.subtitle}</p>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
          {product.description}
        </p>

        {/* Pack & Manufacturer Metadata */}
        <dl className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600">
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-slate-500">Pack Size</dt>
            <dd className="font-semibold text-slate-800">{product.packSize}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-slate-500">Brand / Mktg</dt>
            <dd className="text-right font-semibold text-slate-800">{product.brand}</dd>
          </div>
          {product.batchNo && (
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-slate-500">Batch</dt>
              <dd className="font-medium text-slate-800">{product.batchNo}</dd>
            </div>
          )}
          {product.mfgDate && (
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-slate-500">Mfg / Exp</dt>
              <dd className="text-right font-medium text-slate-800">
                {product.mfgDate}
                {product.expDate ? ` • ${product.expDate}` : ""}
              </dd>
            </div>
          )}
          {product.mfgLicNo && (
            <div className="flex justify-between gap-2">
              <dt className="font-medium text-slate-500">Mfg. Lic. No.</dt>
              <dd className="font-medium text-slate-800">{product.mfgLicNo}</dd>
            </div>
          )}
        </dl>

        <p className="mt-2.5 text-[11px] text-amber-800">{product.caution}</p>

        {/* Price & Action Footer */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4">
          <div>
            {product.mrp !== null ? (
              <>
                <div className="text-lg font-bold text-slate-900">
                  MRP ₹{product.mrp.toFixed(product.mrp % 1 === 0 ? 0 : 2)}
                </div>
                <div className="text-[11px] text-slate-500">{product.mrpNote}</div>
              </>
            ) : (
              <>
                <div className="text-sm font-bold text-slate-900">
                  Price on confirmation
                </div>
                <div className="text-[11px] text-slate-500">{product.mrpNote}</div>
              </>
            )}
          </div>

          <a
            href="/contact"
            onClick={handleInquire}
            className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Inquire
          </a>
        </div>
      </div>
    </article>
  );
}
