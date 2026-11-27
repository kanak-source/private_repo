import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { getDemoSellerRegistrations } from "@/lib/seller/demo-data";

function csvCell(value: unknown) {
  const text =
    value === null || value === undefined
      ? ""
      : String(value);

  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    return new Response("Staff authorization required.", {
      status: 401,
    });
  }

  if (!isDevelopmentDemoStaff(staff)) {
    return new Response(
      "Production CSV export is not configured yet.",
      { status: 501 },
    );
  }

  const registrations = getDemoSellerRegistrations();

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
    "Rejection Reason",
    "Seller Note",
  ];

  const rows = registrations.map((registration) => {
    const purchasedItems =
      registration.verified_items
        ?.map(
          (item) =>
            `${item.product_name} | Qty ${item.quantity} | Rate ${item.unit_price} | Total ${item.line_total}`,
        )
        .join(" ; ") ?? "";

    return [
      registration.id,
      registration.name,
      registration.phone,
      registration.customer_type,
      registration.purchase_amount ?? "",
      registration.verified_purchase_amount ?? "",
      purchasedItems,
      registration.confirmed_coupon_value ?? "",
      registration.seller_status,
      registration.amount_status,
      registration.coupon_status,
      registration.bill_number ?? "",
      registration.bill_status,
      registration.whatsapp_consent ? "Yes" : "No",
      registration.created_at ?? "",
      registration.verified_at ?? "",
      registration.rejected_at ?? "",
      registration.rejection_reason ?? "",
      registration.seller_note ?? "",
    ];
  });

  const csv = [
    headers.map(csvCell).join(","),
    ...rows.map((row) =>
      row.map(csvCell).join(","),
    ),
  ].join("\n");

  const date = new Date()
    .toISOString()
    .slice(0, 10);

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type":
        "text/csv; charset=utf-8",
      "Content-Disposition":
        `attachment; filename="KBM-Customers-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}