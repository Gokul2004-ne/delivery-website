/**
 * Easy-to-edit delivery pricing configuration (Zepto / Instamart / Rapido style).
 * Change these numbers to update delivery charges across the entire app.
 */
const PRICING_CONFIG = {
  baseFee: 30, // ₹30 covers the first 2 km
  baseDistanceKm: 2, // Distance included in the base fee
  perKmRate: 10, // ₹10 per km after the first 2 km
  minCharge: 30, // Minimum delivery charge in INR
  maxDistanceKm: 25, // Maximum allowed delivery distance in km
  surgePercent: 20 // Optional surge / peak-hour surcharge (+20%)
};

/**
 * Calculates the delivery fee breakdown from a road distance in km.
 *
 * Formula:
 *   charge = baseFee + max(0, distance - baseDistanceKm) * perKmRate
 *   rounded to the nearest rupee (with optional +20% surge).
 */
function calculateDeliveryFee(distanceKm, surgeEnabled = false) {
  if (distanceKm === null || distanceKm === undefined || Number.isNaN(Number(distanceKm))) {
    return null;
  }

  // Keep distance to 1 decimal place so displayed distance and fee always match
  const roundedDistance = Number(Number(distanceKm).toFixed(1));

  if (roundedDistance > PRICING_CONFIG.maxDistanceKm) {
    return {
      distanceKm: roundedDistance,
      outOfRange: true,
      maxDistanceKm: PRICING_CONFIG.maxDistanceKm,
      error: "Out of delivery range"
    };
  }

  const extraKm = Math.max(
    0,
    Number((roundedDistance - PRICING_CONFIG.baseDistanceKm).toFixed(1))
  );
  const extraDistanceCharge = Number((extraKm * PRICING_CONFIG.perKmRate).toFixed(2));
  const baseTotal = Math.max(
    PRICING_CONFIG.minCharge,
    PRICING_CONFIG.baseFee + extraDistanceCharge
  );
  const surgeCharge = surgeEnabled
    ? Number((baseTotal * (PRICING_CONFIG.surgePercent / 100)).toFixed(2))
    : 0;
  const total = Math.round(baseTotal + surgeCharge);

  return {
    distanceKm: roundedDistance,
    baseFee: PRICING_CONFIG.baseFee,
    baseDistanceKm: PRICING_CONFIG.baseDistanceKm,
    perKmRate: PRICING_CONFIG.perKmRate,
    extraKm,
    extraDistanceCharge: Math.round(extraDistanceCharge),
    surgeEnabled: Boolean(surgeEnabled),
    surgePercent: PRICING_CONFIG.surgePercent,
    surgeCharge: Math.round(surgeCharge),
    total,
    outOfRange: false
  };
}

module.exports = {
  PRICING_CONFIG,
  calculateDeliveryFee
};
