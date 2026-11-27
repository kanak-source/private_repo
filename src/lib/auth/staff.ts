import "server-only";

import { cookies } from "next/headers";
import { getDevelopmentDemoStaff } from "@/lib/auth/demo-session";

export const STAFF_SESSION_COOKIE = "kbm_staff_session";

export type AuthorizedStaff = {
  uid: string;
  email: string;
  role: string;
  fullName: string;
};

const allowedRoles = new Set([
  "admin",
  "staff",
  "seller",
]);

export async function getAuthorizedStaff(): Promise<AuthorizedStaff | null> {
  try {
    const sessionCookie = (await cookies()).get(
      STAFF_SESSION_COOKIE,
    )?.value;

    if (!sessionCookie) {
      return null;
    }

    // Check demo session FIRST.
    // This avoids loading Firebase for the Vercel demo account.
    const demoStaff =
      getDevelopmentDemoStaff(sessionCookie);

    if (demoStaff) {
      return demoStaff;
    }

    // Firebase is loaded only when this is a real staff session.
    const { getFirebaseAuth, getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const claims =
      await getFirebaseAuth().verifySessionCookie(
        sessionCookie,
        true,
      );

    const email = claims.email?.toLowerCase();

    if (!email) {
      return null;
    }

    const roleSnapshot = await getFirebaseDb()
      .collection("staffRoles")
      .doc(email)
      .get();

    const roleData = roleSnapshot.data();

    const role =
      typeof roleData?.role === "string"
        ? roleData.role
        : "";

    if (
      !roleSnapshot.exists ||
      !allowedRoles.has(role)
    ) {
      return null;
    }

    return {
      uid: claims.uid,
      email,
      role,
      fullName:
        typeof roleData?.full_name === "string" &&
        roleData.full_name.trim()
          ? roleData.full_name.trim()
          : email,
    };
  } catch (error) {
    console.error(
      "Staff authorization error:",
      error,
    );

    return null;
  }
}

export async function hasAuthorizedStaff(
  email: string,
) {
  const normalizedEmail =
    email.trim().toLowerCase();

  if (!normalizedEmail) {
    return false;
  }

  // Firebase is only loaded for real staff authorization.
  const { getFirebaseDb } =
    await import("@/lib/firebase/admin");

  const roleSnapshot = await getFirebaseDb()
    .collection("staffRoles")
    .doc(normalizedEmail)
    .get();

  const role = roleSnapshot.get("role");

  return (
    roleSnapshot.exists &&
    typeof role === "string" &&
    allowedRoles.has(role)
  );
}