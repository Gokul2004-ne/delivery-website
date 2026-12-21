/**
 * Distance & Geocoding Service
 * ----------------------------
 * Uses OpenStreetMap Nominatim (geocoding + suggestions + reverse geocoding)
 * and OSRM (driving road distance in km), both free with no API key.
 *
 * Kept in a single service file so it can be swapped for Google Maps Distance
 * Matrix API later without modifying Express route handlers.
 */

const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse";
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";
const USER_AGENT =
  process.env.NOMINATIM_USER_AGENT ||
  "DeliveryDashboardApp/1.0 (https://github.com/Gokul2004-ne/delivery-website)";

// Simple queue to guarantee Nominatim requests stay under 1 request per second
let nominatimQueue = Promise.resolve();
let lastNominatimCallAt = 0;

function enqueueNominatim(task) {
  const run = nominatimQueue.then(async () => {
    const elapsed = Date.now() - lastNominatimCallAt;
    if (elapsed < 1100) {
      await new Promise((resolve) => setTimeout(resolve, 1100 - elapsed));
    }
    lastNominatimCallAt = Date.now();
    return task();
  });

  // Keep the queue alive even if a single request fails
  nominatimQueue = run.catch(() => {});
  return run;
}

/**
 * Checks if the input string is already "lat, lng" coordinates (e.g. from Google Maps).
 */
function parseCoordinates(input) {
  if (typeof input !== "string") return null;
  const match = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(input);
  if (!match) return null;

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/**
 * Builds simplified fallback queries when a detailed Indian address
 * (containing H.No / Flat / Plot / Shop prefixes) returns no exact match.
 */
function buildFallbackQueries(address) {
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const variants = [address.trim()];

  // Strip common building/house/shop prefixes from the first segment
  if (parts.length > 1) {
    const cleanedFirst = parts[0]
      .replace(/^(h\.?\s*no\.?|house\s*no\.?|flat|plot|door\s*no\.?|shop\s*no\.?|d\.?\s*no\.?)\s*[:#-]?\s*[\w/-]+\s*/i, "")
      .trim();
    if (cleanedFirst && cleanedFirst !== parts[0]) {
      variants.push([cleanedFirst, ...parts.slice(1)].join(", "));
    }

    // Progressively drop leading unknown house/colony/street segments while keeping at least 2 parts (e.g. City, State)
    for (let i = 1; i <= parts.length - 2; i += 1) {
      variants.push(parts.slice(i).join(", "));
    }
  }

  return [...new Set(variants.filter((v) => v.length >= 2))];
}

/**
 * Queries Nominatim search API once (rate-limited).
 */
async function queryNominatim(query, { countryCodes = "in", limit = 5, nearCoords = null } = {}) {
  return enqueueNominatim(async () => {
    const params = new URLSearchParams({
      format: "json",
      addressdetails: "1",
      limit: String(limit),
      q: query
    });

    if (countryCodes) {
      params.set("countrycodes", countryCodes);
    }

    // Bias results toward the store's region without strictly locking out outside matches
    if (nearCoords && Number.isFinite(nearCoords.lat) && Number.isFinite(nearCoords.lng)) {
      const delta = 0.35;
      params.set(
        "viewbox",
        `${nearCoords.lng - delta},${nearCoords.lat + delta},${nearCoords.lng + delta},${nearCoords.lat - delta}`
      );
      params.set("bounded", "0");
    }

    const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      const err = new Error(`Geocoding service error (status ${response.status}).`);
      err.statusCode = 502;
      throw err;
    }

    const results = await response.json();
    if (!Array.isArray(results)) return [];

    return results.map((item) => ({
      lat: Number(item.lat),
      lng: Number(item.lon),
      displayName: item.display_name
    }));
  });
}

/**
 * Reverse geocodes { lat, lng } into a human-readable address label.
 */
async function reverseGeocode(lat, lng) {
  return enqueueNominatim(async () => {
    const params = new URLSearchParams({
      format: "json",
      lat: String(lat),
      lon: String(lng),
      addressdetails: "1"
    });

    const response = await fetch(`${NOMINATIM_REVERSE_URL}?${params.toString()}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      const err = new Error(`Reverse geocoding error (status ${response.status}).`);
      err.statusCode = 502;
      throw err;
    }

    const data = await response.json();
    return {
      lat: Number(lat),
      lng: Number(lng),
      displayName: data?.display_name || `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`
    };
  });
}

/**
 * Returns up to 5 address suggestions so the user can pick the exact match.
 */
async function searchAddressSuggestions(query, nearCoords = null) {
  const cleanQuery = typeof query === "string" ? query.trim() : "";
  if (cleanQuery.length < 2) return [];

  const coords = parseCoordinates(cleanQuery);
  if (coords) {
    const reversed = await reverseGeocode(coords.lat, coords.lng);
    return [reversed];
  }

  let matches = await queryNominatim(cleanQuery, {
    countryCodes: "in",
    limit: 5,
    nearCoords
  });

  // Fallback without country bias only if India search returned nothing
  if (matches.length === 0) {
    matches = await queryNominatim(cleanQuery, {
      countryCodes: "",
      limit: 5,
      nearCoords
    });
  }

  return matches;
}

/**
 * Converts a street/city address into { lat, lng, displayName }.
 * Supports direct "lat, lng" input and smart fallbacks for detailed Indian addresses.
 */
async function geocodeAddress(address, nearCoords = null) {
  const cleanAddress = typeof address === "string" ? address.trim() : "";
  if (!cleanAddress) {
    const err = new Error("Address is required for geocoding.");
    err.statusCode = 400;
    throw err;
  }

  const coords = parseCoordinates(cleanAddress);
  if (coords) {
    return reverseGeocode(coords.lat, coords.lng);
  }

  const variants = buildFallbackQueries(cleanAddress);
  for (const variant of variants) {
    const matches = await queryNominatim(variant, {
      countryCodes: "in",
      limit: 5,
      nearCoords
    });
    if (matches.length > 0) {
      return matches[0];
    }
  }

  // Final fallback without country restriction
  const globalMatches = await queryNominatim(cleanAddress, {
    countryCodes: "",
    limit: 3,
    nearCoords
  });
  if (globalMatches.length > 0) {
    return globalMatches[0];
  }

  const err = new Error(
    `Could not find address "${cleanAddress}". Pick a suggestion, paste "lat, lng", or drop a pin on the map.`
  );
  err.statusCode = 400;
  throw err;
}

/**
 * Calculates driving road distance (in km, rounded to 1 decimal) using OSRM.
 */
async function getRoadDistanceKm(origin, destination) {
  if (!origin || !destination) {
    return null;
  }

  const url = `${OSRM_URL}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=false`;
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT
    }
  });

  if (!response.ok) {
    const err = new Error(`Routing service error (status ${response.status}).`);
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  if (data.code !== "Ok" || !Array.isArray(data.routes) || data.routes.length === 0) {
    const err = new Error("Could not calculate road distance between store and customer.");
    err.statusCode = 400;
    throw err;
  }

  return Number((data.routes[0].distance / 1000).toFixed(1));
}

module.exports = {
  geocodeAddress,
  reverseGeocode,
  searchAddressSuggestions,
  getRoadDistanceKm
};
