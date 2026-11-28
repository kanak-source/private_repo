import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";

function rangesOverlap(
  minA: number,
  maxA: number | null,
  minB: number,
  maxB: number | null,
) {
  const endA = maxA ?? Infinity;
  const endB = maxB ?? Infinity;

  return minA < endB && minB < endA;
}

function timestampToIso(value: unknown): string {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return value.toDate().toISOString();
  }

  return new Date().toISOString();
}

export async function GET() {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
    );
  }

  try {
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const snapshot = await getFirebaseDb()
      .collection("coupon_rules")
      .get();

    const coupons = snapshot.docs
      .map((document) => {
        const data = document.data();

        return {
          id: document.id,

          name:
            typeof data.name === "string"
              ? data.name
              : "",

          minAmount:
            typeof data.minAmount === "number"
              ? data.minAmount
              : 0,

          maxAmountExclusive:
            typeof data.maxAmountExclusive === "number"
              ? data.maxAmountExclusive
              : null,

          rewardAmount:
            typeof data.rewardAmount === "number"
              ? data.rewardAmount
              : 0,

          active: data.active === true,

          createdAt: timestampToIso(
            data.createdAt,
          ),

          updatedAt: timestampToIso(
            data.updatedAt,
          ),
        };
      })
      .sort(
        (a, b) =>
          a.minAmount - b.minAmount,
      );

    return NextResponse.json(
      { coupons },
      {
        headers: {
          "Cache-Control":
            "private, no-store, max-age=0",
        },
      },
    );
  } catch (error) {
    console.error(
      "Coupon rules lookup failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not load coupon rules.",
      },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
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

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const payload =
    body as Record<string, unknown>;

  const name =
    typeof payload.name === "string"
      ? payload.name.trim()
      : "";

  const minAmount =
    Number(payload.minAmount);

  const maxAmountExclusive =
    payload.maxAmountExclusive === null ||
    payload.maxAmountExclusive === "" ||
    payload.maxAmountExclusive === undefined
      ? null
      : Number(
          payload.maxAmountExclusive,
        );

  const rewardAmount =
    Number(payload.rewardAmount);

  if (!name) {
    return NextResponse.json(
      { error: "Coupon name is required." },
      { status: 400 },
    );
  }

  if (
    !Number.isFinite(minAmount) ||
    minAmount <= 0
  ) {
    return NextResponse.json(
      {
        error:
          "Minimum purchase amount must be greater than zero.",
      },
      { status: 400 },
    );
  }

  if (
    maxAmountExclusive !== null &&
    (!Number.isFinite(
      maxAmountExclusive,
    ) ||
      maxAmountExclusive <= minAmount)
  ) {
    return NextResponse.json(
      {
        error:
          "Maximum purchase amount must be greater than the minimum amount.",
      },
      { status: 400 },
    );
  }

  if (
    !Number.isFinite(rewardAmount) ||
    rewardAmount <= 0
  ) {
    return NextResponse.json(
      {
        error:
          "Reward amount must be greater than zero.",
      },
      { status: 400 },
    );
  }

  try {
    const { getFirebaseDb } =
      await import("@/lib/firebase/admin");

    const { FieldValue } =
      await import(
        "firebase-admin/firestore"
      );

    const db = getFirebaseDb();

    const snapshot = await db
      .collection("coupon_rules")
      .get();

    const activeRules =
      snapshot.docs
        .map((document) => {
          const data = document.data();

          return {
            active:
              data.active === true,

            minAmount:
              typeof data.minAmount ===
              "number"
                ? data.minAmount
                : 0,

            maxAmountExclusive:
              typeof data
                .maxAmountExclusive ===
              "number"
                ? data.maxAmountExclusive
                : null,
          };
        })
        .filter(
          (rule) => rule.active,
        );

    const overlap =
      activeRules.some((rule) =>
        rangesOverlap(
          minAmount,
          maxAmountExclusive,
          rule.minAmount,
          rule.maxAmountExclusive,
        ),
      );

    if (overlap) {
      return NextResponse.json(
        {
          error:
            "This purchase range overlaps with an existing active coupon rule.",
        },
        { status: 400 },
      );
    }

    const documentReference =
      await db
        .collection("coupon_rules")
        .add({
          name,
          minAmount,
          maxAmountExclusive,
          rewardAmount,

          active: true,

          createdAt:
            FieldValue.serverTimestamp(),

          updatedAt:
            FieldValue.serverTimestamp(),
        });

    return NextResponse.json(
      {
        success: true,

        coupon: {
          id: documentReference.id,
          name,
          minAmount,
          maxAmountExclusive,
          rewardAmount,
          active: true,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error(
      "Coupon rule creation failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not create coupon rule.",
      },
      { status: 503 },
    );
  }
}