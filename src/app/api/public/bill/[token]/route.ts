import { NextResponse } from "next/server";
import { getFirebaseDb } from "@/lib/firebase/admin";

type RouteContext = {
  params: Promise<{
    token: string;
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

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  const { token } = await params;

  if (
    !token ||
    !/^[a-f0-9]{48}$/i.test(token)
  ) {
    return NextResponse.json(
      { error: "Bill not found." },
      { status: 404 },
    );
  }

  try {
    const snapshot =
      await getFirebaseDb()
        .collection("customer_registrations")
        .where(
          "bill_public_token",
          "==",
          token,
        )
        .limit(1)
        .get();

    if (snapshot.empty) {
      return NextResponse.json(
        { error: "Bill not found." },
        { status: 404 },
      );
    }

    const document = snapshot.docs[0];
    const data = document.data();

    if (
      data.seller_status !== "verified" ||
      (data.bill_status !== "generated" &&
        data.bill_status !== "sent") ||
      typeof data.bill_number !== "string"
    ) {
      return NextResponse.json(
        { error: "Bill not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      {
        bill: {
          registrationId: document.id,

          name:
            typeof data.name === "string"
              ? data.name
              : "Customer",

          phone:
            typeof data.phone === "string"
              ? data.phone
              : "",

          customerType:
            typeof data.customer_type ===
            "string"
              ? data.customer_type
              : "",

          billNumber:
            data.bill_number,

          billGeneratedAt:
            timestampToIso(
              data.bill_generated_at,
            ),

          verifiedItems:
            Array.isArray(
              data.verified_items,
            )
              ? data.verified_items
              : [],

          verifiedPurchaseAmount:
            typeof data
              .verified_purchase_amount ===
            "number"
              ? data
                  .verified_purchase_amount
              : 0,

          confirmedCouponValue:
            typeof data
              .confirmed_coupon_value ===
            "number"
              ? data
                  .confirmed_coupon_value
              : 0,
        },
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
      "Public bill lookup failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Bill is temporarily unavailable.",
      },
      { status: 503 },
    );
  }
}