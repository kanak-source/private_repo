import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { getFirebaseDb } from "@/lib/firebase/admin";
import {
  getDemoSellerRegistration,
  verifyDemoSellerRegistration,
  rejectDemoSellerRegistration,
} from "@/lib/seller/demo-data";
import { getEligibleCoupon } from "@/lib/rewards/coupons";
import { getDemoEligibleCoupon } from "@/lib/rewards/demo-coupon-data";
import type { SellerRegistration } from "@/lib/seller/types";

type RouteContext = { params: Promise<{ registrationId: string }> };

function timestampToIso(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("toDate" in value)) return null;
  const toDate = value.toDate;
  if (typeof toDate !== "function") return null;
  const date = toDate.call(value);
  return date instanceof Date && Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const staff = await getAuthorizedStaff();
  if (!staff) {
    return NextResponse.json({ error: "Staff authorization required." }, { status: 401 });
  }

  const { registrationId } = await params;
  if (!registrationId || registrationId.length > 128) {
    return NextResponse.json({ error: "Invalid customer reference." }, { status: 400 });
  }
  if (isDevelopmentDemoStaff(staff)) {
    const registration = getDemoSellerRegistration(registrationId);
    if (!registration) {
      return NextResponse.json({ error: "Customer registration not found." }, { status: 404 });
    }
    return NextResponse.json(
      { registration, demo: true },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }

  try {
    const document = await getFirebaseDb()
      .collection("customer_registrations")
      .doc(registrationId)
      .get();
    if (!document.exists) {
      return NextResponse.json({ error: "Customer registration not found." }, { status: 404 });
    }

    const data = document.data() ?? {};
    const amount = data.purchase_amount;
    const registration: SellerRegistration = {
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
      seller_notification_status:
        data.seller_notification_status === "read" ? "read" : "unread",
    };

    return NextResponse.json({ registration }, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    console.error("Seller customer lookup failed:", error);
    return NextResponse.json({ error: "Could not load this customer." }, { status: 503 });
  }
}
export async function POST(request: Request, { params }: RouteContext) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
    );
  }

  const { registrationId } = await params;

  if (!registrationId || registrationId.length > 128) {
    return NextResponse.json(
      { error: "Invalid customer reference." },
      { status: 400 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const payload = body as Record<string, unknown>;
  const action = payload.action;

  // -------------------------
  // VERIFY PURCHASE
  // -------------------------

  if (action === "verify") {
    const verifiedAmount = Number(payload.verified_purchase_amount);

    if (!Number.isFinite(verifiedAmount) || verifiedAmount <= 0) {
      return NextResponse.json(
        { error: "Verified purchase amount must be greater than zero." },
        { status: 400 },
      );
    }

    if (!Array.isArray(payload.verified_items) || payload.verified_items.length === 0) {
      return NextResponse.json(
        { error: "At least one purchased item is required." },
        { status: 400 },
      );
    }

    const verifiedItems = [];

    for (const rawItem of payload.verified_items) {
      if (!rawItem || typeof rawItem !== "object") {
        return NextResponse.json(
          { error: "Invalid purchased item." },
          { status: 400 },
        );
      }

      const item = rawItem as Record<string, unknown>;

      const productName =
        typeof item.product_name === "string"
          ? item.product_name.trim()
          : "";

      const quantity = Number(item.quantity);
      const unitPrice = Number(item.unit_price);

      if (!productName) {
        return NextResponse.json(
          { error: "Every purchased item must have a product name." },
          { status: 400 },
        );
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        return NextResponse.json(
          { error: "Every purchased item must have a valid quantity." },
          { status: 400 },
        );
      }

      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        return NextResponse.json(
          { error: "Every purchased item must have a valid unit price." },
          { status: 400 },
        );
      }

      verifiedItems.push({
        id:
          typeof item.id === "string"
            ? item.id
            : String(item.id ?? crypto.randomUUID()),
        product_name: productName,
        quantity,
        unit_price: unitPrice,
        line_total: quantity * unitPrice,
      });
    }

   const coupon = isDevelopmentDemoStaff(staff)
  ? getDemoEligibleCoupon(verifiedAmount)
  : getEligibleCoupon(verifiedAmount);

    if (isDevelopmentDemoStaff(staff)) {
      const registration = verifyDemoSellerRegistration(
        registrationId,
        {
          verified_items: verifiedItems,
          verified_purchase_amount: verifiedAmount,
          confirmed_coupon_value: coupon?.rewardAmount ?? 0,
        },
      );

      if (!registration) {
        return NextResponse.json(
          { error: "Customer registration not found." },
          { status: 404 },
        );
      }

      return NextResponse.json({
        success: true,
        registration,
        demo: true,
      });
    }

    try {
      const documentReference = getFirebaseDb()
        .collection("customer_registrations")
        .doc(registrationId);

      const document = await documentReference.get();

      if (!document.exists) {
        return NextResponse.json(
          { error: "Customer registration not found." },
          { status: 404 },
        );
      }

      const now = new Date();

      await documentReference.update({
        verified_items: verifiedItems,
        verified_purchase_amount: verifiedAmount,
        confirmed_coupon_value: coupon?.rewardAmount ?? 0,

        seller_status: "verified",
        amount_status: "verified",
        coupon_status: "approved",

        verified_at: now,
        updated_at: now,
      });

      return NextResponse.json({
        success: true,
      });
    } catch (error) {
      console.error("Purchase verification failed:", error);

      return NextResponse.json(
        { error: "Could not verify this purchase." },
        { status: 503 },
      );
    }
  }

  // -------------------------
  // REJECT CLAIM
  // -------------------------

  if (action === "reject") {
    const rejectionReason =
      typeof payload.rejection_reason === "string"
        ? payload.rejection_reason.trim()
        : "";

    const sellerNote =
      typeof payload.seller_note === "string"
        ? payload.seller_note.trim()
        : "";

    if (!rejectionReason) {
      return NextResponse.json(
        { error: "A rejection reason is required." },
        { status: 400 },
      );
    }

    if (isDevelopmentDemoStaff(staff)) {
      const registration = rejectDemoSellerRegistration(
        registrationId,
        {
          rejection_reason: rejectionReason,
          seller_note: sellerNote,
        },
      );

      if (!registration) {
        return NextResponse.json(
          { error: "Customer registration not found." },
          { status: 404 },
        );
      }

      return NextResponse.json({
        success: true,
        registration,
        demo: true,
      });
    }

    try {
      const documentReference = getFirebaseDb()
        .collection("customer_registrations")
        .doc(registrationId);

      const document = await documentReference.get();

      if (!document.exists) {
        return NextResponse.json(
          { error: "Customer registration not found." },
          { status: 404 },
        );
      }

      const now = new Date();

      await documentReference.update({
        seller_status: "rejected",
        amount_status: "rejected",
        coupon_status: "rejected",

        rejection_reason: rejectionReason,
        seller_note: sellerNote,

        rejected_at: now,
        updated_at: now,
      });

      return NextResponse.json({
        success: true,
      });
    } catch (error) {
      console.error("Purchase rejection failed:", error);

      return NextResponse.json(
        { error: "Could not reject this purchase." },
        { status: 503 },
      );
    }
  }

  return NextResponse.json(
    { error: "Invalid action." },
    { status: 400 },
  );
}