import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import {
  deleteDemoCouponRule,
  getDemoCouponRules,
  updateDemoCouponRule,
} from "@/lib/rewards/demo-coupon-data";

type RouteContext = {
  params: Promise<{ couponId: string }>;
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
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
    );
  }

  if (!isDevelopmentDemoStaff(staff)) {
    return NextResponse.json(
      { error: "Production coupon editing is not configured yet." },
      { status: 501 },
    );
  }

  const { couponId } = await params;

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

  const name =
    typeof payload.name === "string"
      ? payload.name.trim()
      : "";

  const minAmount = Number(payload.minAmount);

  const maxAmountExclusive =
    payload.maxAmountExclusive === null ||
    payload.maxAmountExclusive === "" ||
    payload.maxAmountExclusive === undefined
      ? null
      : Number(payload.maxAmountExclusive);

  const rewardAmount = Number(payload.rewardAmount);

  const active = payload.active !== false;

  if (!name) {
    return NextResponse.json(
      { error: "Coupon name is required." },
      { status: 400 },
    );
  }

  if (!Number.isFinite(minAmount) || minAmount <= 0) {
    return NextResponse.json(
      { error: "Minimum amount must be greater than zero." },
      { status: 400 },
    );
  }

  if (
    maxAmountExclusive !== null &&
    (!Number.isFinite(maxAmountExclusive) ||
      maxAmountExclusive <= minAmount)
  ) {
    return NextResponse.json(
      { error: "Maximum amount must be greater than minimum amount." },
      { status: 400 },
    );
  }

  if (!Number.isFinite(rewardAmount) || rewardAmount <= 0) {
    return NextResponse.json(
      { error: "Reward must be greater than zero." },
      { status: 400 },
    );
  }

  if (active) {
    const otherActiveRules = getDemoCouponRules().filter(
      (rule) => rule.id !== couponId && rule.active,
    );

    const overlap = otherActiveRules.some((rule) =>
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
            "This purchase range overlaps with another active coupon rule.",
        },
        { status: 400 },
      );
    }
  }

  const coupon = updateDemoCouponRule(couponId, {
    name,
    minAmount,
    maxAmountExclusive,
    rewardAmount,
    active,
  });

  if (!coupon) {
    return NextResponse.json(
      { error: "Coupon rule not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    success: true,
    coupon,
    demo: true,
  });
}

export async function DELETE(
  _request: Request,
  { params }: RouteContext,
) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
    );
  }

  if (!isDevelopmentDemoStaff(staff)) {
    return NextResponse.json(
      { error: "Production coupon deletion is not configured yet." },
      { status: 501 },
    );
  }

  const { couponId } = await params;

  const deleted = deleteDemoCouponRule(couponId);

  if (!deleted) {
    return NextResponse.json(
      { error: "Coupon rule not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    success: true,
    demo: true,
  });
}