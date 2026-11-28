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

    const documentReference =
      getFirebaseDb()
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

    const data = snapshot.data() ?? {};

    if (
      data.bill_status !== "generated" &&
      data.bill_status !== "sent"
    ) {
      return NextResponse.json(
        {
          error:
            "A generated bill is required before it can be marked as sent.",
        },
        { status: 400 },
      );
    }

    if (
      typeof data.bill_number !== "string" ||
      !data.bill_number.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "Bill number is unavailable.",
        },
        { status: 400 },
      );
    }

    /*
     * Button opens WhatsApp after this API call.
     * This records that the seller initiated
     * sending the invoice through WhatsApp.
     */
    await documentReference.update({
      bill_status: "sent",

      bill_sent_at:
        FieldValue.serverTimestamp(),

      bill_sent_by:
        staff.email,

      bill_sent_channel:
        "whatsapp",

      updated_at:
        FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      success: true,
      billNumber: data.bill_number,
    });
  } catch (error) {
    console.error(
      "WhatsApp bill tracking failed:",
      error,
    );

    return NextResponse.json(
      {
        error:
          "Could not update bill delivery status.",
      },
      { status: 503 },
    );
  }
}