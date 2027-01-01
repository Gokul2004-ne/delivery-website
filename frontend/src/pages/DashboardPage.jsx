import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  checkCustomerPayment,
  createCustomer,
  deleteCustomer,
  fetchCustomers,
  fetchStore,
  generatePaymentLink,
  saveStoreSettings,
  submitCustomer,
  syncAllCustomerPayments,
  updateCustomer
} from "../api";
import StoreAddressCard from "../components/StoreAddressCard";
import CustomerTable from "../components/CustomerTable";
import CustomerModal from "../components/CustomerModal";
import GenerateLinkModal from "../components/GenerateLinkModal";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";

export default function DashboardPage() {
  const [store, setStore] = useState(null);
  const [surgeEnabled, setSurgeEnabled] = useState(false);
  const [isSavingStore, setIsSavingStore] = useState(false);

  const [customers, setCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [toast, setToast] = useState("");

  // Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);

  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [generatingCustomer, setGeneratingCustomer] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const [submittingId, setSubmittingId] = useState(null);
  const [checkingId, setCheckingId] = useState(null);
  const [isSyncingPayments, setIsSyncingPayments] = useState(false);
  const syncInFlightRef = useRef(false);

  function showToast(message) {
    setToast(message);
    setTimeout(() => {
      setToast((current) => (current === message ? "" : current));
    }, 3000);
  }

  function hasPendingPaymentItems(list) {
    return (list || []).some((c) => {
      const status =
        c.paymentStatus ||
        (c.paymentId ? "Paid" : c.paymentLinkId || c.orderId ? "Pending" : "Not Paid");
      return status !== "Paid" && (Boolean(c.paymentLinkId) || Boolean(c.orderId));
    });
  }

  const syncPayments = useCallback(async ({ silent = false } = {}) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setIsSyncingPayments(true);
    try {
      const data = await syncAllCustomerPayments();
      if (Array.isArray(data.customers)) {
        setCustomers(data.customers);
      }
      if (data.updatedCount > 0) {
        showToast(
          `Payment status updated for ${data.updatedCount} customer${
            data.updatedCount === 1 ? "" : "s"
          }!`
        );
      } else if (!silent) {
        showToast("Payment statuses checked with Razorpay.");
      }
    } catch (err) {
      if (!silent) {
        setApiError(err.message || "Failed to refresh payment statuses.");
      }
    } finally {
      syncInFlightRef.current = false;
      setIsSyncingPayments(false);
    }
  }, []);

  async function loadDashboard() {
    setIsLoading(true);
    setApiError("");
    try {
      const [storeRes, customersRes] = await Promise.all([
        fetchStore(),
        fetchCustomers()
      ]);
      const loadedCustomers = customersRes.customers || [];
      setStore(storeRes.store || null);
      setSurgeEnabled(Boolean(storeRes.surgeEnabled));
      setCustomers(loadedCustomers);

      if (hasPendingPaymentItems(loadedCustomers)) {
        syncPayments({ silent: true });
      }
    } catch (err) {
      setApiError(err.message || "Failed to load dashboard data from the server.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  // Re-check pending payments automatically when returning to this tab or every 15s
  const hasPendingPayments = hasPendingPaymentItems(customers);
  useEffect(() => {
    if (!hasPendingPayments) return undefined;

    function handleReturnToTab() {
      if (document.visibilityState === "visible") {
        syncPayments({ silent: true });
      }
    }

    window.addEventListener("focus", handleReturnToTab);
    document.addEventListener("visibilitychange", handleReturnToTab);
    const intervalId = setInterval(handleReturnToTab, 15000);

    return () => {
      window.removeEventListener("focus", handleReturnToTab);
      document.removeEventListener("visibilitychange", handleReturnToTab);
      clearInterval(intervalId);
    };
  }, [hasPendingPayments, syncPayments]);

  async function handleSaveStoreAddress(storePayload) {
    setIsSavingStore(true);
    setApiError("");
    try {
      const data = await saveStoreSettings(storePayload);
      setStore(data.store);
      setCustomers(data.customers || []);
      showToast("Store address saved and distances updated.");
    } finally {
      setIsSavingStore(false);
    }
  }

  async function handleToggleSurge(nextSurge) {
    setIsSavingStore(true);
    setApiError("");
    try {
      const data = await saveStoreSettings({ surgeEnabled: nextSurge });
      setSurgeEnabled(Boolean(data.surgeEnabled));
      setCustomers(data.customers || []);
      showToast(nextSurge ? "Surge pricing (+20%) enabled." : "Surge pricing disabled.");
    } catch (err) {
      setApiError(err.message || "Failed to update surge setting.");
    } finally {
      setIsSavingStore(false);
    }
  }

  function handleOpenAdd() {
    setEditingCustomer(null);
    setIsFormOpen(true);
  }

  function handleOpenEdit(customer) {
    setEditingCustomer(customer);
    setIsFormOpen(true);
  }

  async function handleSaveCustomer(formValues) {
    setIsSavingCustomer(true);
    try {
      if (editingCustomer) {
        const data = await updateCustomer(editingCustomer.id, formValues);
        setCustomers((prev) =>
          prev.map((item) => (item.id === editingCustomer.id ? data.customer : item))
        );
        showToast("Customer updated and distance recalculated.");
      } else {
        const data = await createCustomer(formValues);
        setCustomers((prev) => [...prev, data.customer]);
        showToast("New customer added.");
      }
      setIsFormOpen(false);
      setEditingCustomer(null);
    } finally {
      setIsSavingCustomer(false);
    }
  }

  async function handleConfirmDelete(customer) {
    setIsDeleting(true);
    setApiError("");
    try {
      await deleteCustomer(customer.id);
      setCustomers((prev) => prev.filter((item) => item.id !== customer.id));
      setDeletingCustomer(null);
      showToast(`Deleted ${customer.name}.`);
    } catch (err) {
      setApiError(err.message || "Failed to delete customer.");
      setDeletingCustomer(null);
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleConfirmGenerateLink(customer, productAmount, redeemCode) {
    setIsGenerating(true);
    setApiError("");
    try {
      const data = await generatePaymentLink(
        customer.id,
        productAmount,
        surgeEnabled,
        redeemCode
      );
      setCustomers((prev) =>
        prev.map((item) => (item.id === customer.id ? data.customer : item))
      );
      setGeneratingCustomer(null);
      showToast("Razorpay payment link generated!");

      if (data.paymentLink?.short_url) {
        window.open(data.paymentLink.short_url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setIsGenerating(false);
    }
  }

  function handleCheckoutSuccess(verification) {
    if (verification?.customer) {
      setCustomers((prev) =>
        prev.map((item) =>
          item.id === verification.customer.id ? verification.customer : item
        )
      );
    }
    setGeneratingCustomer(null);
    showToast(`Payment verified (${verification.payment_id})!`);
  }

  async function handleCheckPayment(customer) {
    setCheckingId(customer.id);
    setApiError("");
    try {
      const data = await checkCustomerPayment(customer.id);
      setCustomers((prev) =>
        prev.map((item) => (item.id === customer.id ? data.customer : item))
      );
      if (data.paymentStatus === "Paid") {
        showToast(`${customer.name}: Payment Done!`);
      } else {
        showToast(`${customer.name}: Payment status is ${data.paymentStatus}.`);
      }
    } catch (err) {
      setApiError(err.message || "Failed to check payment status with Razorpay.");
    } finally {
      setCheckingId(null);
    }
  }

  async function handleSubmitCustomer(customer) {
    setSubmittingId(customer.id);
    setApiError("");
    try {
      const data = await submitCustomer(customer.id);
      setCustomers((prev) =>
        prev.map((item) => (item.id === customer.id ? data.customer : item))
      );
      showToast(`${customer.name} marked as Submitted!`);
    } catch (err) {
      setApiError(err.message || "Failed to submit customer record.");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Top Header */}
        <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              OpenStreetMap + OSRM • Razorpay Payment Links &amp; Checkout
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Delivery Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Set your store pickup address, calculate road distance &amp; delivery charges, and send Razorpay payment links.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <span className="text-lg leading-none">+</span>
            Add Customer Details
          </button>
        </header>

        {/* Global API Error Banner */}
        {apiError && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-sm">
            <span>{apiError}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadDashboard}
                className="rounded-lg bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-200"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setApiError("")}
                className="rounded-lg px-2 py-1 text-rose-600 hover:bg-rose-100"
                aria-label="Dismiss error"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Step 1 & Step 2: Wait for GET /api/store + customers before rendering cards */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 shadow-sm">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
            <p className="mt-3 text-sm font-medium text-slate-600">Loading delivery dashboard...</p>
          </div>
        ) : (
          <>
            <StoreAddressCard
              store={store}
              surgeEnabled={surgeEnabled}
              isSaving={isSavingStore}
              onSaveAddress={handleSaveStoreAddress}
              onToggleSurge={handleToggleSurge}
            />

            <CustomerTable
              customers={customers}
              hasStore={Boolean(store)}
              submittingId={submittingId}
              checkingId={checkingId}
              isSyncingPayments={isSyncingPayments}
              onEdit={handleOpenEdit}
              onDelete={(customer) => setDeletingCustomer(customer)}
              onGenerate={(customer) => setGeneratingCustomer(customer)}
              onSubmitCustomer={handleSubmitCustomer}
              onCheckPayment={handleCheckPayment}
              onSyncAllPayments={() => syncPayments({ silent: false })}
              onCopyLink={showToast}
            />
          </>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      <CustomerModal
        isOpen={isFormOpen}
        initialCustomer={editingCustomer}
        store={store}
        isSaving={isSavingCustomer}
        onClose={() => {
          setIsFormOpen(false);
          setEditingCustomer(null);
        }}
        onSave={handleSaveCustomer}
      />

      {/* Fare Breakdown & Razorpay Generate / Standard Checkout Modal */}
      <GenerateLinkModal
        customer={generatingCustomer}
        surgeEnabled={surgeEnabled}
        isGenerating={isGenerating}
        onClose={() => setGeneratingCustomer(null)}
        onConfirmGenerate={handleConfirmGenerateLink}
        onCheckoutSuccess={handleCheckoutSuccess}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        customer={deletingCustomer}
        isDeleting={isDeleting}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
