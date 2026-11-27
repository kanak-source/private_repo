import "server-only";

import fs from "node:fs";
import path from "node:path";
import type { SellerRegistration } from "@/lib/seller/types";

const DATA_FILE = path.join(
  process.cwd(),
  "data",
  "demo-registrations.json",
);

type DemoRegistrationGlobal = typeof globalThis & {
  __kbmVercelDemoRegistrations?: SellerRegistration[];
};

function isVercelDemoMode() {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.KBM_DEMO_MODE === "true"
  );
}

function ensureDemoMode() {
  if (
    process.env.NODE_ENV !== "development" &&
    !isVercelDemoMode()
  ) {
    throw new Error("KBM demo mode is disabled.");
  }
}

function getDefaultRegistrations(): SellerRegistration[] {
  const now = Date.now();

  return [
    {
      id: "demo-reg-001",
      name: "Demo Customer One",
      phone: "9000000001",
      customer_type: "regular",
      purchase_amount: 12_500,
      whatsapp_consent: true,
      source: "demo",
      created_at: new Date(now - 5 * 60_000).toISOString(),
      seller_status: "pending",
      amount_status: "pending",
      bill_status: "not_generated",
      coupon_status: "pending",
      seller_notification_status: "unread",
    },
    {
      id: "demo-reg-002",
      name: "Demo Customer Two",
      phone: "9000000002",
      customer_type: "first_time",
      purchase_amount: 4_250,
      whatsapp_consent: false,
      source: "demo",
      created_at: new Date(
        now - 2 * 60 * 60_000,
      ).toISOString(),
      seller_status: "pending",
      amount_status: "pending",
      bill_status: "not_generated",
      coupon_status: "pending",
      seller_notification_status: "unread",
    },
    {
      id: "demo-reg-003",
      name: "Demo Customer Three",
      phone: "9000000003",
      customer_type: "contractor",
      purchase_amount: 52_000,
      whatsapp_consent: true,
      source: "demo",
      created_at: new Date(
        now - 24 * 60 * 60_000,
      ).toISOString(),
      seller_status: "pending",
      amount_status: "pending",
      bill_status: "not_generated",
      coupon_status: "pending",
      seller_notification_status: "unread",
    },
  ];
}

function getVercelMemoryStore(): SellerRegistration[] {
  const runtime = globalThis as DemoRegistrationGlobal;

  if (!runtime.__kbmVercelDemoRegistrations) {
    runtime.__kbmVercelDemoRegistrations =
      getDefaultRegistrations();
  }

  return runtime.__kbmVercelDemoRegistrations;
}

function writeStore(
  registrations: SellerRegistration[],
) {
  ensureDemoMode();

  // Vercel serverless filesystem is not used for persistence.
  if (isVercelDemoMode()) {
    const runtime = globalThis as DemoRegistrationGlobal;
    runtime.__kbmVercelDemoRegistrations = registrations;
    return;
  }

  const directory = path.dirname(DATA_FILE);

  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, {
      recursive: true,
    });
  }

  fs.writeFileSync(
    DATA_FILE,
    JSON.stringify(registrations, null, 2),
    "utf8",
  );
}

function getStore(): SellerRegistration[] {
  ensureDemoMode();

  if (isVercelDemoMode()) {
    return getVercelMemoryStore();
  }

  try {
    if (!fs.existsSync(DATA_FILE)) {
      const defaults =
        getDefaultRegistrations();

      writeStore(defaults);

      return defaults;
    }

    const raw = fs
      .readFileSync(DATA_FILE, "utf8")
      .trim();

    if (!raw) {
      const defaults =
        getDefaultRegistrations();

      writeStore(defaults);

      return defaults;
    }

    const parsed: unknown =
      JSON.parse(raw);

    if (
      !Array.isArray(parsed) ||
      parsed.length === 0
    ) {
      const defaults =
        getDefaultRegistrations();

      writeStore(defaults);

      return defaults;
    }

    return parsed as SellerRegistration[];
  } catch (error) {
    console.error(
      "Could not read demo registration data:",
      error,
    );

    const defaults =
      getDefaultRegistrations();

    writeStore(defaults);

    return defaults;
  }
}

export function getDemoSellerRegistrations() {
  return getStore()
    .slice()
    .sort(
      (a, b) =>
        Date.parse(b.created_at || "") -
        Date.parse(a.created_at || ""),
    );
}

export function getDemoSellerRegistration(
  registrationId: string,
) {
  return (
    getStore().find(
      (registration) =>
        registration.id === registrationId,
    ) ?? null
  );
}

export function markDemoSellerRegistrationRead(
  registrationId: string,
) {
  const store = getStore();

  const registration = store.find(
    (item) =>
      item.id === registrationId,
  );

  if (!registration) {
    return false;
  }

  registration.seller_notification_status =
    "read";

  registration.updated_at =
    new Date().toISOString();

  writeStore(store);

  return true;
}

export function verifyDemoSellerRegistration(
  registrationId: string,
  data: {
    verified_items: {
      id: string;
      product_name: string;
      quantity: number;
      unit_price: number;
      line_total: number;
    }[];
    verified_purchase_amount: number;
    confirmed_coupon_value: number;
  },
) {
  const store = getStore();

  const registration = store.find(
    (item) =>
      item.id === registrationId,
  );

  if (!registration) {
    return null;
  }

  const now =
    new Date().toISOString();

  registration.verified_items =
    data.verified_items;

  registration.verified_purchase_amount =
    data.verified_purchase_amount;

  registration.confirmed_coupon_value =
    data.confirmed_coupon_value;

  registration.seller_status =
    "verified";

  registration.amount_status =
    "verified";

  registration.coupon_status =
    data.confirmed_coupon_value > 0
      ? "approved"
      : "no_reward";

  registration.verified_at = now;
  registration.updated_at = now;

  writeStore(store);

  return registration;
}

export function rejectDemoSellerRegistration(
  registrationId: string,
  data: {
    rejection_reason: string;
    seller_note?: string;
  },
) {
  const store = getStore();

  const registration = store.find(
    (item) =>
      item.id === registrationId,
  );

  if (!registration) {
    return null;
  }

  const now =
    new Date().toISOString();

  registration.seller_status =
    "rejected";

  registration.amount_status =
    "rejected";

  registration.coupon_status =
    "rejected";

  registration.rejection_reason =
    data.rejection_reason;

  registration.seller_note =
    data.seller_note || null;

  registration.rejected_at = now;
  registration.updated_at = now;

  writeStore(store);

  return registration;
}

export function generateDemoSellerBill(
  registrationId: string,
) {
  const store = getStore();

  const registration = store.find(
    (item) =>
      item.id === registrationId,
  );

  if (!registration) {
    return null;
  }

  if (
    registration.seller_status !==
      "verified" ||
    registration.amount_status !==
      "verified" ||
    !registration.verified_purchase_amount
  ) {
    return null;
  }

  const now = new Date();

  const datePart = [
    now.getFullYear(),
    String(
      now.getMonth() + 1,
    ).padStart(2, "0"),
    String(
      now.getDate(),
    ).padStart(2, "0"),
  ].join("");

  const shortReference =
    registration.id
      .replace(
        /[^a-zA-Z0-9]/g,
        "",
      )
      .slice(-6)
      .toUpperCase();

  const billNumber =
    registration.bill_number ||
    `KBM-${datePart}-${shortReference}`;

  registration.bill_number =
    billNumber;

  registration.bill_status =
    "generated";

  registration.bill_generated_at =
    registration.bill_generated_at ||
    now.toISOString();

  registration.bill_file_name =
    `${billNumber}.pdf`;

  registration.updated_at =
    now.toISOString();

  writeStore(store);

  return registration;
}

export function markDemoSellerBillSent(
  registrationId: string,
) {
  const store = getStore();

  const registration = store.find(
    (item) =>
      item.id === registrationId,
  );

  if (!registration) {
    return null;
  }

  if (
    registration.bill_status !==
      "generated" &&
    registration.bill_status !==
      "sent"
  ) {
    return null;
  }

  const now =
    new Date().toISOString();

  registration.bill_status = "sent";
  registration.bill_sent_at = now;
  registration.updated_at = now;

  writeStore(store);

  return registration;
}

export function createDemoSellerRegistration(
  data: {
    name: string;
    phone: string;
    customer_type: string;
    purchase_amount: number;
    whatsapp_consent: boolean;
    source: string;
  },
) {
  const store = getStore();

  const now =
    new Date().toISOString();

  const registration: SellerRegistration = {
    id: `local-reg-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`,

    name: data.name,
    phone: data.phone,
    customer_type:
      data.customer_type,

    purchase_amount:
      data.purchase_amount,

    whatsapp_consent:
      data.whatsapp_consent,

    source: data.source,

    created_at: now,
    updated_at: now,

    amount_status: "pending",
    seller_status: "pending",
    bill_status: "not_generated",
    coupon_status: "pending",

    seller_notification_status:
      "unread",
  };

  store.push(registration);

  writeStore(store);

  return registration;
}