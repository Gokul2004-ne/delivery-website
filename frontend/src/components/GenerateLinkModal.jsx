import React, { useEffect, useState } from "react";
import { applyRedeemCode, fetchDeliveryFee } from "../api";
import PayNowButton from "./PayNowButton";

/**
 * Popup with Product Amount input, auto-calculated read-only Delivery Charge breakdown,
 * optional Redeem Code (validated strictly on the backend), live Total, and payment actions.
 */
export default function GenerateLinkModal({
  customer,
  surgeEnabled,
  isGenerating,
  onClose,
  onConfirmGenerate,
  onCheckoutSuccess
}) {
  const [breakdown, setBreakdown] = useState(null);
  const [productAmount, setProductAmount] = useState("");
  const [redeemInput, setRedeemInput] = useState("");
  const [appliedRedeemCode, setAppliedRedeemCode] = useState("");
  const [overrideTotal, setOverrideTotal] = useState(null);
  const [redeemMessage, setRedeemMessage] = useState("");
  const [redeemError, setRedeemError] = useState("");
  const [isApplyingRedeem, setIsApplyingRedeem] = useState(false);

  const [isLoadingFee, setIsLoadingFee] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!customer) {
      setBreakdown(null);
      setProductAmount("");
      setRedeemInput("");
      setAppliedRedeemCode("");
      setOverrideTotal(null);
      setRedeemMessage("");
      setRedeemError("");
      setError("");
      return;
    }

    setProductAmount(customer.productAmount ? String(customer.productAmount) : "");
    setRedeemInput("");
    setAppliedRedeemCode("");
    setOverrideTotal(null);
    setRedeemMessage("");
    setRedeemError("");

    let cancelled = false;

    async function loadFee() {
      setIsLoadingFee(true);
      setError("");
      try {
        const data = await fetchDeliveryFee(customer.id, surgeEnabled);
        if (!cancelled) {
          setBreakdown(data.breakdown);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to calculate delivery charge.");
        }
      } finally {
        if (!cancelled) {
          setIsLoadingFee(false);
        }
      }
    }

    loadFee();
    return () => {
      cancelled = true;
    };
  }, [customer, surgeEnabled]);

  if (!customer) return null;

  const numericProduct = Number(productAmount);
  const validProduct = Number.isFinite(numericProduct) && numericProduct > 0;
  const deliveryTotal = breakdown ? breakdown.total : 0;
  const standardTotal = validProduct
    ? Math.round((numericProduct + deliveryTotal) * 100) / 100
    : deliveryTotal;
  const liveTotal = overrideTotal !== null ? overrideTotal : standardTotal;

  async function handleApplyRedeem() {
    const trimmed = redeemInput.trim();
    if (!trimmed) {
      setRedeemError("Enter a redeem code.");
      setRedeemMessage("");
      return;
    }

    setIsApplyingRedeem(true);
    setRedeemError("");
    setRedeemMessage("");
    try {
      const data = await applyRedeemCode(trimmed);
      if (data.valid) {
        setAppliedRedeemCode(trimmed);
        setOverrideTotal(data.total);
        setRedeemMessage(`Redeem code applied. Total updated to ₹${data.total}.`);
      } else {
        setAppliedRedeemCode("");
        setOverrideTotal(null);
        setRedeemError("Invalid redeem code.");
      }
    } catch (err) {
      setAppliedRedeemCode("");
      setOverrideTotal(null);
      setRedeemError(err.message || "Invalid redeem code.");
    } finally {
      setIsApplyingRedeem(false);
    }
  }

  function handleRemoveRedeem() {
    setRedeemInput("");
    setAppliedRedeemCode("");
    setOverrideTotal(null);
    setRedeemMessage("");
    setRedeemError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validProduct) {
      setError("Please enter a valid Product Amount greater than ₹0.");
      return;
    }

    setError("");
    try {
      await onConfirmGenerate(
        customer,
        Math.round(numericProduct * 100) / 100,
        appliedRedeemCode || undefined
      );
    } catch (err) {
      setError(err.message || "Failed to generate payment link.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="generate-modal-title"
    >
      <div className="my-6 w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="generate-modal-title" className="text-lg font-bold text-slate-900">
            Generate Payment Link
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
          <div>
            <span className="text-slate-500">Customer: </span>
            <span className="font-semibold text-slate-900">{customer.name}</span>
          </div>
          {breakdown && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              Distance: {Number(breakdown.distanceKm).toFixed(1)} km
            </span>
          )}
        </div>

        {customer.paymentStatus === "Paid" ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-bold">✓ Payment Completed</p>
              {customer.totalAmount !== null && customer.totalAmount !== undefined && (
                <p className="mt-1">Amount Paid: ₹{customer.totalAmount}</p>
              )}
              {customer.paymentId && (
                <p className="mt-1 text-xs text-emerald-800">Payment ID: {customer.paymentId}</p>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        ) : isLoadingFee ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
            <p className="mt-2 text-xs font-medium text-slate-600">
              Calculating road distance &amp; delivery charge...
            </p>
          </div>
        ) : breakdown ? (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="product-amount"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Product Amount (₹)
              </label>
              <input
                id="product-amount"
                type="number"
                min="1"
                step="any"
                value={productAmount}
                onChange={(e) => setProductAmount(e.target.value)}
                placeholder="e.g. 500"
                autoFocus
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </div>

            {/* Optional Redeem Code (verified strictly server-side; no hints displayed) */}
            <div>
              <label
                htmlFor="redeem-code"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Redeem Code (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  id="redeem-code"
                  type="password"
                  autoComplete="off"
                  value={redeemInput}
                  disabled={Boolean(appliedRedeemCode) || isApplyingRedeem}
                  onChange={(e) => {
                    setRedeemInput(e.target.value);
                    setRedeemError("");
                  }}
                  placeholder="Enter code"
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100"
                />
                {appliedRedeemCode ? (
                  <button
                    type="button"
                    onClick={handleRemoveRedeem}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleApplyRedeem}
                    disabled={isApplyingRedeem}
                    className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {isApplyingRedeem ? "Checking..." : "Apply"}
                  </button>
                )}
              </div>
              {redeemMessage && (
                <p className="mt-1 text-xs font-medium text-emerald-700">{redeemMessage}</p>
              )}
              {redeemError && (
                <p className="mt-1 text-xs font-medium text-rose-600">{redeemError}</p>
              )}
            </div>

            {/* Read-only Delivery Charge Breakdown */}
            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              <div className="flex justify-between font-semibold text-slate-800">
                <span>Delivery Charge Breakdown</span>
                <span>₹{breakdown.total}</span>
              </div>
              <div className="flex justify-between">
                <span>Base fee (first {breakdown.baseDistanceKm} km)</span>
                <span>₹{breakdown.baseFee}</span>
              </div>
              <div className="flex justify-between">
                <span>
                  Extra distance ({breakdown.extraKm} km × ₹{breakdown.perKmRate}/km)
                </span>
                <span>₹{breakdown.extraDistanceCharge}</span>
              </div>
              {breakdown.surgeEnabled && (
                <div className="flex justify-between text-amber-700">
                  <span>Surge / peak hour (+{breakdown.surgePercent}%)</span>
                  <span>₹{breakdown.surgeCharge}</span>
                </div>
              )}
            </div>

            {/* Live Order Total Summary */}
            <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
              <div className="flex justify-between text-slate-700">
                <span>Product Amount:</span>
                <span className="font-medium">₹{validProduct ? numericProduct : 0}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Delivery Charge:</span>
                <span className="font-medium">₹{deliveryTotal}</span>
              </div>
              {overrideTotal !== null && (
                <div className="flex justify-between text-emerald-700">
                  <span>Redeem Applied:</span>
                  <span className="font-semibold">Total overridden to ₹{overrideTotal}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-emerald-200 pt-2 text-base font-bold text-slate-900">
                <span>Total to Pay:</span>
                <span>₹{liveTotal}</span>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isGenerating}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <PayNowButton
                amountInPaise={Math.round(liveTotal * 100)}
                receipt={`ord_${customer.id}_${Date.now()}`.slice(0, 40)}
                customer={customer}
                productAmount={validProduct ? Math.round(numericProduct * 100) / 100 : undefined}
                redeemCode={appliedRedeemCode || undefined}
                description={
                  appliedRedeemCode
                    ? `Order for ${customer.name} (Total ₹${liveTotal})`
                    : `Order for ${customer.name}: Product ₹${validProduct ? Math.round(numericProduct * 100) / 100 : 0} + Delivery ₹${deliveryTotal}`
                }
                disabled={isGenerating}
                label="Pay Now"
                onBeforeOpen={() => {
                  if (!validProduct) {
                    setError("Please enter a valid Product Amount greater than ₹0.");
                    return false;
                  }
                  setError("");
                  return true;
                }}
                onSuccess={(verification) => {
                  setError("");
                  onCheckoutSuccess?.(verification);
                }}
                onError={(msg) => setError(msg)}
              />
              <button
                type="submit"
                disabled={isGenerating}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                {isGenerating ? "Generating..." : "Confirm & Generate"}
              </button>
            </div>
          </form>
        ) : (
          error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {error}
            </div>
          )
        )}
      </div>
    </div>
  );
}
