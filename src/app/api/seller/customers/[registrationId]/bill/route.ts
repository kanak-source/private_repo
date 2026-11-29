import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { randomBytes } from "node:crypto";

type RouteContext = {
  params: Promise<{
    registrationId: string;
  }>;
};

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

export async function POST(
  _request: Request,
  { params }: RouteContext,
) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error: "Staff authorization required.",
      },
      { status: 401 },
    );
  }

  const { registrationId } = await params;

  if (
    !registrationId ||
    registrationId.length > 128
  ) {
    return NextResponse.json(
      {
        error: "Invalid customer reference.",
      },
      { status: 400 },
    );
  }

  try {
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const { FieldValue } =
      await import("firebase-admin/firestore");

    const db = getFirebaseDb();

    const documentReference = db
      .collection("customer_registrations")
      .doc(registrationId);

    const snapshot =
      await documentReference.get();

    if (!snapshot.exists) {
      return NextResponse.json(
        {
          error:
            "Customer registration not found.",
        },
        { status: 404 },
      );
    }

    const data = snapshot.data() ?? {};

    if (
      data.seller_status !== "verified" ||
      data.amount_status !== "verified"
    ) {
      return NextResponse.json(
        {
          error:
            "Purchase must be verified before generating a bill.",
        },
        { status: 400 },
      );
    }

    const verifiedAmount =
      typeof data.verified_purchase_amount === "number" &&
      Number.isFinite(data.verified_purchase_amount)
        ? data.verified_purchase_amount
        : null;

    if (
      verifiedAmount === null ||
      verifiedAmount <= 0
    ) {
      return NextResponse.json(
        {
          error:
            "Verified purchase amount is unavailable.",
        },
        { status: 400 },
      );
    }

    const isQuickApproved =
  data.quick_approved === true;

const hasVerifiedItems =
  Array.isArray(data.verified_items) &&
  data.verified_items.length > 0;

/*
 * Detailed verification requires purchased items.
 * Quick Approval is allowed to generate a bill
 * without item-level details.
 */
if (
  !isQuickApproved &&
  !hasVerifiedItems
) {
  return NextResponse.json(
    {
      error:
        "At least one verified purchased item is required.",
    },
    { status: 400 },
  );
}

    /*
     * Reuse the existing bill number if the bill
     * has already been generated.
     */
    let billNumber =
      typeof data.bill_number === "string" &&
      data.bill_number.trim()
        ? data.bill_number.trim()
        : "";

    if (!billNumber) {
      const now = new Date();

      const datePart = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("");

      const shortReference = registrationId
        .replace(/[^a-zA-Z0-9]/g, "")
        .slice(-6)
        .toUpperCase();

      billNumber =
        `KBM-${datePart}-${shortReference}`;
    }

    const alreadyGenerated =
      data.bill_status === "generated" ||
      data.bill_status === "sent";


    const existingPublicToken =
  typeof data.bill_public_token === "string" &&
  data.bill_public_token.trim()
    ? data.bill_public_token.trim()
    : "";

const billPublicToken =
  existingPublicToken ||
  randomBytes(24).toString("hex");

    const updateData: Record<string, unknown> = {
      bill_number: billNumber,
      bill_file_name: `${billNumber}.pdf`,
      bill_public_token: billPublicToken,

      updated_at:
        FieldValue.serverTimestamp(),

      bill_generated_by:
        staff.email,
    };

    /*
     * Do not turn a sent bill back into generated.
     */
    if (!alreadyGenerated) {
      updateData.bill_status = "generated";

      updateData.bill_generated_at =
        FieldValue.serverTimestamp();
    }

    await documentReference.update(updateData);

    const updatedSnapshot =
      await documentReference.get();

    const updated =
      updatedSnapshot.data() ?? {};

    return NextResponse.json({
      success: true,
      publicBillToken: billPublicToken,
      registration: {
        id: updatedSnapshot.id,

        name:
          typeof updated.name === "string"
            ? updated.name
            : "",

        phone:
          typeof updated.phone === "string"
            ? updated.phone
            : "",

        customer_type:
          typeof updated.customer_type === "string"
            ? updated.customer_type
            : "",

        purchase_amount:
          typeof updated.purchase_amount === "number"
            ? updated.purchase_amount
            : null,

        whatsapp_consent:
          updated.whatsapp_consent === true,

        seller_status:
          typeof updated.seller_status === "string"
            ? updated.seller_status
            : "pending",

        amount_status:
          typeof updated.amount_status === "string"
            ? updated.amount_status
            : "pending",

        coupon_status:
          typeof updated.coupon_status === "string"
            ? updated.coupon_status
            : "pending",

        bill_status:
          typeof updated.bill_status === "string"
            ? updated.bill_status
            : "not_generated",

        seller_notification_status:
          updated.seller_notification_status === "read"
            ? "read"
            : "unread",

        verified_items:
          Array.isArray(updated.verified_items)
            ? updated.verified_items
            : [],

        verified_purchase_amount:
          typeof updated.verified_purchase_amount ===
            "number"
            ? updated.verified_purchase_amount
            : null,

        confirmed_coupon_value:
          typeof updated.confirmed_coupon_value ===
            "number"
            ? updated.confirmed_coupon_value
            : null,

        bill_number: billNumber,

        bill_file_name:
          typeof updated.bill_file_name === "string"
            ? updated.bill_file_name
            : `${billNumber}.pdf`,

        bill_generated_at:
          timestampToIso(
            updated.bill_generated_at,
          ),

        bill_sent_at:
          timestampToIso(updated.bill_sent_at),

        created_at:
          timestampToIso(updated.created_at),

        updated_at:
          timestampToIso(updated.updated_at),
      },

      billUrl:
        `/seller/customers/${encodeURIComponent(
          registrationId,
        )}/bill`,
    publicBillUrl:
  `/bill/${encodeURIComponent(
    billPublicToken,
  )}`,
    });
  } catch (error) {
    console.error(
      "Bill generation failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not generate this bill.",
      },
      { status: 503 },
    );
  }
}