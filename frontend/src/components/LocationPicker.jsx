import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { reverseGeocodeCoords, searchAddresses } from "../api";

// Default map center (Bhadrachalam, Telangana) when no coordinates are selected yet
const DEFAULT_CENTER = { lat: 17.6688, lng: 80.894 };

function createPinIcon(color, label) {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <span style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);margin-bottom:2px;">${label}</span>
      <span style="width:14px;height:14px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0]
  });
}

/**
 * Reusable address + exact location picker:
 * 1. Type an address -> debounced/on-demand Nominatim suggestions
 * 2. "Use GPS" -> browser geolocation + reverse geocode
 * 3. "Pick on Map" -> interactive Leaflet OpenStreetMap pin (click or drag)
 */
export default function LocationPicker({
  id = "location-address",
  address,
  coords,
  resolvedAddress,
  storeCoords = null,
  pinLabel = "Location",
  placeholder = "Enter area, street, city, or lat, lng",
  disabled = false,
  multiline = false,
  onAddressTextChange,
  onLocationSelect
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [localError, setLocalError] = useState("");

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const pinMarkerRef = useRef(null);
  const storeMarkerRef = useRef(null);
  const skipNextAutoSearchRef = useRef(false);

  // Debounced autocomplete search when user types an address
  useEffect(() => {
    const q = (address || "").trim();
    if (skipNextAutoSearchRef.current) {
      skipNextAutoSearchRef.current = false;
      return;
    }
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const data = await searchAddresses(q);
        if (!cancelled) {
          setSuggestions(data.results || []);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 650);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [address]);

  // Initialize / update Leaflet interactive map when opened
  useEffect(() => {
    if (!showMap || !mapContainerRef.current) return;

    const initialCenter = coords || storeCoords || DEFAULT_CENTER;
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current).setView(
        [initialCenter.lat, initialCenter.lng],
        coords || storeCoords ? 14 : 12
      );

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(map);

      map.on("click", async (e) => {
        const { lat, lng } = e.latlng;
        await applyCoordinates(lat, lng);
      });

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Show reference Store marker when picking a customer delivery pin
    if (storeCoords && Number.isFinite(storeCoords.lat) && Number.isFinite(storeCoords.lng)) {
      if (storeMarkerRef.current) {
        storeMarkerRef.current.setLatLng([storeCoords.lat, storeCoords.lng]);
      } else {
        storeMarkerRef.current = L.marker([storeCoords.lat, storeCoords.lng], {
          icon: createPinIcon("#4f46e5", "Store"),
          interactive: false
        }).addTo(map);
      }
    }

    // Show or move the draggable target pin
    const target = coords || storeCoords || DEFAULT_CENTER;
    if (coords) {
      if (pinMarkerRef.current) {
        pinMarkerRef.current.setLatLng([coords.lat, coords.lng]);
      } else {
        const marker = L.marker([coords.lat, coords.lng], {
          draggable: true,
          icon: createPinIcon("#059669", pinLabel)
        }).addTo(map);

        marker.on("dragend", async () => {
          const pos = marker.getLatLng();
          await applyCoordinates(pos.lat, pos.lng);
        });
        pinMarkerRef.current = marker;
      }
      map.setView([coords.lat, coords.lng], Math.max(map.getZoom(), 14));
    } else if (!pinMarkerRef.current) {
      map.setView([target.lat, target.lng], 13);
    }

    setTimeout(() => map.invalidateSize(), 100);
  }, [showMap, coords, storeCoords, pinLabel]);

  // Clean up map instance when hidden or unmounted
  useEffect(() => {
    if (!showMap && mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
      pinMarkerRef.current = null;
      storeMarkerRef.current = null;
    }
  }, [showMap]);

  async function applyCoordinates(lat, lng) {
    setLocalError("");
    setIsLocating(true);
    try {
      const data = await reverseGeocodeCoords(lat, lng);
      const display = data.result?.displayName || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      skipNextAutoSearchRef.current = true;
      setSuggestions([]);
      onLocationSelect({
        address: address.trim() ? address : display,
        lat,
        lng,
        resolvedAddress: display
      });
    } catch {
      skipNextAutoSearchRef.current = true;
      onLocationSelect({
        address: address.trim() ? address : `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
        resolvedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      });
    } finally {
      setIsLocating(false);
    }
  }

  async function handleManualFind() {
    const q = (address || "").trim();
    if (q.length < 2) {
      setLocalError("Enter at least 2 characters to search.");
      return;
    }
    setLocalError("");
    setIsSearching(true);
    try {
      const data = await searchAddresses(q);
      const results = data.results || [];
      setSuggestions(results);
      if (results.length === 0) {
        setLocalError("No exact match found. Try a nearby landmark or click 'Pick on Map'.");
      }
    } catch (err) {
      setLocalError(err.message || "Search failed.");
    } finally {
      setIsSearching(false);
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setLocalError("Geolocation is not supported by this browser.");
      return;
    }
    setLocalError("");
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await applyCoordinates(pos.coords.latitude, pos.coords.longitude);
        setShowMap(true);
      },
      () => {
        setIsLocating(false);
        setLocalError("Location permission denied or unavailable. Try 'Pick on Map'.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handlePickSuggestion(item) {
    skipNextAutoSearchRef.current = true;
    setSuggestions([]);
    setLocalError("");
    onLocationSelect({
      address: item.displayName,
      lat: item.lat,
      lng: item.lng,
      resolvedAddress: item.displayName
    });
  }

  const InputTag = multiline ? "textarea" : "input";

  return (
    <div className="space-y-2">
      <div className="relative">
        <InputTag
          id={id}
          {...(multiline ? { rows: 2 } : { type: "text" })}
          value={address}
          disabled={disabled}
          onChange={(e) => {
            onAddressTextChange(e.target.value);
          }}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100"
        />

        {/* Suggestions Dropdown */}
        {suggestions.length > 0 && (
          <ul className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            {suggestions.map((item, idx) => (
              <li key={`${item.lat}-${item.lng}-${idx}`}>
                <button
                  type="button"
                  onClick={() => handlePickSuggestion(item)}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-indigo-50 hover:text-indigo-900"
                >
                  <div className="font-medium">{item.displayName}</div>
                  <div className="text-[11px] text-slate-400">
                    {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Location Accuracy Tools */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleManualFind}
          disabled={disabled || isSearching}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {isSearching ? "Searching..." : "Find Address"}
        </button>

        <button
          type="button"
          onClick={handleUseGps}
          disabled={disabled || isLocating}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {isLocating ? "Locating..." : "Use GPS"}
        </button>

        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          disabled={disabled}
          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
            showMap
              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {showMap ? "Hide Map" : "Pick on Map"}
        </button>
      </div>

      {/* Pinned Coordinates Indicator */}
      {coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng) ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
          <span className="font-semibold">Pinned:</span>{" "}
          {resolvedAddress || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}{" "}
          <span className="text-emerald-600">
            ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
          </span>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">
          Tip: Select a suggestion or use <strong>Pick on Map</strong> for exact pin accuracy.
        </p>
      )}

      {localError && <p className="text-xs font-medium text-rose-600">{localError}</p>}

      {/* Interactive OpenStreetMap Map */}
      {showMap && (
        <div className="overflow-hidden rounded-xl border border-slate-300">
          <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600">
            Click anywhere on the map (or drag the green pin) to set the exact {pinLabel.toLowerCase()} spot.
          </div>
          <div ref={mapContainerRef} className="h-60 w-full" />
        </div>
      )}
    </div>
  );
}
