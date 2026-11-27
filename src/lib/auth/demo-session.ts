import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { AuthorizedStaff } from "@/lib/auth/staff";

export const DEMO_SELLER_EMAIL = "seller@kbm.local";
const demoSellerPassword = "KBM@Demo2026";
const demoSessionLifetimeSeconds = 8 * 60 * 60;
const demoSessionPrefix = "kbm-demo-v1";

function isDemoModeEnabled() {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.KBM_DEMO_MODE === "true"
  );
}

type DemoSessionPayload = {
  email: string;
  role: "seller";
  fullName: string;
  issuedAt: number;
  expiresAt: number;
};

type DemoSessionGlobal = typeof globalThis & {
  __kbmLocalDemoSessionKey?: string;
};

function getSigningKey() {
  const configuredKey = process.env.KBM_DEMO_SESSION_SECRET;

  if (configuredKey && configuredKey.length >= 32) {
    return configuredKey;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "KBM_DEMO_SESSION_SECRET must be configured in production.",
    );
  }

  const runtime = globalThis as DemoSessionGlobal;

  runtime.__kbmLocalDemoSessionKey ??=
    randomBytes(32).toString("base64url");

  return runtime.__kbmLocalDemoSessionKey;
}

export function isDemoSellerCredentials(email: unknown, password: unknown) {
  if (typeof email !== "string" || typeof password !== "string") return false;
  if (email.trim().toLowerCase() !== DEMO_SELLER_EMAIL) return false;

  const supplied = Buffer.from(password);
  const expected = Buffer.from(demoSellerPassword);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function createDevelopmentDemoSession() {
  if (!isDemoModeEnabled()) {
  throw new Error("Demo seller sessions are disabled.");
}

  const now = Math.floor(Date.now() / 1000);
  const payload: DemoSessionPayload = {
    email: DEMO_SELLER_EMAIL,
    role: "seller",
    fullName: "KBM Demo Seller",
    issuedAt: now,
    expiresAt: now + demoSessionLifetimeSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", getSigningKey())
    .update(`${demoSessionPrefix}.${encodedPayload}`)
    .digest("base64url");

  return {
    value: `${demoSessionPrefix}.${encodedPayload}.${signature}`,
    maxAge: demoSessionLifetimeSeconds,
  };
}

export function getDevelopmentDemoStaff(sessionValue: string): AuthorizedStaff | null {
  if (!isDemoModeEnabled()) return null;

  const [prefix, encodedPayload, suppliedSignature, extra] = sessionValue.split(".");
  if (
    prefix !== demoSessionPrefix ||
    !encodedPayload ||
    !suppliedSignature ||
    extra !== undefined
  ) {
    return null;
  }

  const expectedSignature = createHmac("sha256", getSigningKey())
    .update(`${demoSessionPrefix}.${encodedPayload}`)
    .digest();
  let actualSignature: Buffer;
  try {
    actualSignature = Buffer.from(suppliedSignature, "base64url");
  } catch {
    return null;
  }
  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<DemoSessionPayload>;
    if (
      payload.email !== DEMO_SELLER_EMAIL ||
      payload.role !== "seller" ||
      typeof payload.expiresAt !== "number" ||
      payload.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      uid: "local-demo-seller",
      email: DEMO_SELLER_EMAIL,
      role: "seller",
      fullName: "KBM Demo Seller",
    };
  } catch {
    return null;
  }
}

export function isDevelopmentDemoStaff(staff: AuthorizedStaff) {
  return (
    isDemoModeEnabled() &&
    staff.uid === "local-demo-seller" &&
    staff.email === DEMO_SELLER_EMAIL &&
    staff.role === "seller"
  );
}
