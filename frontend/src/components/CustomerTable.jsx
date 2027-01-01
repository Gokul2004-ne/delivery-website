import React, { useState } from "react";

/**
 * Displays customers with distance, calculated delivery charge, row actions, and payment link controls.
 */
export default function CustomerTable({
  customers,
  hasStore,
  submittingId,
  checkingId,
  isSyncingPayments,
  onEdit,
  onDelete,
  onGenerate,
  onSubmitCustomer,
  onCheckPayment,
  onSyncAllPayments,
  onCopyLink
}) {
  const [copiedId, setCopiedId] = useState(null);

  const hasPendingPayments = customers.some((c) => {
    const status = c.paymentStatus || (c.paymentId ? "Paid" : c.paymentLinkId || c.orderId ? "Pending" : "Not Paid");
    return status !== "Paid" && (Boolean(c.paymentLinkId) || Boolean(c.orderId));
  });

  function formatPaidAt(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function getStatusBadgeClass(paymentStatus) {
    switch (paymentStatus) {
      case "Paid":
        return "bg-emerald-600 text-white";
      case "Partially Paid":
      case "Processing":
        return "bg-amber-100 text-amber-800";
      case "Pending":
        return "bg-indigo-100 text-indigo-800";
      case "Expired":
      case "Cancelled":
      case "Failed":
        return "bg-rose-100 text-rose-700";
      default:
        return "bg-slate-100 text-slate-600";
    }
  }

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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3">
        <p className="text-xs font-medium text-slate-600">
          {hasPendingPayments
            ? "Pending payments are auto-checked with Razorpay when you return to this tab."
            : "All customer payment statuses are up to date."}
        </p>
        <button
          type="button"
          onClick={onSyncAllPayments}
          disabled={isSyncingPayments || !hasPendingPayments}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSyncingPayments ? "Refreshing..." : "Refresh Payment Status"}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-5 py-3.5">Name</th>
              <th className="px-5 py-3.5">Phone Number</th>
              <th className="px-5 py-3.5">Address</th>
              <th className="px-5 py-3.5">Distance</th>
              <th className="px-5 py-3.5">Delivery Charge</th>
              <th className="px-5 py-3.5">Payment Status</th>
              <th className="px-5 py-3.5">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {customers.map((customer) => {
              const hasLink = Boolean(customer.paymentLinkUrl);
              const isSubmitted = customer.status === "Submitted";
              const isSubmitting = submittingId === customer.id;
              const paymentStatus =
                customer.paymentStatus ||
                (customer.paymentId
                  ? "Paid"
                  : customer.paymentLinkId || customer.orderId
                  ? "Pending"
                  : "Not Paid");
              const isPaid = paymentStatus === "Paid";
              const canCheckStatus =
                !isPaid && (Boolean(customer.paymentLinkId) || Boolean(customer.orderId));
              const isChecking = checkingId === customer.id;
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
                              isSubmitted || isPaid
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-indigo-100 text-indigo-800"
                            }`}
                          >
                            {isSubmitted
                              ? "Submitted"
                              : isPaid
                              ? "Payment Done"
                              : "Link Generated"}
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
                    <div className="flex flex-col items-start gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(
                          paymentStatus
                        )}`}
                      >
                        {isPaid ? "✓ Paid" : paymentStatus}
                      </span>

                      {isPaid &&
                        customer.totalAmount !== null &&
                        customer.totalAmount !== undefined && (
                          <span className="text-xs font-semibold text-emerald-800">
                            Amount: ₹{customer.totalAmount}
                          </span>
                        )}

                      {isPaid && customer.paymentId && (
                        <span className="text-[11px] text-slate-500">
                          ID: {customer.paymentId}
                        </span>
                      )}

                      {isPaid && customer.paidAt && (
                        <span className="text-[11px] text-slate-500">
                          {formatPaidAt(customer.paidAt)}
                        </span>
                      )}

                      {canCheckStatus && (
                        <button
                          type="button"
                          onClick={() => onCheckPayment(customer)}
                          disabled={isChecking || isSyncingPayments}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                        >
                          {isChecking ? "Checking..." : "Check Status"}
                        </button>
                      )}
                    </div>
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

                      {isPaid ? (
                        <span className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                          ✓ Payment Done
                        </span>
                      ) : (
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
                      )}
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
