import "server-only";

import fs from "node:fs";
import path from "node:path";

export type SellerCouponRule = {
  id: string;
  name: string;
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

const DATA_FILE = path.join(
  process.cwd(),
  "data",
  "demo-coupons.json",
);

type DemoCouponGlobal = typeof globalThis & {
  __kbmVercelDemoCouponRules?: SellerCouponRule[];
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

function getDefaultCouponRules(): SellerCouponRule[] {
  const now = new Date().toISOString();

  return [
    {
      id: "coupon-001",
      name: "KBM Starter Reward",
      minAmount: 1,
      maxAmountExclusive: 5_000,
      rewardAmount: 100,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "coupon-002",
      name: "KBM Bronze Reward",
      minAmount: 5_000,
      maxAmountExclusive: 10_000,
      rewardAmount: 250,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "coupon-003",
      name: "KBM Silver Reward",
      minAmount: 10_000,
      maxAmountExclusive: 25_000,
      rewardAmount: 500,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "coupon-004",
      name: "KBM Gold Reward",
      minAmount: 25_000,
      maxAmountExclusive: 50_000,
      rewardAmount: 1_000,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "coupon-005",
      name: "KBM Premium Reward",
      minAmount: 50_000,
      maxAmountExclusive: null,
      rewardAmount: 2_000,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function getVercelMemoryStore(): SellerCouponRule[] {
  const runtime = globalThis as DemoCouponGlobal;

  if (!runtime.__kbmVercelDemoCouponRules) {
    runtime.__kbmVercelDemoCouponRules =
      getDefaultCouponRules();
  }

  return runtime.__kbmVercelDemoCouponRules;
}

function writeCouponStore(
  rules: SellerCouponRule[],
) {
  ensureDemoMode();

  // On Vercel demo mode, keep data in memory.
  // Do not attempt persistent filesystem writes.
  if (isVercelDemoMode()) {
    const runtime = globalThis as DemoCouponGlobal;
    runtime.__kbmVercelDemoCouponRules = rules;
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
    JSON.stringify(rules, null, 2),
    "utf8",
  );
}

function getCouponStore(): SellerCouponRule[] {
  ensureDemoMode();

  if (isVercelDemoMode()) {
    return getVercelMemoryStore();
  }

  try {
    if (!fs.existsSync(DATA_FILE)) {
      const defaults = getDefaultCouponRules();
      writeCouponStore(defaults);
      return defaults;
    }

    const raw = fs
      .readFileSync(DATA_FILE, "utf8")
      .trim();

    if (!raw) {
      const defaults = getDefaultCouponRules();
      writeCouponStore(defaults);
      return defaults;
    }

    const parsed: unknown = JSON.parse(raw);

    if (
      !Array.isArray(parsed) ||
      parsed.length === 0
    ) {
      const defaults = getDefaultCouponRules();
      writeCouponStore(defaults);
      return defaults;
    }

    return parsed as SellerCouponRule[];
  } catch (error) {
    console.error(
      "Could not read demo coupon data:",
      error,
    );

    const defaults = getDefaultCouponRules();
    writeCouponStore(defaults);

    return defaults;
  }
}

export function getDemoCouponRules() {
  return getCouponStore()
    .slice()
    .sort(
      (a, b) =>
        a.minAmount - b.minAmount,
    );
}

export function createDemoCouponRule(data: {
  name: string;
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
}) {
  const store = getCouponStore();
  const now = new Date().toISOString();

  const rule: SellerCouponRule = {
    id: `coupon-${Date.now()}`,
    name: data.name,
    minAmount: data.minAmount,
    maxAmountExclusive:
      data.maxAmountExclusive,
    rewardAmount: data.rewardAmount,
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  store.push(rule);
  writeCouponStore(store);

  return rule;
}

export function updateDemoCouponRule(
  id: string,
  data: {
    name: string;
    minAmount: number;
    maxAmountExclusive: number | null;
    rewardAmount: number;
    active: boolean;
  },
) {
  const store = getCouponStore();

  const rule = store.find(
    (item) => item.id === id,
  );

  if (!rule) {
    return null;
  }

  rule.name = data.name;
  rule.minAmount = data.minAmount;
  rule.maxAmountExclusive =
    data.maxAmountExclusive;
  rule.rewardAmount = data.rewardAmount;
  rule.active = data.active;
  rule.updatedAt =
    new Date().toISOString();

  writeCouponStore(store);

  return rule;
}

export function deleteDemoCouponRule(
  id: string,
) {
  const store = getCouponStore();

  const index = store.findIndex(
    (item) => item.id === id,
  );

  if (index === -1) {
    return false;
  }

  store.splice(index, 1);

  writeCouponStore(store);

  return true;
}

export function getDemoEligibleCoupon(
  amount: number,
) {
  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return null;
  }

  return (
    getCouponStore().find(
      (rule) =>
        rule.active &&
        amount >= rule.minAmount &&
        (rule.maxAmountExclusive === null ||
          amount <
            rule.maxAmountExclusive),
    ) ?? null
  );
}