import React, { useEffect, useState } from "react";
import LocationPicker from "./LocationPicker";

/**
 * Store Address Setup card at the top of the dashboard.
 * - First time (no saved address): shows input + "Save Store Address" button.
 * - Once saved: shows read-only address + "Edit" button (fetched from GET /api/store).
 * - Clicking Edit shows input + "Save" and "Cancel" buttons without replacing old address until saved.
 */
export default function StoreAddressCard({
  store,
  surgeEnabled,
  isSaving,
  onSaveAddress,
  onToggleSurge
}) {
  const [isEditing, setIsEditing] = useState(!store);
  const [address, setAddress] = useState(store?.address || "");
  const [coords, setCoords] = useState(
    store ? { lat: store.lat, lng: store.lng } : null
  );
  const [resolvedAddress, setResolvedAddress] = useState(store?.resolvedAddress || "");
  const [error, setError] = useState("");

  useEffect(() => {
    setAddress(store?.address || "");
    setCoords(store ? { lat: store.lat, lng: store.lng } : null);
    setResolvedAddress(store?.resolvedAddress || "");
    setIsEditing(!store);
    setError("");
  }, [store]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = address.trim();
    if (!trimmed) {
      setError("Please enter your store address.");
      return;
    }

    setError("");
    try {
      await onSaveAddress({
        address: trimmed,
        ...(coords ? { lat: coords.lat, lng: coords.lng, resolvedAddress } : {})
      });
      setIsEditing(false);
    } catch (err) {
      setError(err.message || "Could not save store address.");
    }
  }

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Store Address</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Saved in the database as your pickup point to calculate road distance and delivery charges.
          </p>
        </div>

        {/* Optional Surge / Peak Hour (+20%) toggle */}
        <label className="inline-flex cursor-pointer items-center gap-2.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={surgeEnabled}
            disabled={isSaving}
            onChange={(e) => onToggleSurge(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Surge / Peak Hour (+20%)</span>
        </label>
      </div>

      {isEditing ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
          <LocationPicker
            id="store-address-input"
            address={address}
            coords={coords}
            resolvedAddress={resolvedAddress}
            pinLabel="Store"
            placeholder="e.g. Main Road, Sarapaka, Telangana"
            disabled={isSaving}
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

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSaving ? "Saving..." : store ? "Save" : "Save Store Address"}
            </button>
            {store && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setAddress(store.address);
                  setCoords({ lat: store.lat, lng: store.lng });
                  setResolvedAddress(store.resolvedAddress || "");
                  setError("");
                  setIsEditing(false);
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">{store.address}</p>
            {store.resolvedAddress && store.resolvedAddress !== store.address && (
              <p className="mt-0.5 text-xs text-slate-600">
                Matched: {store.resolvedAddress}
              </p>
            )}
            <p className="mt-0.5 text-xs text-slate-600">
              Coordinates: {Number(store.lat).toFixed(4)}, {Number(store.lng).toFixed(4)}{" "}
              <a
                href={`https://www.openstreetmap.org/?mlat=${store.lat}&mlon=${store.lng}#map=16/${store.lat}/${store.lng}`}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-indigo-600 underline hover:text-indigo-800"
              >
                View on Map ↗
              </a>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAddress(store.address);
              setCoords({ lat: store.lat, lng: store.lng });
              setResolvedAddress(store.resolvedAddress || "");
              setError("");
              setIsEditing(true);
            }}
            className="self-start rounded-xl bg-amber-100 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-200 sm:self-auto"
          >
            Edit
          </button>
        </div>
      )}

      {!store && (
        <p className="mt-3 text-sm font-medium text-amber-700">
          Please set your store address first.
        </p>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
    </section>
  );
}
