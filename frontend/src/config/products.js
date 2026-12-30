/**
 * Meghana Pharmacy — Medicine & Medical Product Inventory
 * Details transcribed directly from uploaded product packaging photos.
 */
export const PRODUCTS = [
  {
    id: "veinflux-a2e",
    name: "VEINFLUX A2E",
    subtitle: "5-Layer Compression Bandage System (Set of 5 with Biodegradable Bag)",
    category: "Wound Care & Compression",
    brand: "Aarux Pharmaceuticals Pvt. Ltd.",
    packSize: "5N (1 Kit)",
    mrp: 1405,
    mrpNote: "Incl. of all taxes",
    mfgLicNo: "MFG/MD/2023/000294",
    batchNo: "AP5LCB002",
    mfgDate: "09/2025",
    expDate: "08/2029",
    badge: "Medical Guidance",
    prescriptionRequired: false,
    description:
      "5-layer advanced bandage kit (Orthopaedic Bandage, Plain Stockinette, Conforming Bandage, Compression Bandage, and Non-Woven Cohesive Bandage) designed for chronic diabetic foot ulcers, venous ulcers, lymphatic disorders, and post-surgical edema management.",
    caution: "Single-use only. Use under the guidance of a registered medical practitioner.",
    image: "/images/products/veinflux-a2e.jpg"
  },
  {
    id: "quorogel",
    name: "QuoroGel",
    subtitle: "Natural Bovine Collagen Nano-Silver Gel (Enriched with Vitamin C)",
    category: "Topical Gels & Wound Care",
    brand: "Docuses Healthcare India Pvt. Ltd.",
    packSize: "30 g",
    mrp: 795,
    mrpNote: "₹26.50 / g (incl. of all taxes)",
    mfgLicNo: "M7/C/UA/2013",
    batchNo: "B25G01",
    mfgDate: "07/2025",
    expDate: "36 months from Mfg. Date",
    badge: "Wound Care",
    prescriptionRequired: false,
    description:
      "Natural bovine collagen nano-silver topical gel enriched with Vitamin C. Manufactured by Nature's Sparsh Herbal Cosmetics, Haridwar, Uttarakhand.",
    caution: "Store in a cool, dry place. Use as directed by your healthcare professional.",
    image: "/images/products/quorogel.jpg"
  },
  {
    id: "hi-grip-vc-soft",
    name: "HI-GRIP VC Soft",
    subtitle: "Advanced Compression Bandage with Pocket & Velcro Closure",
    category: "Wound Care & Compression",
    brand: "OUTCARE",
    packSize: "1 Unit (15 cm × 4 m)",
    mrp: 843,
    mrpNote: "Incl. of all taxes",
    mfgLicNo: "MFG/MD/2023/000647",
    batchNo: "VC1540926",
    mfgDate: "09-2026",
    expDate: "5 years from Date of Mfg.",
    badge: "Medical Device",
    prescriptionRequired: false,
    description:
      "Soft advanced compression bandage (15 cm width × 4 m stretched length) featuring an integrated pocket and velcro closure for secure compression support.",
    caution: "Use under medical advice where compression therapy is indicated.",
    image: "/images/products/hi-grip-vc.jpg"
  },
  {
    id: "deksel-nano-syrup",
    name: "Deksel Nano Syrup",
    subtitle: "Vitamin D3 Oral Liquid — 60,000 IU (Sugar Free)",
    category: "Vitamins & Supplements",
    brand: "Pulse",
    packSize: "5 × 5 ml Bottles (Carton)",
    mrp: 520.75,
    mrpNote: "Per carton of 5 bottles (incl. of all taxes)",
    mfgLicNo: "86/UA/SC/P-2007",
    batchNo: "DEK2 156D",
    mfgDate: "SEP.26",
    expDate: "AUG.28",
    badge: "Vitamin D3",
    prescriptionRequired: false,
    description:
      "Sugar-free Vitamin D3 (60,000 IU) nano-syrup oral liquid supplied in a carton of 5 × 5 ml bottles.",
    caution: "Take strictly as directed by a physician.",
    image: "/images/products/deksel-nano-syrup.jpg"
  },
  {
    id: "adgaba-gel",
    name: "AdGaba Gel",
    subtitle: "Lidocaine HCl & Gabapentin Gel",
    category: "Topical Gels & Wound Care",
    brand: "Bion Therapeutics India Pvt. Ltd.",
    packSize: "30 g",
    mrp: 284,
    mrpNote: "Incl. of all taxes",
    mfgLicNo: "76/UA/2006",
    batchNo: "I-807",
    mfgDate: "SEP.2026",
    expDate: "FEB.2028",
    badge: "Rx Required",
    prescriptionRequired: true,
    description:
      "Topical Lidocaine HCl and Gabapentin gel for external use only. Manufactured in India by Cotec Healthcare Limited, Roorkee, Uttarakhand.",
    caution: "For external use only. Protect from light. Valid prescription required before dispatch.",
    image: "/images/products/adgaba-gel.jpg"
  },
  {
    id: "hylcoba-plus-inj",
    name: "Hylcoba Plus Injection",
    subtitle: "Mecobalamin, Folic Acid & Niacinamide Injection (PFS)",
    category: "Injections (Rx)",
    brand: "axenic HEALTHCARE",
    packSize: "1 ml Pre-Filled Syringe (PFS)",
    mrp: null,
    mrpNote: "Confirm current MRP at order inquiry",
    mfgLicNo: null,
    batchNo: null,
    mfgDate: null,
    expDate: null,
    badge: "Rx Required",
    prescriptionRequired: true,
    description:
      "Mecobalamin, Folic Acid & Niacinamide injection supplied as a 1 ml pre-filled syringe (PFS) for IM and IV use only.",
    caution:
      "For IM and IV use only. Valid prescription required; must be administered by a qualified medical professional.",
    image: "/images/products/hylcoba-plus-inj.jpg"
  }
];

export const PRODUCT_CATEGORIES = [
  "All",
  ...Array.from(new Set(PRODUCTS.map((p) => p.category)))
];
