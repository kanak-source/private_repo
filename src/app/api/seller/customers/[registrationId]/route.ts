import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import type {
  SellerRegistration,
  VerifiedPurchaseItem,
} from "@/lib/seller/types";

type RouteContext = {
  params: Promise<{
    registrationId: string;
  }>;
};

function timestampToIso(
  value: unknown,
): string | null {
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

function mapRegistration(
  id: string,
  data: Record<string, unknown>,
): SellerRegistration {
  const purchaseAmount =
    typeof data.purchase_amount === "number" &&
    Number.isFinite(data.purchase_amount)
      ? data.purchase_amount
      : null;

  const verifiedAmount =
    typeof data.verified_purchase_amount ===
      "number" &&
    Number.isFinite(
      data.verified_purchase_amount,
    )
      ? data.verified_purchase_amount
      : null;

  const confirmedReward =
    typeof data.confirmed_coupon_value ===
      "number" &&
    Number.isFinite(
      data.confirmed_coupon_value,
    )
      ? data.confirmed_coupon_value
      : null;

  return {
    id,

    name:
      typeof data.name === "string"
        ? data.name
        : "",

    phone:
      typeof data.phone === "string"
        ? data.phone
        : "",

    customer_type:
      typeof data.customer_type === "string"
        ? data.customer_type
        : "",

    purchase_amount: purchaseAmount,

    whatsapp_consent:
      data.whatsapp_consent === true,

    source:
      typeof data.source === "string"
        ? data.source
        : undefined,

    created_at:
      timestampToIso(data.created_at),

    updated_at:
      timestampToIso(data.updated_at),

    seller_status:
      typeof data.seller_status === "string"
        ? data.seller_status
        : "pending",

    amount_status:
      typeof data.amount_status === "string"
        ? data.amount_status
        : "pending",

    bill_status:
      typeof data.bill_status === "string"
        ? data.bill_status
        : "not_generated",

    coupon_status:
      typeof data.coupon_status === "string"
        ? data.coupon_status
        : "pending",

    seller_notification_status:
      data.seller_notification_status === "read"
        ? "read"
        : "unread",

    verified_items:
      Array.isArray(data.verified_items)
        ? (data.verified_items as VerifiedPurchaseItem[])
        : [],

    verified_purchase_amount:
      verifiedAmount,

    confirmed_coupon_value:
      confirmedReward,

    rejection_reason:
      typeof data.rejection_reason === "string"
        ? data.rejection_reason
        : null,

    seller_note:
      typeof data.seller_note === "string"
        ? data.seller_note
        : null,

    verified_at:
      timestampToIso(data.verified_at),

    rejected_at:
      timestampToIso(data.rejected_at),

    bill_number:
      typeof data.bill_number === "string"
        ? data.bill_number
        : null,

    bill_generated_at:
      timestampToIso(
        data.bill_generated_at,
      ),

    bill_file_name:
      typeof data.bill_file_name === "string"
        ? data.bill_file_name
        : null,

    bill_sent_at:
      timestampToIso(data.bill_sent_at),
  };
}

async function findEligibleCoupon(
  amount: number,
) {
  const { getFirebaseDb } =
    await import("@/lib/firebase/admin");

  const snapshot = await getFirebaseDb()
    .collection("coupon_rules")
    .get();

  const rules = snapshot.docs
    .map((document) => {
      const data = document.data();

      return {
        id: document.id,

        active:
          data.active === true,

        minAmount:
          typeof data.minAmount === "number"
            ? data.minAmount
            : 0,

        maxAmountExclusive:
          typeof data.maxAmountExclusive ===
          "number"
            ? data.maxAmountExclusive
            : null,

        rewardAmount:
          typeof data.rewardAmount === "number"
            ? data.rewardAmount
            : 0,
      };
    })
    .filter((rule) => rule.active)
    .sort(
      (a, b) =>
        a.minAmount - b.minAmount,
    );

  return (
    rules.find(
      (rule) =>
        amount >= rule.minAmount &&
        (rule.maxAmountExclusive === null ||
          amount <
            rule.maxAmountExclusive),
    ) ?? null
  );
}

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error:
          "Staff authorization required.",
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
        error:
          "Invalid customer reference.",
      },
      { status: 400 },
    );
  }

  try {
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const document =
      await getFirebaseDb()
        .collection(
          "customer_registrations",
        )
        .doc(registrationId)
        .get();

    if (!document.exists) {
      return NextResponse.json(
        {
          error:
            "Customer registration not found.",
        },
        { status: 404 },
      );
    }

    const registration =
      mapRegistration(
        document.id,
        document.data() ?? {},
      );

    return NextResponse.json(
      {
        registration,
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
      "Seller customer lookup failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not load this customer.",
      },
      { status: 503 },
    );
  }
}

export async function POST(
  request: Request,
  { params }: RouteContext,
) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error:
          "Staff authorization required.",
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
        error:
          "Invalid customer reference.",
      },
      { status: 400 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error:
          "Invalid request body.",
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
        error:
          "Invalid request body.",
      },
      { status: 400 },
    );
  }

  const payload =
    body as Record<string, unknown>;

  const action = payload.action;

  try {
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const { FieldValue } =
      await import(
        "firebase-admin/firestore"
      );

    const db = getFirebaseDb();

    const documentReference =
      db
        .collection(
          "customer_registrations",
        )
        .doc(registrationId);

    const document =
      await documentReference.get();

    if (!document.exists) {
      return NextResponse.json(
        {
          error:
            "Customer registration not found.",
        },
        { status: 404 },
      );
    }

    const existingData =
      document.data() ?? {};


    // ==========================================
// QUICK APPROVE
// No purchased item entry required.
// Uses customer's submitted purchase amount.
// ==========================================

if (action === "quick_verify") {
  const purchaseAmount =
    typeof existingData.purchase_amount === "number" &&
    Number.isFinite(existingData.purchase_amount)
      ? existingData.purchase_amount
      : null;

  if (
    purchaseAmount === null ||
    purchaseAmount <= 0
  ) {
    return NextResponse.json(
      {
        error:
          "Customer purchase amount is invalid.",
      },
      { status: 400 },
    );
  }

  if (
    existingData.seller_status === "verified"
  ) {
    return NextResponse.json(
      {
        error:
          "This customer is already verified.",
      },
      { status: 400 },
    );
  }

  if (
    existingData.seller_status === "rejected"
  ) {
    return NextResponse.json(
      {
        error:
          "A rejected customer cannot be quick approved.",
      },
      { status: 400 },
    );
  }

  const coupon =
    await findEligibleCoupon(
      purchaseAmount,
    );

  const confirmedReward =
    coupon?.rewardAmount ?? 0;

  await documentReference.update({
    // Quick approval intentionally has no item list.
    verified_items: [],

    verified_purchase_amount:
      purchaseAmount,

    confirmed_coupon_value:
      confirmedReward,

    seller_status: "verified",

    amount_status: "verified",

    coupon_status:
      confirmedReward > 0
        ? "approved"
        : "no_reward",

    seller_notification_status:
      "read",

    seller_notification_read_at:
      FieldValue.serverTimestamp(),

    seller_notification_read_by:
      staff.email,

    verified_at:
      FieldValue.serverTimestamp(),

    updated_at:
      FieldValue.serverTimestamp(),

    quick_approved: true,

    quick_approved_by:
      staff.email,

    quick_approved_at:
      FieldValue.serverTimestamp(),
  });

  const updatedDocument =
    await documentReference.get();

  return NextResponse.json({
    success: true,

    registration:
      mapRegistration(
        updatedDocument.id,
        updatedDocument.data() ?? {},
      ),

    // Later AiSensy automatic WhatsApp
    // will be triggered from this same action.
    whatsapp: {
      status: "not_configured",
    },
  });
}
    // ==========================================
    // APPROVE / VERIFY PURCHASE
    // ==========================================

    if (action === "verify") {
      const purchaseAmount =
        typeof existingData.purchase_amount ===
          "number" &&
        Number.isFinite(
          existingData.purchase_amount,
        )
          ? existingData.purchase_amount
          : null;

      if (
        purchaseAmount === null ||
        purchaseAmount <= 0
      ) {
        return NextResponse.json(
          {
            error:
              "Customer purchase amount is invalid.",
          },
          { status: 400 },
        );
      }

      if (
        !Array.isArray(
          payload.verified_items,
        ) ||
        payload.verified_items.length === 0
      ) {
        return NextResponse.json(
          {
            error:
              "At least one purchased item is required.",
          },
          { status: 400 },
        );
      }

      const verifiedItems:
        VerifiedPurchaseItem[] = [];

      for (
        const rawItem of
        payload.verified_items
      ) {
        if (
          !rawItem ||
          typeof rawItem !== "object"
        ) {
          return NextResponse.json(
            {
              error:
                "Invalid purchased item.",
            },
            { status: 400 },
          );
        }

        const item =
          rawItem as Record<
            string,
            unknown
          >;

        const productName =
          typeof item.product_name ===
          "string"
            ? item.product_name.trim()
            : "";

        if (!productName) {
          return NextResponse.json(
            {
              error:
                "Every purchased item must have a name.",
            },
            { status: 400 },
          );
        }

        verifiedItems.push({
          id:
            typeof item.id === "string" &&
            item.id
              ? item.id
              : crypto.randomUUID(),

          product_name: productName,
        });
      }

      const coupon =
        await findEligibleCoupon(
          purchaseAmount,
        );

      const confirmedReward =
        coupon?.rewardAmount ?? 0;

      await documentReference.update({
        verified_items:
          verifiedItems,

        // Customer amount is the verified amount.
        verified_purchase_amount:
          purchaseAmount,

        confirmed_coupon_value:
          confirmedReward,

        seller_status: "verified",

        amount_status: "verified",

        coupon_status:
          confirmedReward > 0
            ? "approved"
            : "no_reward",

        verified_at:
          FieldValue.serverTimestamp(),

        updated_at:
          FieldValue.serverTimestamp(),
      });

      const updatedDocument =
        await documentReference.get();

      return NextResponse.json({
        success: true,

        registration:
          mapRegistration(
            updatedDocument.id,
            updatedDocument.data() ?? {},
          ),
      });
    }

    // ==========================================
    // REJECT CUSTOMER CLAIM
    // ==========================================

    if (action === "reject") {
      const rejectionReason =
        typeof payload.rejection_reason ===
        "string"
          ? payload.rejection_reason.trim()
          : "";

      const sellerNote =
        typeof payload.seller_note ===
        "string"
          ? payload.seller_note.trim()
          : "";

      if (!rejectionReason) {
        return NextResponse.json(
          {
            error:
              "A rejection reason is required.",
          },
          { status: 400 },
        );
      }

      await documentReference.update({
        seller_status: "rejected",

        amount_status: "rejected",

        coupon_status: "rejected",

        confirmed_coupon_value: null,

        rejection_reason:
          rejectionReason,

        seller_note:
          sellerNote || null,

        rejected_at:
          FieldValue.serverTimestamp(),

        updated_at:
          FieldValue.serverTimestamp(),
      });

      const updatedDocument =
        await documentReference.get();

      return NextResponse.json({
        success: true,

        registration:
          mapRegistration(
            updatedDocument.id,
            updatedDocument.data() ?? {},
          ),
      });
    }

    return NextResponse.json(
      {
        error: "Invalid action.",
      },
      { status: 400 },
    );
  } catch (error) {
    console.error(
      "Seller customer update failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not update this customer.",
      },
      { status: 503 },
    );
  }
}