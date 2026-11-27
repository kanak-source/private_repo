import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import {
  createDemoCouponRule,
  getDemoCouponRules,
} from "@/lib/rewards/demo-coupon-data";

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

export async function GET() {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
    );
  }

  if (isDevelopmentDemoStaff(staff)) {
    return NextResponse.json({
      coupons: getDemoCouponRules(),
      demo: true,
    });
  }

  return NextResponse.json(
    {
      error:
        "Production coupon management is not configured yet.",
    },
    { status: 501 },
  );
}

export async function POST(request: Request) {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return NextResponse.json(
      { error: "Staff authorization required." },
      { status: 401 },
    );
  }

  if (!isDevelopmentDemoStaff(staff)) {
    return NextResponse.json(
      {
        error:
          "Production coupon management is not configured yet.",
      },
      { status: 501 },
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

  if (!name) {
    return NextResponse.json(
      { error: "Coupon name is required." },
      { status: 400 },
    );
  }

  if (!Number.isFinite(minAmount) || minAmount <= 0) {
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
    (!Number.isFinite(maxAmountExclusive) ||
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

  if (!Number.isFinite(rewardAmount) || rewardAmount <= 0) {
    return NextResponse.json(
      { error: "Reward amount must be greater than zero." },
      { status: 400 },
    );
  }

  const existingRules = getDemoCouponRules().filter(
    (rule) => rule.active,
  );

  const overlap = existingRules.some((rule) =>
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

  const coupon = createDemoCouponRule({
    name,
    minAmount,
    maxAmountExclusive,
    rewardAmount,
  });

  return NextResponse.json(
    {
      success: true,
      coupon,
      demo: true,
    },
    { status: 201 },
  );
}