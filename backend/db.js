const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// Persist store info, surge toggle, and customer records in a simple JSON file
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const LEGACY_CUSTOMERS_FILE = path.join(DATA_DIR, "customers.json");

// Preload ONE dummy customer as requested
const INITIAL_DB = {
  store: null,
  surgeEnabled: false,
  customers: [
    {
      id: "cust_gokul_1",
      name: "Gokul",
      phone: "6304554987",
      address: "Bhadrachalam",
      lat: null,
      lng: null,
      distanceKm: null,
      deliveryCharge: null,
      productAmount: null,
      billedDeliveryCharge: null,
      totalAmount: null,
      paymentLinkId: null,
      paymentLinkUrl: null,
      orderId: null,
      paymentId: null,
      paymentStatus: "Not Paid",
      paidAt: null,
      status: "Pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ]
};

/**
 * Ensures data/db.json exists. Migrates legacy customers.json if present.
 */
function ensureDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    let seed = JSON.parse(JSON.stringify(INITIAL_DB));

    if (fs.existsSync(LEGACY_CUSTOMERS_FILE)) {
      try {
        const legacy = JSON.parse(fs.readFileSync(LEGACY_CUSTOMERS_FILE, "utf8"));
        if (Array.isArray(legacy) && legacy.length > 0) {
          seed.customers = legacy.map((c) => ({
            lat: null,
            lng: null,
            distanceKm: null,
            deliveryCharge: c.amount ?? null,
            ...c
          }));
        }
      } catch {
        // Fall back to default seed if legacy file cannot be parsed
      }
    }

    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf8");
  }
}

function readDb() {
  ensureDatabase();
  const raw = fs.readFileSync(DB_FILE, "utf8").trim();
  if (!raw) {
    return JSON.parse(JSON.stringify(INITIAL_DB));
  }
  return JSON.parse(raw);
}

function writeDb(data) {
  ensureDatabase();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

function getStore() {
  return readDb().store;
}

function saveStore(store) {
  const db = readDb();
  db.store = store;
  writeDb(db);
  return db.store;
}

function getSurgeEnabled() {
  return Boolean(readDb().surgeEnabled);
}

function setSurgeEnabled(enabled) {
  const db = readDb();
  db.surgeEnabled = Boolean(enabled);
  writeDb(db);
  return db.surgeEnabled;
}

function getAllCustomers() {
  return readDb().customers;
}

function getCustomerById(id) {
  return readDb().customers.find((customer) => customer.id === id) || null;
}

function createCustomer({
  name,
  phone,
  address,
  resolvedAddress = null,
  lat = null,
  lng = null,
  distanceKm = null
}) {
  const db = readDb();
  const now = new Date().toISOString();

  const newCustomer = {
    id: `cust_${crypto.randomUUID().slice(0, 8)}`,
    name,
    phone,
    address,
    resolvedAddress,
    lat,
    lng,
    distanceKm,
    deliveryCharge: null,
    productAmount: null,
    billedDeliveryCharge: null,
    totalAmount: null,
    paymentLinkId: null,
    paymentLinkUrl: null,
    orderId: null,
    paymentId: null,
    paymentStatus: "Not Paid",
    paidAt: null,
    status: "Pending",
    createdAt: now,
    updatedAt: now
  };

  db.customers.push(newCustomer);
  writeDb(db);
  return newCustomer;
}

function updateCustomer(id, updates) {
  const db = readDb();
  const index = db.customers.findIndex((customer) => customer.id === id);
  if (index === -1) return null;

  db.customers[index] = {
    ...db.customers[index],
    ...updates,
    updatedAt: new Date().toISOString()
  };

  writeDb(db);
  return db.customers[index];
}

function replaceAllCustomers(customers) {
  const db = readDb();
  db.customers = customers;
  writeDb(db);
  return db.customers;
}

function deleteCustomer(id) {
  const db = readDb();
  const index = db.customers.findIndex((customer) => customer.id === id);
  if (index === -1) return false;

  db.customers.splice(index, 1);
  writeDb(db);
  return true;
}

module.exports = {
  DB_FILE,
  getStore,
  saveStore,
  getSurgeEnabled,
  setSurgeEnabled,
  getAllCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  replaceAllCustomers,
  deleteCustomer
};
