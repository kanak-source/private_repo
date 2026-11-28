import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Download,
} from "lucide-react";

import { getFirebaseDb } from "@/lib/firebase/admin";
import PrintBillButton from "@/components/PrintBillButton";

type PageProps = {
  params: Promise<{
    token: string;
  }>;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function timestampToDate(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    !("toDate" in value) ||
    typeof value.toDate !== "function"
  ) {
    return null;
  }

  const date = value.toDate();

  return date instanceof Date &&
    Number.isFinite(date.getTime())
    ? date
    : null;
}

function formatDate(value: unknown) {
  const date = timestampToDate(value);

  if (!date) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function PublicBillPage({
  params,
}: PageProps) {
  const { token } = await params;

  if (
    !token ||
    !/^[a-f0-9]{48}$/i.test(token)
  ) {
    notFound();
  }

  const snapshot = await getFirebaseDb()
    .collection("customer_registrations")
    .where(
      "bill_public_token",
      "==",
      token,
    )
    .limit(1)
    .get();

  if (snapshot.empty) {
    notFound();
  }

  const document = snapshot.docs[0];
  const data = document.data();

  if (
    data.seller_status !== "verified" ||
    (data.bill_status !== "generated" &&
      data.bill_status !== "sent") ||
    typeof data.bill_number !== "string"
  ) {
    notFound();
  }

  const items =
    Array.isArray(data.verified_items)
      ? data.verified_items
      : [];

  const verifiedAmount =
    typeof data.verified_purchase_amount ===
      "number"
      ? data.verified_purchase_amount
      : 0;

  const rewardAmount =
    typeof data.confirmed_coupon_value ===
      "number"
      ? data.confirmed_coupon_value
      : 0;

  const customerName =
    typeof data.name === "string" &&
    data.name.trim()
      ? data.name.trim()
      : "Customer";

  const phone =
    typeof data.phone === "string"
      ? data.phone
      : "";

  const customerType =
    typeof data.customer_type === "string"
      ? data.customer_type
          .replaceAll("_", " ")
          .replace(/\b\w/g, (letter) =>
            letter.toUpperCase(),
          )
      : "Customer";

  return (
    <main className="min-h-screen bg-[#eef0ed] px-4 py-8 print:bg-white print:p-0">

      <div className="mx-auto max-w-5xl">

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">

          <div>
            <p className="text-sm font-extrabold text-[#20252b]">
              Krishna Building Material
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Your verified purchase invoice
            </p>
          </div>

          <div className="inline-flex items-center gap-2">
            <Download
              size={17}
              className="text-orange-600"
            />

            <PrintBillButton />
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
                  {data.bill_number}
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
                  {customerName}
                </h2>

                {phone && (
                  <p className="mt-1 text-sm text-gray-600">
                    +91 {phone}
                  </p>
                )}

                <p className="mt-1 text-sm text-gray-600">
                  Customer Type:{" "}
                  {customerType}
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
                    data.bill_generated_at,
                  )}

                </p>

                <p className="mt-2 break-all text-sm text-gray-600">

                  <strong className="text-[#20252b]">
                    Reference:
                  </strong>{" "}

                  {document.id}

                </p>

              </div>

            </div>

            <div className="mt-8 overflow-hidden rounded-2xl border border-gray-200">

              <div className="bg-gray-100 px-5 py-3">

                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Purchased Items
                </p>

              </div>

              {items.length > 0 ? (
                items.map(
                  (
                    item: {
                      id?: string;
                      product_name?: string;
                    },
                    index: number,
                  ) => (
                    <div
                      key={
                        item.id ||
                        `item-${index}`
                      }
                      className="border-t border-gray-200 px-5 py-4"
                    >

                      <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
                        Item {index + 1}
                      </p>

                      <p className="mt-1 font-bold text-[#20252b]">
                        {item.product_name ||
                          "Purchased item"}
                      </p>

                    </div>
                  ),
                )
              ) : (
                <div className="border-t border-gray-200 px-5 py-5 text-sm text-gray-500">
                  Purchased items unavailable.
                </div>
              )}

            </div>

            <div className="mt-8 flex justify-end">

              <div className="w-full max-w-md space-y-3">

                <div className="flex justify-between border-b border-gray-200 pb-3">

                  <span className="text-gray-600">
                    Verified Purchase Total
                  </span>

                  <strong className="text-[#20252b]">
                    {inr.format(
                      verifiedAmount,
                    )}
                  </strong>

                </div>

                <div className="flex justify-between border-b border-gray-200 pb-3">

                  <span className="text-gray-600">
                    KBM Reward
                  </span>

                  <strong className="text-orange-600">
                    {inr.format(
                      rewardAmount,
                    )}
                  </strong>

                </div>

                <div className="flex justify-between pt-2 text-lg">

                  <span className="font-extrabold text-[#20252b]">
                    Purchase Amount
                  </span>

                  <span className="font-black text-[#20252b]">
                    {inr.format(
                      verifiedAmount,
                    )}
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
                    seller-verified Krishna Building
                    Material purchase.
                  </p>

                </div>

              </div>

            </div>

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