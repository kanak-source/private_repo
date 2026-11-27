import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import {
  generateDemoSellerBill,
  getDemoSellerRegistration,
} from "@/lib/seller/demo-data";

type RouteContext = {
  params: Promise<{ registrationId: string }>;
};

export async function POST(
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

  const { registrationId } = await params;

  if (!registrationId || registrationId.length > 128) {
    return NextResponse.json(
      { error: "Invalid customer reference." },
      { status: 400 },
    );
  }

  if (isDevelopmentDemoStaff(staff)) {
    const existing =
      getDemoSellerRegistration(registrationId);

    if (!existing) {
      return NextResponse.json(
        { error: "Customer registration not found." },
        { status: 404 },
      );
    }

    if (
      existing.seller_status !== "verified" ||
      existing.amount_status !== "verified"
    ) {
      return NextResponse.json(
        {
          error:
            "Purchase must be verified before generating a bill.",
        },
        { status: 400 },
      );
    }

    const registration =
      generateDemoSellerBill(registrationId);

    if (!registration) {
      return NextResponse.json(
        { error: "Could not generate this bill." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      registration,
      billUrl:
        `/seller/customers/${encodeURIComponent(
          registrationId,
        )}/bill`,
      demo: true,
    });
  }

  return NextResponse.json(
    {
      error:
        "Production bill generation is not configured yet.",
    },
    { status: 501 },
  );
}