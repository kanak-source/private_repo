import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { getFirebaseDb } from "@/lib/firebase/admin";
import { getDemoSellerRegistrations } from "@/lib/seller/demo-data";
import type { SellerRegistration } from "@/lib/seller/types";

function timestampToIso(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("toDate" in value)) return null;
  const toDate = value.toDate;
  if (typeof toDate !== "function") return null;
  const date = toDate.call(value);
  return date instanceof Date && Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

export async function GET() {
  const staff = await getAuthorizedStaff();
  if (!staff) {
    return NextResponse.json({ error: "Staff authorization required." }, { status: 401 });
  }
  if (isDevelopmentDemoStaff(staff)) {
    return NextResponse.json(
      { registrations: getDemoSellerRegistrations(), demo: true },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }

  try {
    const snapshot = await getFirebaseDb()
      .collection("customer_registrations")
      .get();
    const registrations: SellerRegistration[] = snapshot.docs.map((document) => {
      const data = document.data();
      const amount = data.purchase_amount;
      return {
        id: document.id,
        name: typeof data.name === "string" ? data.name : "",
        phone: typeof data.phone === "string" ? data.phone : "",
        customer_type:
          typeof data.customer_type === "string" ? data.customer_type : "",
        purchase_amount:
          typeof amount === "number" && Number.isFinite(amount) ? amount : null,
        whatsapp_consent: data.whatsapp_consent === true,
        created_at: timestampToIso(data.created_at),
        seller_status:
          typeof data.seller_status === "string" ? data.seller_status : "pending",
        amount_status:
          typeof data.amount_status === "string" ? data.amount_status : "pending",
        bill_status:
          typeof data.bill_status === "string" ? data.bill_status : "not_generated",
        coupon_status:
          typeof data.coupon_status === "string" ? data.coupon_status : "pending",
        // Older records without this field are considered unread for the seller.
        seller_notification_status:
          data.seller_notification_status === "read" ? "read" : "unread",
      };
    });

    registrations.sort((a, b) => {
      const aTime = a.created_at ? Date.parse(a.created_at) : 0;
      const bTime = b.created_at ? Date.parse(b.created_at) : 0;
      return bTime - aTime;
    });

    return NextResponse.json({ registrations }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Seller registrations lookup failed:", error);
    return NextResponse.json({ error: "Could not load customer registrations." }, { status: 503 });
  }
}
