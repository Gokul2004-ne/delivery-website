/**
 * Public business contact & delivery pricing details.
 * Update these values in one place whenever your business info changes.
 */
export const BUSINESS_INFO = {
  name: "Meghana Pharmacy",
  phone: "+91 9989402587",
  phoneHref: "tel:+919989402587",
  email: "gokulnekkanti04@gmail.com",
  emailHref: "mailto:gokulnekkanti04@gmail.com",
  address:
    "Oyster Uptown Building, opposite Krishe Sapphire Building (near Durgam Cheruvu Metro Station, Pillar No. 1748/1749), Madhapur, Hyderabad, Telangana 500081",
  serviceArea: "Hyderabad (within 25 km road distance of Madhapur store)",
  deliveryPricing: {
    baseFee: 30,
    baseDistanceKm: 2,
    perKmRate: 10,
    minCharge: 30,
    maxDistanceKm: 25,
    surgePercent: 20
  }
};
