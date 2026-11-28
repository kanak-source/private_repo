import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";

type RouteContext = {
  params: Promise<{
    couponId: string;
  }>;
};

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

export async function PATCH(
  request: Request,
  { params }: RouteContext,
) {
  const staff =
    await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error:
          "Staff authorization required.",
      },
      { status: 401 },
    );
  }

  const { couponId } = await params;

  if (
    !couponId ||
    couponId.length > 128
  ) {
    return NextResponse.json(
      {
        error:
          "Invalid coupon reference.",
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

  const active =
    payload.active !== false;

  if (!name) {
    return NextResponse.json(
      {
        error:
          "Coupon name is required.",
      },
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
          "Minimum amount must be greater than zero.",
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
          "Maximum amount must be greater than minimum amount.",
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
          "Reward must be greater than zero.",
      },
      { status: 400 },
    );
  }

  try {
    const { getFirebaseDb } =
      await import(
        "@/lib/firebase/admin"
      );

    const { FieldValue } =
      await import(
        "firebase-admin/firestore"
      );

    const db = getFirebaseDb();

    const documentReference =
      db
        .collection("coupon_rules")
        .doc(couponId);

    const existingDocument =
      await documentReference.get();

    if (!existingDocument.exists) {
      return NextResponse.json(
        {
          error:
            "Coupon rule not found.",
        },
        { status: 404 },
      );
    }

    if (active) {
      const snapshot = await db
        .collection("coupon_rules")
        .get();

      const overlap =
        snapshot.docs.some(
          (document) => {
            if (
              document.id === couponId
            ) {
              return false;
            }

            const data =
              document.data();

            if (
              data.active !== true
            ) {
              return false;
            }

            const otherMin =
              typeof data.minAmount ===
              "number"
                ? data.minAmount
                : 0;

            const otherMax =
              typeof data
                .maxAmountExclusive ===
              "number"
                ? data.maxAmountExclusive
                : null;

            return rangesOverlap(
              minAmount,
              maxAmountExclusive,
              otherMin,
              otherMax,
            );
          },
        );

      if (overlap) {
        return NextResponse.json(
          {
            error:
              "This purchase range overlaps with another active coupon rule.",
          },
          { status: 400 },
        );
      }
    }

    await documentReference.update({
      name,
      minAmount,
      maxAmountExclusive,
      rewardAmount,
      active,

      updatedAt:
        FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,

      coupon: {
        id: couponId,
        name,
        minAmount,
        maxAmountExclusive,
        rewardAmount,
        active,
      },
    });
  } catch (error) {
    console.error(
      "Coupon rule update failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not update coupon rule.",
      },
      { status: 503 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: RouteContext,
) {
  const staff =
    await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      {
        error:
          "Staff authorization required.",
      },
      { status: 401 },
    );
  }

  const { couponId } = await params;

  if (
    !couponId ||
    couponId.length > 128
  ) {
    return NextResponse.json(
      {
        error:
          "Invalid coupon reference.",
      },
      { status: 400 },
    );
  }

  try {
    const { getFirebaseDb } =
      await import(
        "@/lib/firebase/admin"
      );

    const documentReference =
      getFirebaseDb()
        .collection("coupon_rules")
        .doc(couponId);

    const document =
      await documentReference.get();

    if (!document.exists) {
      return NextResponse.json(
        {
          error:
            "Coupon rule not found.",
        },
        { status: 404 },
      );
    }

    await documentReference.delete();

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    console.error(
      "Coupon rule deletion failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not delete coupon rule.",
      },
      { status: 503 },
    );
  }
}