import { NextResponse } from "next/server";

const customerTypes = [
  "first_time",
  "regular",
  "mistri",
  "contractor",
];

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 },
    );
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 },
    );
  }

  const body = payload as Record<string, unknown>;

  // Name is intentionally optional.
  const name = String(body.name || "").trim();

  const phone = String(body.phone || "").trim();

  const customerType = String(
    body.customer_type || "",
  ).trim();

  const purchaseAmount = body.purchase_amount;

  const whatsappConsent =
    body.whatsapp_consent === true;

  const source = String(
    body.source || "qr_welcome",
  ).trim();

  // ---------------------------------------
  // Optional name validation
  // ---------------------------------------

  if (name.length > 100) {
    return NextResponse.json(
      {
        error:
          "Name 100 characters se zyada nahi ho sakta.",
      },
      { status: 400 },
    );
  }

  // ---------------------------------------
  // Indian mobile validation
  // ---------------------------------------

  const digits = phone.replace(/\D/g, "");

  const mobile =
    digits.length === 12 &&
    digits.startsWith("91")
      ? digits.slice(2)
      : digits;

  if (
    mobile.length !== 10 ||
    !/^[6-9]\d{9}$/.test(mobile)
  ) {
    return NextResponse.json(
      {
        error:
          "Please valid 10-digit Indian mobile number enter karein.",
      },
      { status: 400 },
    );
  }

  // ---------------------------------------
  // Customer type validation
  // ---------------------------------------

  if (!customerTypes.includes(customerType)) {
    return NextResponse.json(
      {
        error:
          "Please customer type select karein.",
      },
      { status: 400 },
    );
  }

  // ---------------------------------------
  // Purchase amount validation
  // ---------------------------------------

  if (
    typeof purchaseAmount !== "number" ||
    !Number.isFinite(purchaseAmount) ||
    purchaseAmount <= 0
  ) {
    return NextResponse.json(
      {
        error:
          "Please valid purchase amount ₹0 se zyada enter karein.",
      },
      { status: 400 },
    );
  }

  try {
    // Dynamic imports keep Firebase Admin isolated
    // until this API actually needs it.
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const { FieldValue } =
      await import("firebase-admin/firestore");

    const db = getFirebaseDb();

    const docRef = await db
      .collection("customer_registrations")
      .add({
        name,

        phone: mobile,

        customer_type: customerType,

        purchase_amount: purchaseAmount,

        whatsapp_consent:
          whatsappConsent,

        consent_timestamp:
          whatsappConsent
            ? FieldValue.serverTimestamp()
            : null,

        source:
          source || "qr_welcome",

        // Customer's original claim is preserved.
        claimed_purchase_amount:
          purchaseAmount,

        // Staff verification has not happened yet.
        verified_purchase_amount: null,
        verified_items: [],

        confirmed_coupon_value: null,

        seller_status: "pending",
        amount_status: "pending",
        coupon_status: "pending",
        bill_status: "not_generated",

        seller_notification_status:
          "unread",

        rejection_reason: null,
        seller_note: null,

        verified_at: null,
        rejected_at: null,

        bill_number: null,
        bill_generated_at: null,
        bill_file_name: null,
        bill_sent_at: null,

        created_at:
          FieldValue.serverTimestamp(),

        updated_at:
          FieldValue.serverTimestamp(),
      });

    return NextResponse.json(
      {
        ok: true,
        id: docRef.id,
        status: "pending",
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    console.error(
      "Firebase customer registration error:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Abhi details submit nahi ho pa rahi hain. Thodi der baad try karein.",
      },
      {
        status: 503,
      },
    );
  }
}