import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

import { getAuthorizedStaff } from "@/lib/auth/staff";
import { getFirebaseDb } from "@/lib/firebase/admin";

function optionalText(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

function optionalNumber(value: unknown) {
  if (
    value === "" ||
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= 0
    ? number
    : null;
}

function optionalDate(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return null;
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return null;
  }

  return Timestamp.fromDate(date);
}

export async function POST(request: Request) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error: "Staff authorization required.",
      },
      { status: 401 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid request body.",
      },
      { status: 400 },
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return NextResponse.json(
      {
        error: "Invalid request body.",
      },
      { status: 400 },
    );
  }

  const payload =
    body as Record<string, unknown>;

  const name =
    optionalText(payload.name) ?? "";

  const phoneRaw =
    optionalText(payload.phone) ?? "";

  const phone = phoneRaw.replace(/\D/g, "");

  if (
    phone &&
    !/^[6-9]\d{9}$/.test(phone)
  ) {
    return NextResponse.json(
      {
        error:
          "Mobile number blank rakhein ya valid 10-digit Indian number enter karein.",
      },
      { status: 400 },
    );
  }

  const customerType =
    optionalText(payload.customer_type) ?? "";

  const purchaseAmount =
    optionalNumber(payload.purchase_amount);

  const verifiedAmount =
    optionalNumber(
      payload.verified_purchase_amount,
    );

  const reward =
    optionalNumber(
      payload.confirmed_coupon_value,
    );

  const sellerStatus =
    optionalText(payload.seller_status) ??
    "pending";

  const amountStatus =
    optionalText(payload.amount_status) ??
    (verifiedAmount !== null
      ? "verified"
      : "pending");

  const couponStatus =
    optionalText(payload.coupon_status) ??
    (reward !== null && reward > 0
      ? "approved"
      : "pending");

  const billStatus =
    optionalText(payload.bill_status) ??
    "not_generated";

  const billNumber =
    optionalText(payload.bill_number);

  const sellerNote =
    optionalText(payload.seller_note);

  const manualDate =
    optionalDate(payload.record_date);

  const itemNames =
    Array.isArray(payload.items)
      ? payload.items
          .filter(
            (item): item is string =>
              typeof item === "string",
          )
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

  const verifiedItems = itemNames.map(
    (productName) => ({
      id: crypto.randomUUID(),
      product_name: productName,
    }),
  );

  try {
    const db = getFirebaseDb();

    const document = await db
      .collection("customer_registrations")
      .add({
        name,
        phone,
        customer_type: customerType,

        purchase_amount: purchaseAmount,

        verified_purchase_amount:
          verifiedAmount,

        verified_items: verifiedItems,

        confirmed_coupon_value: reward,

        seller_status: sellerStatus,
        amount_status: amountStatus,
        coupon_status: couponStatus,

        bill_number: billNumber,
        bill_status: billStatus,

        whatsapp_consent:
          payload.whatsapp_consent === true,

        seller_note: sellerNote,

        source: "staff_manual",

        seller_notification_status: "read",

        created_at:
          manualDate ??
          FieldValue.serverTimestamp(),

        updated_at:
          FieldValue.serverTimestamp(),

        verified_at:
          sellerStatus === "verified"
            ? FieldValue.serverTimestamp()
            : null,

        rejected_at:
          sellerStatus === "rejected"
            ? FieldValue.serverTimestamp()
            : null,

        bill_generated_at: null,
        bill_sent_at: null,
        bill_file_name: null,

        manual_record: true,

        manual_record_created_by:
          staff.email,

        manual_record_created_at:
          FieldValue.serverTimestamp(),
      });

    return NextResponse.json(
      {
        success: true,
        id: document.id,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(
      "Manual customer record creation failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Manual record save nahi ho paya.",
      },
      { status: 503 },
    );
  }
}