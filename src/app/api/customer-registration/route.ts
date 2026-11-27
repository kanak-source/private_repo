import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getFirebaseDb } from "@/lib/firebase/admin";
import { createDemoSellerRegistration } from "@/lib/seller/demo-data";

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

  const name = String(body.name || "").trim();
  const phone = String(body.phone || "").trim();

  const customerType = String(
    body.customer_type || "",
  );

  const purchaseAmount = body.purchase_amount;

  const whatsappConsent =
    body.whatsapp_consent === true;

  const source = String(
    body.source || "qr_welcome",
  );

  // -----------------------------
  // Validate Indian mobile number
  // -----------------------------

  const digits = phone.replace(/\D/g, "");

  const mobile =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits;

  if (
    !phone ||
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

  // -----------------------------
  // Validate customer type
  // -----------------------------

  if (!customerTypes.includes(customerType)) {
    return NextResponse.json(
      {
        error:
          "Please customer type select karein.",
      },
      { status: 400 },
    );
  }

  // -----------------------------
  // Validate purchase amount
  // -----------------------------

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

  // =====================================================
  // LOCAL DEVELOPMENT MODE
  // =====================================================
  //
  // Firebase is not required while developing locally.
  // Registrations are stored persistently inside:
  //
  // data/demo-registrations.json
  //
  // =====================================================

  if (process.env.NODE_ENV === "development") {
    try {
      const registration =
        createDemoSellerRegistration({
          name,
          phone: mobile,
          customer_type: customerType,
          purchase_amount: purchaseAmount,
          whatsapp_consent: whatsappConsent,
          source,
        });

      return NextResponse.json({
        ok: true,
        id: registration.id,
        local: true,
      });
    } catch (error) {
      console.error(
        "Local customer registration error:",
        error,
      );

      return NextResponse.json(
        {
          error:
            "Abhi details submit nahi ho pa rahi hain. Thodi der baad try karein.",
        },
        { status: 503 },
      );
    }
  }

  // =====================================================
  // PRODUCTION FIREBASE MODE
  // =====================================================

  try {
    const db = getFirebaseDb();

    const docRef = await db
      .collection("customer_registrations")
      .add({
        name,
        phone: mobile,
        customer_type: customerType,
        purchase_amount: purchaseAmount,

        whatsapp_consent: whatsappConsent,

        consent_timestamp: whatsappConsent
          ? FieldValue.serverTimestamp()
          : null,

        source,

        created_at:
          FieldValue.serverTimestamp(),

        updated_at:
          FieldValue.serverTimestamp(),

        amount_status: "pending",
        seller_status: "pending",
        bill_status: "not_generated",
        coupon_status: "pending",

        seller_notification_status:
          "unread",
      });

    return NextResponse.json({
      ok: true,
      id: docRef.id,
    });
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
      { status: 503 },
    );
  }
}