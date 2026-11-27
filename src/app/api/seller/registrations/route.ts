import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { getDemoSellerRegistrations } from "@/lib/seller/demo-data";
import type { SellerRegistration } from "@/lib/seller/types";

function timestampToIso(value: unknown): string | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("toDate" in value)
  ) {
    return null;
  }

  const toDate = value.toDate;

  if (typeof toDate !== "function") {
    return null;
  }

  const date = toDate.call(value);

  return date instanceof Date &&
    Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

export async function GET() {
  // First authenticate the current staff member.
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error: "Staff authorization required.",
      },
      {
        status: 401,
      },
    );
  }

  // ==================================================
  // DEMO SELLER
  // ==================================================
  //
  // Return demo registrations immediately.
  // Firebase is NOT loaded for the Vercel demo seller.
  //
  // ==================================================

  if (isDevelopmentDemoStaff(staff)) {
    return NextResponse.json(
      {
        registrations:
          getDemoSellerRegistrations(),
        demo: true,
      },
      {
        headers: {
          "Cache-Control":
            "private, no-store, max-age=0",
        },
      },
    );
  }

  // ==================================================
  // REAL FIREBASE SELLER
  // ==================================================

  try {
    // Important:
    // Firebase is imported only when a real staff
    // account needs database access.
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const snapshot = await getFirebaseDb()
      .collection("customer_registrations")
      .get();

    const registrations: SellerRegistration[] =
      snapshot.docs.map((document) => {
        const data = document.data();

        const amount =
          data.purchase_amount;

        return {
          id: document.id,

          name:
            typeof data.name === "string"
              ? data.name
              : "",

          phone:
            typeof data.phone === "string"
              ? data.phone
              : "",

          customer_type:
            typeof data.customer_type ===
            "string"
              ? data.customer_type
              : "",

          purchase_amount:
            typeof amount === "number" &&
            Number.isFinite(amount)
              ? amount
              : null,

          whatsapp_consent:
            data.whatsapp_consent === true,

          source:
            typeof data.source === "string"
              ? data.source
              : undefined,

          created_at:
            timestampToIso(
              data.created_at,
            ),

          updated_at:
            timestampToIso(
              data.updated_at,
            ),

          seller_status:
            typeof data.seller_status ===
            "string"
              ? data.seller_status
              : "pending",

          amount_status:
            typeof data.amount_status ===
            "string"
              ? data.amount_status
              : "pending",

          bill_status:
            typeof data.bill_status ===
            "string"
              ? data.bill_status
              : "not_generated",

          coupon_status:
            typeof data.coupon_status ===
            "string"
              ? data.coupon_status
              : "pending",

          seller_notification_status:
            data.seller_notification_status ===
            "read"
              ? "read"
              : "unread",

          verified_purchase_amount:
            typeof data
              .verified_purchase_amount ===
              "number" &&
            Number.isFinite(
              data.verified_purchase_amount,
            )
              ? data.verified_purchase_amount
              : null,

          confirmed_coupon_value:
            typeof data
              .confirmed_coupon_value ===
              "number" &&
            Number.isFinite(
              data.confirmed_coupon_value,
            )
              ? data.confirmed_coupon_value
              : null,

          verified_at:
            timestampToIso(
              data.verified_at,
            ),

          rejected_at:
            timestampToIso(
              data.rejected_at,
            ),

          bill_number:
            typeof data.bill_number ===
            "string"
              ? data.bill_number
              : null,

          bill_generated_at:
            timestampToIso(
              data.bill_generated_at,
            ),

          bill_file_name:
            typeof data.bill_file_name ===
            "string"
              ? data.bill_file_name
              : null,

          bill_sent_at:
            timestampToIso(
              data.bill_sent_at,
            ),
        };
      });

    registrations.sort((a, b) => {
      const aTime = a.created_at
        ? Date.parse(a.created_at)
        : 0;

      const bTime = b.created_at
        ? Date.parse(b.created_at)
        : 0;

      return bTime - aTime;
    });

    return NextResponse.json(
      {
        registrations,
      },
      {
        headers: {
          "Cache-Control":
            "private, no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    console.error(
      "Seller registrations lookup failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not load customer registrations.",
      },
      {
        status: 503,
      },
    );
  }
}