import { NextResponse } from "next/server";
import { getAuthorizedStaff } from "@/lib/auth/staff";

type RouteContext = {
  params: Promise<{
    registrationId: string;
  }>;
};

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

    const documentReference = getFirebaseDb()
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

    await documentReference.update({
      seller_notification_status: "read",

      seller_notification_read_at:
        FieldValue.serverTimestamp(),

      seller_notification_read_by:
        staff.email,

      updated_at:
        FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      ok: true,
    });
  } catch (error) {
    console.error(
      "Seller notification update failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not update notification status.",
      },
      { status: 503 },
    );
  }
}