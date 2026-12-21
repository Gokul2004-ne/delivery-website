import React, { useEffect, useState } from "react";
import LocationPicker from "./LocationPicker";

/**
 * Reusable modal for both adding a new customer and editing an existing one.
 */
export default function CustomerModal({
  isOpen,
  initialCustomer,
  store,
  isSaving,
  onClose,
  onSave
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState(null);
  const [resolvedAddress, setResolvedAddress] = useState("");
  const [error, setError] = useState("");

  const isEditing = Boolean(initialCustomer);

  useEffect(() => {
    if (isOpen) {
      setName(initialCustomer?.name || "");
      setPhone(initialCustomer?.phone || "");
      setAddress(initialCustomer?.address || "");
      setCoords(
        initialCustomer?.lat !== null &&
          initialCustomer?.lat !== undefined &&
          initialCustomer?.lng !== null &&
          initialCustomer?.lng !== undefined
          ? { lat: initialCustomer.lat, lng: initialCustomer.lng }
          : null
      );
      setResolvedAddress(initialCustomer?.resolvedAddress || "");
      setError("");
    }
  }, [isOpen, initialCustomer]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedAddress = address.trim();

    if (!trimmedName) {
      setError("Name is required.");
      return;
    }
    if (!/^\d{10}$/.test(trimmedPhone)) {
      setError("Phone Number must be exactly 10 digits.");
      return;
    }
    if (!trimmedAddress) {
      setError("Address is required.");
      return;
    }

    setError("");
    try {
      await onSave({
        name: trimmedName,
        phone: trimmedPhone,
        address: trimmedAddress,
        ...(coords ? { lat: coords.lat, lng: coords.lng, resolvedAddress } : {})
      });
    } catch (err) {
      setError(err.message || "Could not save customer.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
    >
      <div className="my-6 w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="customer-modal-title" className="text-lg font-bold text-slate-900">
            {isEditing ? "Edit Customer" : "Add Customer Details"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="customer-name" className="mb-1 block text-sm font-medium text-slate-700">
                Name
              </label>
              <input
                id="customer-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gokul"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label htmlFor="customer-phone" className="mb-1 block text-sm font-medium text-slate-700">
                Phone Number (10 digits)
              </label>
              <input
                id="customer-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g. 6304554987"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>
          </div>

          <div>
            <label htmlFor="customer-address" className="mb-1 block text-sm font-medium text-slate-700">
              Delivery Address
            </label>
            <LocationPicker
              id="customer-address"
              address={address}
              coords={coords}
              resolvedAddress={resolvedAddress}
              storeCoords={store ? { lat: store.lat, lng: store.lng } : null}
              pinLabel="Delivery"
              placeholder="e.g. Bhadrachalam, Telangana"
              disabled={isSaving}
              multiline
              onAddressTextChange={(val) => {
                setAddress(val);
                setCoords(null);
                setResolvedAddress("");
              }}
              onLocationSelect={(loc) => {
                setAddress(loc.address);
                setCoords({ lat: loc.lat, lng: loc.lng });
                setResolvedAddress(loc.resolvedAddress);
              }}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Save Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
