import React, { useState } from "react";

/**
 * Displays customers with distance, calculated delivery charge, row actions, and payment link controls.
 */
export default function CustomerTable({
  customers,
  hasStore,
  submittingId,
  onEdit,
  onDelete,
  onGenerate,
  onSubmitCustomer,
  onCopyLink
}) {
  const [copiedId, setCopiedId] = useState(null);

  async function handleCopy(customer) {
    if (!customer.paymentLinkUrl) return;
    try {
      await navigator.clipboard.writeText(customer.paymentLinkUrl);
      setCopiedId(customer.id);
      onCopyLink("Payment link copied to clipboard!");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onCopyLink("Could not copy automatically. Please copy the link manually.");
    }
  }

  if (customers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
        <p className="text-base font-semibold text-slate-700">No customers yet</p>
        <p className="mt-1 text-sm text-slate-500">
          Click &ldquo;Add Customer Details&rdquo; above to add your first customer.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-5 py-3.5">Name</th>
              <th className="px-5 py-3.5">Phone Number</th>
              <th className="px-5 py-3.5">Address</th>
              <th className="px-5 py-3.5">Distance</th>
              <th className="px-5 py-3.5">Delivery Charge</th>
              <th className="px-5 py-3.5">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {customers.map((customer) => {
              const hasLink = Boolean(customer.paymentLinkUrl);
              const isSubmitted = customer.status === "Submitted";
              const isSubmitting = submittingId === customer.id;
              const hasDistance =
                customer.distanceKm !== null && customer.distanceKm !== undefined;
              const outOfRange = Boolean(customer.outOfRange);
              const generateDisabled = !hasStore || outOfRange;

              return (
                <tr key={customer.id} className="align-top transition hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                    {customer.name}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-slate-700">
                    {customer.phone}
                  </td>

                  <td className="max-w-xs px-5 py-4 text-slate-700">
                    <div>{customer.address}</div>
                    {customer.lat !== null &&
                      customer.lat !== undefined &&
                      customer.lng !== null &&
                      customer.lng !== undefined && (
                        <div className="mt-1 text-[11px] text-slate-500">
                          {customer.resolvedAddress &&
                            customer.resolvedAddress !== customer.address && (
                              <span className="mr-1.5">{customer.resolvedAddress}</span>
                            )}
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${customer.lat}&mlon=${customer.lng}#map=16/${customer.lat}/${customer.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-indigo-600 underline hover:text-indigo-800"
                          >
                            View Pin ↗
                          </a>
                        </div>
                      )}

                    {/* Show verified Standard Checkout payment status */}
                    {customer.paymentStatus === "Paid" && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs">
                        <span className="inline-flex items-center rounded-full bg-emerald-600 px-2.5 py-0.5 font-semibold text-white">
                          Paid
                        </span>
                        {customer.totalAmount !== null && customer.totalAmount !== undefined && (
                          <span className="font-semibold text-emerald-900">
                            ₹{customer.totalAmount}
                          </span>
                        )}
                        {customer.paymentId && (
                          <span className="text-emerald-700">ID: {customer.paymentId}</span>
                        )}
                      </div>
                    )}

                    {/* Show generated Razorpay link, amount breakdown, status badge, Copy button, and Submit button */}
                    {hasLink && (
                      <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                        {customer.productAmount !== null &&
                          customer.productAmount !== undefined && (
                            <div className="text-xs font-semibold text-slate-700">
                              {Number(customer.totalAmount) !==
                              Math.round(
                                (Number(customer.productAmount) +
                                  Number(customer.billedDeliveryCharge ?? customer.deliveryCharge)) *
                                  100
                              ) /
                                100 ? (
                                <>
                                  Product ₹{customer.productAmount} + Delivery ₹
                                  {customer.billedDeliveryCharge ?? customer.deliveryCharge}{" "}
                                  &rarr; Total ₹{customer.totalAmount}
                                </>
                              ) : (
                                <>
                                  Product ₹{customer.productAmount} + Delivery ₹
                                  {customer.billedDeliveryCharge ?? customer.deliveryCharge} = ₹
                                  {customer.totalAmount}
                                </>
                              )}
                            </div>
                          )}

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={customer.paymentLinkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="max-w-[210px] truncate text-xs font-medium text-indigo-600 underline hover:text-indigo-800"
                            title={customer.paymentLinkUrl}
                          >
                            {customer.paymentLinkUrl}
                          </a>

                          <button
                            type="button"
                            onClick={() => handleCopy(customer)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            {copiedId === customer.id ? "Copied!" : "Copy"}
                          </button>

                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isSubmitted
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-indigo-100 text-indigo-800"
                            }`}
                          >
                            {isSubmitted ? "Submitted" : "Link Generated"}
                          </span>

                          {!isSubmitted && (
                            <button
                              type="button"
                              onClick={() => onSubmitCustomer(customer)}
                              disabled={isSubmitting}
                              className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                            >
                              {isSubmitting ? "Submitting..." : "Submit"}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-slate-700">
                    {!hasStore || !hasDistance ? (
                      <span className="text-xs text-slate-400">—</span>
                    ) : (
                      <span className="font-medium">{Number(customer.distanceKm).toFixed(1)} km</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4">
                    {!hasStore || !hasDistance ? (
                      <span className="text-xs text-slate-400">Set store address</span>
                    ) : outOfRange ? (
                      <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        Out of delivery range
                      </span>
                    ) : (
                      <span className="font-semibold text-slate-900">
                        ₹{customer.deliveryCharge}
                      </span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(customer)}
                        className="rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-200"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(customer)}
                        className="rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-200"
                      >
                        Delete
                      </button>

                      <button
                        type="button"
                        onClick={() => onGenerate(customer)}
                        disabled={generateDisabled}
                        title={
                          !hasStore
                            ? "Please set your store address first."
                            : outOfRange
                            ? "Out of delivery range"
                            : "Generate Razorpay delivery link"
                        }
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                      >
                        Generate
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
