import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
} from "lucide-react";

import { getAuthorizedStaff } from "@/lib/auth/staff";
import type { SellerRegistration } from "@/lib/seller/types";
import PrintBillButton from "@/components/PrintBillButton";
import WhatsAppBillButton from "@/components/WhatsAppBillButton";

type BillPageProps = {
  params: Promise<{
    registrationId: string;
  }>;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function timestampToIso(value: unknown): string | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("toDate" in value)
  ) {
    return null;
  }

  const toDate = value.toDate;

  if (typeof toDate !== "function") {
    return null;
  }

  const date = toDate.call(value);

  return date instanceof Date &&
    Number.isFinite(date.getTime())
    ? date.toISOString()
    : null;
}

export default async function BillPage({
  params,
}: BillPageProps) {
  const staff = await getAuthorizedStaff();

  const { registrationId } = await params;

  if (!staff) {
    redirect(
      `/staff/login?next=${encodeURIComponent(
        `/seller/customers/${registrationId}/bill`,
      )}`,
    );
  }

  if (
    !registrationId ||
    registrationId.length > 128
  ) {
    notFound();
  }

  /*
   * Load the real customer registration from Firestore.
   * The staff session may currently use the temporary
   * KBM seller login, but business data now comes from
   * Firestore.
   */
  const { getFirebaseDb } = await import(
    "@/lib/firebase/admin"
  );

  const document = await getFirebaseDb()
    .collection("customer_registrations")
    .doc(registrationId)
    .get();

  if (!document.exists) {
    notFound();
  }

  const data = document.data() ?? {};

  const purchaseAmount =
    typeof data.purchase_amount === "number" &&
    Number.isFinite(data.purchase_amount)
      ? data.purchase_amount
      : null;

  const verifiedPurchaseAmount =
    typeof data.verified_purchase_amount === "number" &&
    Number.isFinite(data.verified_purchase_amount)
      ? data.verified_purchase_amount
      : null;

  const confirmedCouponValue =
    typeof data.confirmed_coupon_value === "number" &&
    Number.isFinite(data.confirmed_coupon_value)
      ? data.confirmed_coupon_value
      : null;

  const registration: SellerRegistration = {
    id: document.id,

    name:
      typeof data.name === "string"
        ? data.name
        : "",

    phone:
      typeof data.phone === "string"
        ? data.phone
        : "",

    customer_type:
      typeof data.customer_type === "string"
        ? data.customer_type
        : "",

    purchase_amount: purchaseAmount,

    whatsapp_consent:
      data.whatsapp_consent === true,

    source:
      typeof data.source === "string"
        ? data.source
        : undefined,

    created_at:
      timestampToIso(data.created_at),

    updated_at:
      timestampToIso(data.updated_at),

    seller_status:
      typeof data.seller_status === "string"
        ? data.seller_status
        : "pending",

    amount_status:
      typeof data.amount_status === "string"
        ? data.amount_status
        : "pending",

    bill_status:
      typeof data.bill_status === "string"
        ? data.bill_status
        : "not_generated",

    coupon_status:
      typeof data.coupon_status === "string"
        ? data.coupon_status
        : "pending",

    seller_notification_status:
      data.seller_notification_status === "read"
        ? "read"
        : "unread",

    verified_items:
      Array.isArray(data.verified_items)
        ? data.verified_items
        : [],

    verified_purchase_amount:
      verifiedPurchaseAmount,

    confirmed_coupon_value:
      confirmedCouponValue,

    rejection_reason:
      typeof data.rejection_reason === "string"
        ? data.rejection_reason
        : null,

    seller_note:
      typeof data.seller_note === "string"
        ? data.seller_note
        : null,

    verified_at:
      timestampToIso(data.verified_at),

    rejected_at:
      timestampToIso(data.rejected_at),

    bill_number:
      typeof data.bill_number === "string"
        ? data.bill_number
        : null,

    bill_generated_at:
      timestampToIso(
        data.bill_generated_at,
      ),

    bill_file_name:
      typeof data.bill_file_name === "string"
        ? data.bill_file_name
        : null,

    bill_public_token:
  typeof data.bill_public_token === "string"
    ? data.bill_public_token
    : null,

    bill_sent_at:
      timestampToIso(data.bill_sent_at),
  };

  /*
   * Only verified purchases with a generated bill
   * should be able to open the invoice page.
   */
  if (
    registration.seller_status !== "verified" ||
    (registration.bill_status !== "generated" &&
      registration.bill_status !== "sent") ||
    !registration.bill_number
  ) {
    redirect(
      `/seller/customers/${encodeURIComponent(
        registrationId,
      )}`,
    );
  }

  const items =
    registration.verified_items ?? [];

  return (
    <main className="min-h-screen bg-[#eef0ed] px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-5xl">

        {/* ACTION BAR */}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={`/seller/customers/${encodeURIComponent(
              registrationId,
            )}`}
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-orange-700"
          >
            <ArrowLeft
              size={17}
              aria-hidden="true"
            />

            Back to Customer
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <WhatsAppBillButton
  registrationId={registration.id}
  customerName={
    registration.name || "Customer"
  }
  phone={registration.phone}
  billNumber={registration.bill_number}
  verifiedAmount={
    registration.verified_purchase_amount ??
    registration.purchase_amount ??
    0
  }
  rewardAmount={
    registration.confirmed_coupon_value ?? 0
  }
  publicBillToken={
    registration.bill_public_token || ""
  }
/>

            <PrintBillButton />
          </div>
        </div>

        {/* INVOICE */}

        <section className="overflow-hidden rounded-3xl bg-white shadow-xl print:rounded-none print:shadow-none">

          {/* HEADER */}

          <header className="bg-[#20252b] px-8 py-8 text-white sm:px-12">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">

              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-orange-300">
                  KBM
                </p>

                <h1 className="mt-2 text-3xl font-black tracking-tight">
                  KRISHNA BUILDING MATERIAL
                </h1>

                <p className="mt-2 text-sm text-gray-300">
                  Building Trust. Building Better.
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
                  Customer Invoice
                </p>

                <p className="mt-2 text-xl font-extrabold">
                  {registration.bill_number}
                </p>
              </div>

            </div>
          </header>

          <div className="px-8 py-8 sm:px-12 sm:py-10">

            {/* CUSTOMER + INVOICE DETAILS */}

            <div className="grid gap-5 border-b border-gray-200 pb-8 sm:grid-cols-2">

              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
                  Bill To
                </p>

                <h2 className="mt-2 text-xl font-extrabold text-[#20252b]">
                  {registration.name ||
                    "Customer"}
                </h2>

                <p className="mt-1 text-sm text-gray-600">
                  +91 {registration.phone}
                </p>

                <p className="mt-1 text-sm text-gray-600">
                  Customer Type:{" "}
                  {registration.customer_type
                    ? registration.customer_type
                        .replaceAll("_", " ")
                        .replace(
                          /\b\w/g,
                          (letter) =>
                            letter.toUpperCase(),
                        )
                    : "Customer"}
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
                  Invoice Details
                </p>

                <p className="mt-2 text-sm text-gray-600">
                  <strong className="text-[#20252b]">
                    Invoice Date:
                  </strong>{" "}
                  {formatDate(
                    registration.bill_generated_at,
                  )}
                </p>

                <p className="mt-2 break-all text-sm text-gray-600">
                  <strong className="text-[#20252b]">
                    Reference:
                  </strong>{" "}
                  {registration.id}
                </p>
              </div>

            </div>

            {/* PURCHASED ITEMS */}

            <div className="mt-8 overflow-hidden rounded-2xl border border-gray-200">

              <div className="bg-gray-100 px-5 py-3">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Purchased Items
                </p>
              </div>

              {items.length > 0 ? (
                items.map((item, index) => (
                    <div
                      key={item.id}
                      className="border-t border-gray-200 px-5 py-4"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">

                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
                            Item {index + 1}
                          </p>

                          <p className="mt-1 font-bold text-[#20252b]">
                            {item.product_name}
                          </p>
                        </div>

                        {/* Backward compatibility for older records */}

                        {typeof item.quantity === "number" &&
  typeof item.unit_price === "number" &&
  typeof item.line_total === "number" && (
    <div className="sm:text-right">
      <p className="text-sm text-gray-600">
        {item.quantity} ×{" "}
        {inr.format(item.unit_price)}
      </p>

      <p className="mt-1 font-extrabold text-[#20252b]">
        {inr.format(item.line_total)}
      </p>
    </div>
  )}

                      </div>
                    </div>
                                  ))
              ) : (
  <div className="border-t border-gray-200 px-5 py-5">
    <p className="font-bold text-[#20252b]">
      Quick Approval
    </p>

    <p className="mt-1 text-sm text-gray-500">
      Item-level purchase details were not recorded for this approval.
    </p>
  </div>
)}

            </div>

            {/* TOTALS */}

            <div className="mt-8 flex justify-end">

              <div className="w-full max-w-md space-y-3">

                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-600">
                    Verified Purchase Total
                  </span>

                  <strong className="text-[#20252b]">
                    {registration
                      .verified_purchase_amount !=
                    null
                      ? inr.format(
                          registration
                            .verified_purchase_amount,
                        )
                      : "—"}
                  </strong>
                </div>

                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-600">
                    KBM Reward
                  </span>

                  <strong className="text-orange-600">
                    {registration
                      .confirmed_coupon_value !=
                    null
                      ? inr.format(
                          registration
                            .confirmed_coupon_value,
                        )
                      : "—"}
                  </strong>
                </div>

                <div className="flex justify-between pt-2 text-lg">
                  <span className="font-extrabold text-[#20252b]">
                    Purchase Amount
                  </span>

                  <span className="font-black text-[#20252b]">
                    {registration
                      .verified_purchase_amount !=
                    null
                      ? inr.format(
                          registration
                            .verified_purchase_amount,
                        )
                      : "—"}
                  </span>
                </div>

              </div>
            </div>

            {/* VERIFIED STATUS */}

            <div className="mt-10 rounded-2xl border border-green-200 bg-green-50 p-5">

              <div className="flex items-center gap-3">

                <BadgeCheck
                  size={24}
                  className="text-green-700"
                  aria-hidden="true"
                />

                <div>
                  <p className="font-extrabold text-green-900">
                    Purchase Verified
                  </p>

                  <p className="mt-1 text-sm text-green-800">
                    This invoice was generated
                    from a seller-verified KBM
                    purchase.
                  </p>
                </div>

              </div>

            </div>

            {/* FOOTER */}

            <footer className="mt-10 border-t border-gray-200 pt-6 text-center">

              <p className="font-extrabold text-[#20252b]">
                Krishna Building Material
              </p>

              <p className="mt-1 text-sm text-gray-500">
                Opposite old RTDC Midway,
                Mahwa, Tekra, Rajasthan 321608
              </p>

              <p className="mt-1 text-sm text-gray-500">
                +91 7728869226
              </p>

              <p className="mt-4 text-xs text-gray-400">
                Thank you for choosing Krishna
                Building Material.
              </p>

            </footer>

          </div>
        </section>
      </div>
    </main>
  );
}