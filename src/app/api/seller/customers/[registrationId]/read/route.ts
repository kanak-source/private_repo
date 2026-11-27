import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { getFirebaseDb } from "@/lib/firebase/admin";
import { markDemoSellerRegistrationRead } from "@/lib/seller/demo-data";

type RouteContext = { params: Promise<{ registrationId: string }> };

export async function POST(_request: Request, { params }: RouteContext) {
  const staff = await getAuthorizedStaff();
  if (!staff) {
    return NextResponse.json({ error: "Staff authorization required." }, { status: 401 });
  }

  const { registrationId } = await params;
  if (!registrationId || registrationId.length > 128) {
    return NextResponse.json({ error: "Invalid customer reference." }, { status: 400 });
  }
  if (isDevelopmentDemoStaff(staff)) {
    if (!markDemoSellerRegistrationRead(registrationId)) {
      return NextResponse.json({ error: "Customer registration not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, demo: true });
  }

  try {
    const document = getFirebaseDb()
      .collection("customer_registrations")
      .doc(registrationId);
    const snapshot = await document.get();
    if (!snapshot.exists) {
      return NextResponse.json({ error: "Customer registration not found." }, { status: 404 });
    }

    await document.update({
      seller_notification_status: "read",
      seller_notification_read_at: FieldValue.serverTimestamp(),
      seller_notification_read_by: staff.email,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Seller notification update failed:", error);
    return NextResponse.json({ error: "Could not update notification status." }, { status: 503 });
  }
}
