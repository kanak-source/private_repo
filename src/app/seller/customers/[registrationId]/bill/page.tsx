import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
} from "lucide-react";

import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";
import { getDemoSellerRegistration } from "@/lib/seller/demo-data";
import PrintBillButton from "@/components/PrintBillButton";
import WhatsAppBillButton from "@/components/WhatsAppBillButton";

type BillPageProps = {
  params: Promise<{ registrationId: string }>;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function formatDate(value?: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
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

  if (!isDevelopmentDemoStaff(staff)) {
    throw new Error(
      "Production bill viewing is not configured yet.",
    );
  }

  const registration =
    getDemoSellerRegistration(registrationId);

  if (!registration) {
    notFound();
  }

  if (
    registration.seller_status !== "verified" ||
    registration.bill_status !== "generated" ||
    !registration.bill_number
  ) {
    redirect(
      `/seller/customers/${encodeURIComponent(
        registrationId,
      )}`,
    );
  }

  const items = registration.verified_items || [];

  return (
    <main className="min-h-screen bg-[#eef0ed] px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-5xl">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={`/seller/customers/${encodeURIComponent(
              registrationId,
            )}`}
            className="inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-orange-700"
          >
            <ArrowLeft size={17} />
            Back to Customer
          </Link>

          <div className="flex flex-wrap gap-3">
  <PrintBillButton />

  <WhatsAppBillButton
    registrationId={registration.id}
    customerName={registration.name}
    phone={registration.phone}
    billNumber={registration.bill_number}
    verifiedAmount={
      registration.verified_purchase_amount ?? 0
    }
    rewardAmount={
      registration.confirmed_coupon_value ?? 0
    }
  />
</div>
        </div>

        <section className="overflow-hidden rounded-3xl bg-white shadow-xl print:rounded-none print:shadow-none">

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

            <div className="grid gap-5 border-b border-gray-200 pb-8 sm:grid-cols-2">

              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
                  Bill To
                </p>

                <h2 className="mt-2 text-xl font-extrabold text-[#20252b]">
                  {registration.name || "Customer"}
                </h2>

                <p className="mt-1 text-sm text-gray-600">
                  +91 {registration.phone}
                </p>

                <p className="mt-1 text-sm text-gray-600">
                  Customer Type:{" "}
                  {registration.customer_type
                    .replaceAll("_", " ")
                    .replace(/\b\w/g, (letter) =>
                      letter.toUpperCase(),
                    )}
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

                <p className="mt-2 text-sm text-gray-600">
                  <strong className="text-[#20252b]">
                    Reference:
                  </strong>{" "}
                  {registration.id}
                </p>
              </div>

            </div>

            <div className="mt-8 overflow-hidden rounded-2xl border border-gray-200">

              <div className="grid grid-cols-12 bg-gray-100 px-5 py-3 text-xs font-bold uppercase tracking-wide text-gray-500">
                <div className="col-span-5">
                  Item
                </div>

                <div className="col-span-2 text-right">
                  Qty
                </div>

                <div className="col-span-2 text-right">
                  Rate
                </div>

                <div className="col-span-3 text-right">
                  Amount
                </div>
              </div>

              {items.map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 border-t border-gray-200 px-5 py-4"
                >
                  <div className="col-span-5 font-bold text-[#20252b]">
                    {item.product_name}
                  </div>

                  <div className="col-span-2 text-right text-gray-700">
                    {item.quantity}
                  </div>

                  <div className="col-span-2 text-right text-gray-700">
                    {inr.format(item.unit_price)}
                  </div>

                  <div className="col-span-3 text-right font-extrabold text-[#20252b]">
                    {inr.format(item.line_total)}
                  </div>
                </div>
              ))}

            </div>

            <div className="mt-8 flex justify-end">

              <div className="w-full max-w-md space-y-3">

                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-600">
                    Verified Purchase Total
                  </span>

                  <strong className="text-[#20252b]">
                    {registration.verified_purchase_amount !=
                    null
                      ? inr.format(
                          registration.verified_purchase_amount,
                        )
                      : "—"}
                  </strong>
                </div>

                <div className="flex justify-between border-b border-gray-200 pb-3">
                  <span className="text-gray-600">
                    KBM Reward
                  </span>

                  <strong className="text-orange-600">
                    {inr.format(
                      registration.confirmed_coupon_value ??
                        0,
                    )}
                  </strong>
                </div>

                <div className="flex justify-between pt-2 text-lg">
                  <span className="font-extrabold text-[#20252b]">
                    Purchase Amount
                  </span>

                  <span className="font-black text-[#20252b]">
                    {registration.verified_purchase_amount !=
                    null
                      ? inr.format(
                          registration.verified_purchase_amount,
                        )
                      : "—"}
                  </span>
                </div>

              </div>
            </div>

            <div className="mt-10 rounded-2xl border border-green-200 bg-green-50 p-5">

              <div className="flex items-center gap-3">
                <BadgeCheck
                  size={24}
                  className="text-green-700"
                />

                <div>
                  <p className="font-extrabold text-green-900">
                    Purchase Verified
                  </p>

                  <p className="mt-1 text-sm text-green-800">
                    This invoice was generated from a
                    seller-verified KBM purchase.
                  </p>
                </div>
              </div>

            </div>

            <footer className="mt-10 border-t border-gray-200 pt-6 text-center">

              <p className="font-extrabold text-[#20252b]">
                Krishna Building Material
              </p>

              <p className="mt-1 text-sm text-gray-500">
                Opposite old RTDC Midway, Mahwa, Tekra,
                Rajasthan 321608
              </p>

              <p className="mt-1 text-sm text-gray-500">
                +91 7728869226
              </p>

              <p className="mt-4 text-xs text-gray-400">
                Thank you for choosing Krishna Building
                Material.
              </p>

            </footer>

          </div>
        </section>
      </div>
    </main>
  );
}