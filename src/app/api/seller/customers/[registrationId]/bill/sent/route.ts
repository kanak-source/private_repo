import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { markDemoSellerBillSent } from "@/lib/seller/demo-data";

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

  if (!isDevelopmentDemoStaff(staff)) {
    return NextResponse.json(
      {
        error:
          "Production WhatsApp bill tracking is not configured yet.",
      },
      { status: 501 },
    );
  }

  const registration =
    markDemoSellerBillSent(registrationId);

  if (!registration) {
    return NextResponse.json(
      {
        error:
          "A generated bill is required before it can be marked as sent.",
      },
      { status: 400 },
    );
  }

  return NextResponse.json({
    success: true,
    registration,
    demo: true,
  });
}