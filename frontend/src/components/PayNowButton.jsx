import React, { useState } from "react";
import { createOrder, fetchPublicConfig, verifyPayment } from "../api";

/**
 * Reusable Razorpay Standard Web Checkout button.
 * Reads ONLY the public key ID (VITE_RAZORPAY_KEY_ID) — never KEY_SECRET.
 */
export default function PayNowButton({
  amountInPaise,
  currency = "INR",
  receipt,
  customer,
  productAmount,
  redeemCode,
  description = "Order Payment",
  disabled = false,
  label = "Pay Now",
  onBeforeOpen,
  onSuccess,
  onError
}) {
  const [statusText, setStatusText] = useState("");
  const isBusy = Boolean(statusText);

  async function handlePayClick() {
    if (onBeforeOpen && !onBeforeOpen()) {
      return;
    }

    let razorpayKeyId = import.meta.env.VITE_RAZORPAY_KEY_ID;
    if (!razorpayKeyId) {
      try {
        const config = await fetchPublicConfig();
        razorpayKeyId = config?.razorpayKeyId || "";
      } catch {
        razorpayKeyId = "";
      }
    }
    if (!razorpayKeyId) {
      onError?.("Razorpay Key ID is missing. Set VITE_RAZORPAY_KEY_ID (or RAZORPAY_KEY_ID on the server).");
      return;
    }

    if (!window.Razorpay) {
      onError?.("Razorpay checkout script failed to load. Check your internet connection and refresh.");
      return;
    }

    if (!Number.isInteger(amountInPaise) || amountInPaise < 100) {
      onError?.("Total amount must be at least ₹1 (100 paise).");
      return;
    }

    setStatusText("Creating order...");
    try {
      const order = await createOrder({
        amount: amountInPaise,
        currency,
        receipt: receipt || `rcpt_${Date.now()}`,
        customerId: customer?.id,
        productAmount,
        redeemCode
      });

      const options = {
        key: razorpayKeyId,
        amount: order.amount,
        currency: order.currency,
        name: "Meghana Pharmacy",
        description,
        order_id: order.order_id,
        prefill: customer
          ? {
              name: customer.name,
              contact: customer.phone ? `+91${customer.phone}` : undefined
            }
          : undefined,
        theme: {
          color: "#4f46e5"
        },
        modal: {
          ondismiss: () => {
            setStatusText("");
            onError?.("Payment cancelled by user.");
          }
        },
        handler: async (response) => {
          setStatusText("Verifying...");
          try {
            const verification = await verifyPayment({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              customerId: customer?.id,
              productAmount,
              ...(redeemCode ? { redeemCode } : {})
            });
            setStatusText("");
            onSuccess?.(verification);
          } catch (err) {
            setStatusText("");
            onError?.(err.message || "Payment verification failed.");
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (response) => {
        setStatusText("");
        const message =
          response?.error?.description ||
          response?.error?.reason ||
          "Payment failed. Please try again.";
        onError?.(message);
      });

      setStatusText("");
      rzp.open();
    } catch (err) {
      setStatusText("");
      onError?.(err.message || "Could not start Razorpay checkout.");
    }
  }

  return (
    <button
      type="button"
      onClick={handlePayClick}
      disabled={disabled || isBusy}
      className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
    >
      {statusText || label}
    </button>
  );
}
