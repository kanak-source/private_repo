import { getAuthorizedStaff } from "@/lib/auth/staff";
import { getFirebaseDb } from "@/lib/firebase/admin";

function csvCell(value: unknown) {
  const text =
    value === null || value === undefined
      ? ""
      : String(value);

  return `"${text.replaceAll('"', '""')}"`;
}

function timestampToIso(value: unknown): string {
  if (
    !value ||
    typeof value !== "object" ||
    !("toDate" in value)
  ) {
    return "";
  }

  const toDate = value.toDate;

  if (typeof toDate !== "function") {
    return "";
  }

  const date = toDate.call(value);

  return date instanceof Date &&
    Number.isFinite(date.getTime())
    ? date.toISOString()
    : "";
}

export async function GET() {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return new Response(
      "Staff authorization required.",
      {
        status: 401,
      },
    );
  }

  try {
    const snapshot = await getFirebaseDb()
      .collection("customer_registrations")
      .get();

    const registrations = snapshot.docs
      .map((document) => {
        const data = document.data();

        return {
          id: document.id,
          data,
        };
      })
      .sort((a, b) => {
        const aDate = timestampToIso(
          a.data.created_at,
        );

        const bDate = timestampToIso(
          b.data.created_at,
        );

        return (
          Date.parse(bDate || "1970-01-01") -
          Date.parse(aDate || "1970-01-01")
        );
      });

    const headers = [
      "Reference ID",
      "Customer Name",
      "Mobile Number",
      "Customer Type",
      "Claimed Amount",
      "Verified Amount",
      "Purchased Items",
      "Confirmed Reward",
      "Seller Status",
      "Amount Status",
      "Coupon Status",
      "Bill Number",
      "Bill Status",
      "WhatsApp Consent",
      "Submitted At",
      "Verified At",
      "Rejected At",
      "Bill Generated At",
      "Bill Sent At",
      "Rejection Reason",
      "Seller Note",
    ];

    const rows = registrations.map(
      ({ id, data }) => {
        const purchasedItems =
          Array.isArray(
            data.verified_items,
          )
            ? data.verified_items
                .map((item: unknown) => {
                  if (
                    !item ||
                    typeof item !== "object"
                  ) {
                    return "";
                  }

                  const product =
                    item as Record<
                      string,
                      unknown
                    >;

                  return typeof product.product_name ===
                    "string"
                    ? product.product_name.trim()
                    : "";
                })
                .filter(Boolean)
                .join(" ; ")
            : "";

        return [
          id,

          typeof data.name === "string"
            ? data.name
            : "",

          typeof data.phone === "string"
            ? data.phone
            : "",

          typeof data.customer_type ===
          "string"
            ? data.customer_type
            : "",

          typeof data.purchase_amount ===
          "number"
            ? data.purchase_amount
            : "",

          typeof data
            .verified_purchase_amount ===
          "number"
            ? data
                .verified_purchase_amount
            : "",

          purchasedItems,

          typeof data
            .confirmed_coupon_value ===
          "number"
            ? data
                .confirmed_coupon_value
            : "",

          typeof data.seller_status ===
          "string"
            ? data.seller_status
            : "",

          typeof data.amount_status ===
          "string"
            ? data.amount_status
            : "",

          typeof data.coupon_status ===
          "string"
            ? data.coupon_status
            : "",

          typeof data.bill_number ===
          "string"
            ? data.bill_number
            : "",

          typeof data.bill_status ===
          "string"
            ? data.bill_status
            : "",

          data.whatsapp_consent === true
            ? "Yes"
            : "No",

          timestampToIso(
            data.created_at,
          ),

          timestampToIso(
            data.verified_at,
          ),

          timestampToIso(
            data.rejected_at,
          ),

          timestampToIso(
            data.bill_generated_at,
          ),

          timestampToIso(
            data.bill_sent_at,
          ),

          typeof data.rejection_reason ===
          "string"
            ? data.rejection_reason
            : "",

          typeof data.seller_note ===
          "string"
            ? data.seller_note
            : "",
        ];
      },
    );

    const csv = [
      headers
        .map(csvCell)
        .join(","),

      ...rows.map((row) =>
        row
          .map(csvCell)
          .join(","),
      ),
    ].join("\n");

    /*
     * UTF-8 BOM helps Excel correctly recognise
     * characters such as the rupee symbol.
     */
    const csvWithBom =
      `\uFEFF${csv}`;

    const date = new Date()
      .toISOString()
      .slice(0, 10);

    return new Response(csvWithBom, {
      status: 200,

      headers: {
        "Content-Type":
          "text/csv; charset=utf-8",

        "Content-Disposition":
          `attachment; filename="KBM-Customers-${date}.csv"`,

        "Cache-Control":
          "private, no-store",
      },
    });
  } catch (error) {
    console.error(
      "Seller CSV export failed:",
      error,
    );

    return new Response(
      "Could not export customer records.",
      {
        status: 503,
      },
    );
  }
}