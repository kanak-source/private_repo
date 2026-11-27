"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock3,
  ExternalLink,
  Plus,
  Trash2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { SellerRegistration } from "@/lib/seller/types";

const customerTypeLabels: Record<string, string> = {
  first_time: "First-time Customer",
  regular: "Regular Customer",
  mistri: "Mistri",
  contractor: "Thekedar",
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

type PurchaseItem = {
  id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
};

type ManagedCouponRule = {
  id: string;
  name: string;
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
  active: boolean;
};

function formatDate(value: string | null) {
  if (!value) return "Date unavailable";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function readable(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function SellerCustomerDetail({
  registrationId,
}: {
  registrationId: string;
}) {
  const router = useRouter();

  const [registration, setRegistration] =
    useState<SellerRegistration | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [managedCoupons, setManagedCoupons] = useState<ManagedCouponRule[]>([]);
  const [generatingBill, setGeneratingBill] = useState(false);
const [billError, setBillError] = useState("");

  const [verificationMode, setVerificationMode] = useState<
    "none" | "verify" | "reject"
  >("none");

  const [items, setItems] = useState<PurchaseItem[]>([
    {
      id: 1,
      product_name: "",
      quantity: 1,
      unit_price: 0,
    },
  ]);

  const [finalAmount, setFinalAmount] = useState<number>(0);

  const [rejectionReason, setRejectionReason] = useState("");
  const [sellerNote, setSellerNote] = useState("");
  const [saving, setSaving] = useState(false);
const [actionError, setActionError] = useState("");
const [actionSuccess, setActionSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const readResponse = await fetch(
          `/api/seller/customers/${encodeURIComponent(
            registrationId,
          )}/read`,
          { method: "POST" },
        );

        if (readResponse.status === 401) {
          router.replace(
            `/staff/login?next=${encodeURIComponent(
              `/seller/customers/${registrationId}`,
            )}`,
          );
          return;
        }

        if (!readResponse.ok) {
          const result = await readResponse.json();

          throw new Error(
            result.error || "Could not open this customer record.",
          );
        }

        const response = await fetch(
          `/api/seller/customers/${encodeURIComponent(registrationId)}`,
          { cache: "no-store" },
        );

        if (response.status === 401) {
          router.replace(
            `/staff/login?next=${encodeURIComponent(
              `/seller/customers/${registrationId}`,
            )}`,
          );
          return;
        }

        const couponResponse = await fetch("/api/seller/coupons", {
  cache: "no-store",
});

if (couponResponse.ok) {
  const couponResult = await couponResponse.json();

  if (active) {
    setManagedCoupons(couponResult.coupons || []);
  }
}

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "Could not load this customer.",
          );
        }

        if (active) {
          setRegistration(result.registration as SellerRegistration);
        }
      } catch (error) {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not load this customer.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [registrationId, router]);
function getManagedCoupon(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  return (
    managedCoupons.find(
      (rule) =>
        rule.active &&
        amount >= rule.minAmount &&
        (rule.maxAmountExclusive === null ||
          amount < rule.maxAmountExclusive),
    ) ?? null
  );
}

  const coupon =
  registration?.purchase_amount === null || !registration
    ? null
    : getManagedCoupon(registration.purchase_amount);

  const calculatedTotal = items.reduce((total, item) => {
    return total + item.quantity * item.unit_price;
  }, 0);

  const verifiedCoupon =
  finalAmount > 0 ? getManagedCoupon(finalAmount) : null;

  function updateItem(
    id: number,
    field: "product_name" | "quantity" | "unit_price",
    value: string | number,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      {
        id: Date.now(),
        product_name: "",
        quantity: 1,
        unit_price: 0,
      },
    ]);
  }

  function removeItem(id: number) {
    setItems((current) => {
      if (current.length === 1) {
        return current;
      }

      return current.filter((item) => item.id !== id);
    });
  }

  function useCalculatedTotal() {
    setFinalAmount(calculatedTotal);
  }
  async function handleVerifyPurchase() {
  if (saving) return;

  if (finalAmount <= 0) {
    setActionError("Final verified amount must be greater than zero.");
    return;
  }

  if (
    items.some(
      (item) =>
        !item.product_name.trim() ||
        item.quantity <= 0 ||
        item.unit_price < 0,
    )
  ) {
    setActionError("Please complete all purchased item details.");
    return;
  }

  setSaving(true);
  setActionError("");
  setActionSuccess("");

  try {
    const response = await fetch(
      `/api/seller/customers/${encodeURIComponent(registrationId)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "verify",
          verified_purchase_amount: finalAmount,
          verified_items: items.map((item) => ({
            id: String(item.id),
            product_name: item.product_name.trim(),
            quantity: item.quantity,
            unit_price: item.unit_price,
          })),
        }),
      },
    );

    const result = await response.json();

    if (response.status === 401) {
      router.replace(
        `/staff/login?next=${encodeURIComponent(
          `/seller/customers/${registrationId}`,
        )}`,
      );
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.error || "Could not verify this purchase.",
      );
    }

    if (result.registration) {
      setRegistration(result.registration as SellerRegistration);
    }

    setActionSuccess("Purchase verified successfully.");
    setVerificationMode("none");

    router.refresh();
  } catch (error) {
    setActionError(
      error instanceof Error
        ? error.message
        : "Could not verify this purchase.",
    );
  } finally {
    setSaving(false);
  }
}

async function handleRejectClaim() {
  if (saving) return;

  if (!rejectionReason) {
    setActionError("Please select a rejection reason.");
    return;
  }

  setSaving(true);
  setActionError("");
  setActionSuccess("");

  try {
    const response = await fetch(
      `/api/seller/customers/${encodeURIComponent(registrationId)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "reject",
          rejection_reason: rejectionReason,
          seller_note: sellerNote.trim(),
        }),
      },
    );

    const result = await response.json();

    if (response.status === 401) {
      router.replace(
        `/staff/login?next=${encodeURIComponent(
          `/seller/customers/${registrationId}`,
        )}`,
      );
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.error || "Could not reject this claim.",
      );
    }

    if (result.registration) {
      setRegistration(result.registration as SellerRegistration);
    }

    setActionSuccess("Customer claim rejected.");
    setVerificationMode("none");

    router.refresh();
  } catch (error) {
    setActionError(
      error instanceof Error
        ? error.message
        : "Could not reject this claim.",
    );
  } finally {
    setSaving(false);
  }
}
async function handleGenerateBill() {
  if (generatingBill) return;

  setGeneratingBill(true);
  setBillError("");

  try {
    const response = await fetch(
      `/api/seller/customers/${encodeURIComponent(
        registrationId,
      )}/bill`,
      {
        method: "POST",
      },
    );

    const result = await response.json();

    if (response.status === 401) {
      router.replace(
        `/staff/login?next=${encodeURIComponent(
          `/seller/customers/${registrationId}`,
        )}`,
      );
      return;
    }

    if (!response.ok) {
      throw new Error(
        result.error || "Could not generate bill.",
      );
    }

    if (result.registration) {
      setRegistration(
        result.registration as SellerRegistration,
      );
    }

    if (result.billUrl) {
      router.push(result.billUrl);
    }
  } catch (error) {
    setBillError(
      error instanceof Error
        ? error.message
        : "Could not generate bill.",
    );
  } finally {
    setGeneratingBill(false);
  }
}
  return (
    <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/seller"
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-gray-600 transition-colors hover:text-orange-700"
        >
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Seller Dashboard
        </Link>

        <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xl">
          <div className="bg-[#20252b] px-6 py-7 text-white sm:px-9">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
              KRISHNA BUILDING MATERIAL
            </p>

            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Customer Registration
            </h1>

            <p className="mt-1 text-sm text-gray-300">
              Seller purchase verification
            </p>
          </div>

          {loading ? (
            <div
              role="status"
              className="grid min-h-64 place-items-center p-8 text-sm font-medium text-gray-500"
            >
              <span className="flex items-center gap-3">
                <span className="size-5 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                Loading customer details...
              </span>
            </div>
          ) : error ? (
            <div className="p-8 sm:p-10">
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
              >
                <p className="font-bold">Customer details unavailable</p>
                <p className="mt-1">{error}</p>
              </div>
            </div>
          ) : registration ? (
            <div className="p-6 sm:p-9">
              <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Customer
                  </p>

                  <h2 className="mt-1 text-2xl font-extrabold text-[#20252b]">
                    {registration.name || "Name not provided"}
                  </h2>

                  <p className="mt-1 text-sm text-gray-600">
                    {customerTypeLabels[registration.customer_type] ||
                      registration.customer_type ||
                      "Customer"}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                    registration.seller_notification_status === "unread"
                      ? "bg-orange-100 text-orange-800"
                      : "bg-green-100 text-green-800"
                  }`}
                >
                  {registration.seller_notification_status === "unread" ? (
                    <Clock3 size={14} aria-hidden="true" />
                  ) : (
                    <Check size={14} aria-hidden="true" />
                  )}

                  Notification{" "}
                  {readable(registration.seller_notification_status)}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailCard label="Mobile number">
                  <a
                    href={`tel:${registration.phone}`}
                    className="text-orange-700 hover:underline"
                  >
                    +91 {registration.phone}{" "}
                    <ExternalLink
                      className="inline"
                      size={13}
                      aria-hidden="true"
                    />
                  </a>
                </DetailCard>

                <DetailCard label="Claimed purchase amount">
                  {registration.purchase_amount === null
                    ? "Not available"
                    : inr.format(registration.purchase_amount)}
                </DetailCard>

                <DetailCard label="Potential reward">
  {coupon
    ? registration.seller_status === "pending"
      ? `${inr.format(coupon.rewardAmount)} · Pending verification`
      : inr.format(coupon.rewardAmount)
    : "Not available"}
</DetailCard>
{registration.seller_status === "verified" && (
  <>
    <DetailCard label="Verified purchase amount">
      {registration.verified_purchase_amount != null
        ? inr.format(registration.verified_purchase_amount)
        : "Not available"}
    </DetailCard>

    <DetailCard label="Confirmed reward">
      {registration.confirmed_coupon_value != null
        ? inr.format(registration.confirmed_coupon_value)
        : "Not available"}
    </DetailCard>
  </>
)}

                <DetailCard label="WhatsApp consent">
                  {registration.whatsapp_consent ? "Given" : "Not given"}
                </DetailCard>

                <DetailCard label="Seller status">
                  {readable(registration.seller_status)}
                </DetailCard>

                <DetailCard label="Amount status">
                  {readable(registration.amount_status)}
                </DetailCard>

                <DetailCard label="Bill status">
                  {readable(registration.bill_status)}
                </DetailCard>

                <DetailCard label="Coupon status">
                  {readable(registration.coupon_status)}
                </DetailCard>

                <DetailCard label="Submitted">
                  {formatDate(registration.created_at)}
                </DetailCard>

                <DetailCard label="Registration / reference ID">
                  <span className="break-all font-mono text-sm">
                    {registration.id}
                  </span>
                </DetailCard>
              </div>
              {actionSuccess && (
  <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-bold text-green-800">
    {actionSuccess}
  </div>
)}

{actionError && (
  <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
    {actionError}
  </div>
)}
              {/* PURCHASE VERIFICATION */}

              <section className="mt-8 rounded-3xl border border-gray-200 bg-gray-50 p-5 sm:p-7">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-orange-100 p-2 text-orange-700">
                    <ShieldCheck size={22} />
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold text-[#20252b]">
                      Purchase Verification
                    </h3>

                    <p className="mt-1 text-sm text-gray-600">
                      Verify the actual purchase before approving the
                      customer&apos;s KBM reward.
                    </p>
                  </div>
                </div>
{billError && (
  <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
    {billError}
  </div>
)}

<div className="mt-6">
  {registration.bill_status === "generated" &&
  registration.bill_number ? (
    <button
      type="button"
      onClick={() =>
        router.push(
          `/seller/customers/${encodeURIComponent(
            registration.id,
          )}/bill`,
        )
      }
      className="w-full rounded-xl bg-[#20252b] px-5 py-3.5 font-extrabold text-white hover:bg-black"
    >
      View KBM Bill · {registration.bill_number}
    </button>
  ) : (
    <button
      type="button"
      onClick={handleGenerateBill}
      disabled={generatingBill}
      className="w-full rounded-xl bg-orange-600 px-5 py-3.5 font-extrabold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {generatingBill
        ? "Generating Bill..."
        : "Generate KBM Bill"}
    </button>
  )}
</div>
                {verificationMode === "none" &&
  registration.seller_status === "pending" && (
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setVerificationMode("verify")}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 font-bold text-white transition hover:bg-orange-700"
                    >
                      <ShieldCheck size={18} />
                      Verify Purchase
                    </button>

                    <button
                      type="button"
                      onClick={() => setVerificationMode("reject")}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-5 py-3 font-bold text-red-700 transition hover:bg-red-50"
                    >
                      <XCircle size={18} />
                      Reject Claim
                    </button>
                  </div>
                )}
{registration.seller_status === "verified" && (
  <div className="mt-6">
    <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
      <div className="flex items-center gap-3">
        <div className="rounded-full bg-green-100 p-2 text-green-700">
          <Check size={20} />
        </div>

        <div>
          <p className="font-extrabold text-green-900">
            Purchase Verified
          </p>

          <p className="mt-1 text-sm text-green-800">
            This purchase has been verified by the KBM seller.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-4">
          <p className="text-xs font-bold uppercase text-gray-500">
            Verified Amount
          </p>

          <p className="mt-2 text-xl font-extrabold text-[#20252b]">
            {registration.verified_purchase_amount != null
              ? inr.format(registration.verified_purchase_amount)
              : "Not available"}
          </p>
        </div>

        <div className="rounded-xl bg-white p-4">
          <p className="text-xs font-bold uppercase text-gray-500">
            Confirmed KBM Reward
          </p>

          <p className="mt-2 text-xl font-extrabold text-orange-600">
            {registration.confirmed_coupon_value != null
              ? inr.format(registration.confirmed_coupon_value)
              : "Not available"}
          </p>
        </div>
      </div>
    </div>

    {registration.verified_items &&
      registration.verified_items.length > 0 && (
        <div className="mt-5">
          <h4 className="font-extrabold text-[#20252b]">
            Purchased Items
          </h4>

          <div className="mt-3 space-y-3">
            {registration.verified_items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-bold text-[#20252b]">
                    {item.product_name}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    {item.quantity} × {inr.format(item.unit_price)}
                  </p>
                </div>

                <p className="font-extrabold text-[#20252b]">
                  {inr.format(item.line_total)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
  </div>
)}
{registration.seller_status === "rejected" && (
  <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5">
    <div className="flex items-center gap-3">
      <XCircle size={22} className="text-red-700" />

      <div>
        <p className="font-extrabold text-red-900">
          Customer Claim Rejected
        </p>

        <p className="mt-1 text-sm text-red-800">
          This purchase claim was not approved by the seller.
        </p>
      </div>
    </div>

    <div className="mt-5 rounded-xl bg-white p-4">
      <p className="text-xs font-bold uppercase text-gray-500">
        Rejection Reason
      </p>

      <p className="mt-2 font-bold text-[#20252b]">
        {registration.rejection_reason
          ? readable(registration.rejection_reason)
          : "Not provided"}
      </p>
    </div>

    {registration.seller_note && (
      <div className="mt-3 rounded-xl bg-white p-4">
        <p className="text-xs font-bold uppercase text-gray-500">
          Internal Seller Note
        </p>

        <p className="mt-2 text-sm font-medium text-[#20252b]">
          {registration.seller_note}
        </p>
      </div>
    )}
  </div>
)}
                {/* VERIFY MODE */}

                {verificationMode === "verify" && (
                  <div className="mt-7">
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold text-[#20252b]">
                        Purchased Items
                      </h4>

                      <button
                        type="button"
                        onClick={() => setVerificationMode("none")}
                        className="text-sm font-bold text-gray-500 hover:text-gray-800"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="mt-4 space-y-4">
                      {items.map((item) => {
                        const lineTotal =
                          item.quantity * item.unit_price;

                        return (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-gray-200 bg-white p-4"
                          >
                            <div className="grid gap-4 sm:grid-cols-12">
                              <div className="sm:col-span-5">
                                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                  Product
                                </label>

                                <input
                                  type="text"
                                  value={item.product_name}
                                  onChange={(event) =>
                                    updateItem(
                                      item.id,
                                      "product_name",
                                      event.target.value,
                                    )
                                  }
                                  placeholder="e.g. Cement"
                                  className="mt-2 w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-orange-500"
                                />
                              </div>

                              <div className="sm:col-span-2">
                                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                  Qty
                                </label>

                                <input
                                  type="number"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(event) =>
                                    updateItem(
                                      item.id,
                                      "quantity",
                                      Math.max(
                                        1,
                                        Number(event.target.value),
                                      ),
                                    )
                                  }
                                  className="mt-2 w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-orange-500"
                                />
                              </div>

                              <div className="sm:col-span-3">
                                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                  Unit Price
                                </label>

                                <input
                                  type="number"
                                  min="0"
                                  value={item.unit_price}
                                  onChange={(event) =>
                                    updateItem(
                                      item.id,
                                      "unit_price",
                                      Math.max(
                                        0,
                                        Number(event.target.value),
                                      ),
                                    )
                                  }
                                  className="mt-2 w-full rounded-xl border border-gray-300 px-3 py-2.5 outline-none focus:border-orange-500"
                                />
                              </div>

                              <div className="flex items-end justify-between gap-2 sm:col-span-2">
                                <div>
                                  <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                    Total
                                  </p>

                                  <p className="mt-3 font-extrabold text-[#20252b]">
                                    {inr.format(lineTotal)}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => removeItem(item.id)}
                                  disabled={items.length === 1}
                                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                                  aria-label="Remove item"
                                >
                                  <Trash2 size={17} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={addItem}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2.5 text-sm font-bold text-orange-800 hover:bg-orange-100"
                    >
                      <Plus size={17} />
                      Add Item
                    </button>

                    <div className="mt-6 rounded-2xl bg-[#20252b] p-5 text-white">
                      <div className="flex justify-between gap-4">
                        <span className="text-gray-300">
                          Customer claimed
                        </span>

                        <strong>
                          {registration.purchase_amount === null
                            ? "N/A"
                            : inr.format(
                                registration.purchase_amount,
                              )}
                        </strong>
                      </div>

                      <div className="mt-3 flex justify-between gap-4">
                        <span className="text-gray-300">
                          Calculated items total
                        </span>

                        <strong>
                          {inr.format(calculatedTotal)}
                        </strong>
                      </div>

                      <button
                        type="button"
                        onClick={useCalculatedTotal}
                        className="mt-4 text-sm font-bold text-orange-300 hover:text-orange-200"
                      >
                        Use calculated total as verified amount
                      </button>

                      <div className="mt-5">
                        <label className="text-xs font-bold uppercase tracking-wide text-gray-300">
                          Final Verified Amount
                        </label>

                        <input
                          type="number"
                          min="0"
                          value={finalAmount}
                          onChange={(event) =>
                            setFinalAmount(
                              Math.max(
                                0,
                                Number(event.target.value),
                              ),
                            )
                          }
                          className="mt-2 w-full rounded-xl border border-gray-600 bg-white px-4 py-3 text-lg font-extrabold text-[#20252b] outline-none focus:border-orange-500"
                        />
                      </div>

                      <div className="mt-5 flex justify-between border-t border-gray-600 pt-4">
                        <span>Confirmed reward</span>

                        <strong className="text-orange-300">
                          {verifiedCoupon
                            ? inr.format(
                                verifiedCoupon.rewardAmount,
                              )
                            : "Not available"}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleVerifyPurchase}
                      disabled={
                        saving ||
                        finalAmount <= 0 ||
                        items.some(
                          (item) =>
                            !item.product_name.trim() ||
                            item.quantity <= 0 ||
                            item.unit_price < 0,
                        )
                      }
                      className="mt-5 w-full rounded-xl bg-green-700 px-5 py-3.5 font-extrabold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {saving ? "Saving..." : "Confirm Verified Purchase"}
                    </button>
                  </div>
                )}

                {/* REJECT MODE */}

                {verificationMode === "reject" && (
                  <div className="mt-7">
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold text-red-800">
                        Reject Customer Claim
                      </h4>

                      <button
                        type="button"
                        onClick={() => setVerificationMode("none")}
                        className="text-sm font-bold text-gray-500 hover:text-gray-800"
                      >
                        Cancel
                      </button>
                    </div>

                    <label className="mt-5 block text-sm font-bold text-gray-700">
                      Rejection reason
                    </label>

                    <select
                      value={rejectionReason}
                      onChange={(event) =>
                        setRejectionReason(event.target.value)
                      }
                      className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-red-500"
                    >
                      <option value="">Select a reason</option>
                      <option value="incorrect_amount">
                        Incorrect amount
                      </option>
                      <option value="purchase_not_verified">
                        Purchase could not be verified
                      </option>
                      <option value="duplicate_submission">
                        Duplicate submission
                      </option>
                      <option value="no_purchase">
                        Customer did not make purchase
                      </option>
                      <option value="other">Other</option>
                    </select>

                    <label className="mt-5 block text-sm font-bold text-gray-700">
                      Seller note (optional)
                    </label>

                    <textarea
                      value={sellerNote}
                      onChange={(event) =>
                        setSellerNote(event.target.value)
                      }
                      rows={3}
                      placeholder="Add an internal note..."
                      className="mt-2 w-full resize-none rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-red-500"
                    />

                    <button
                      type="button"
                      onClick={handleRejectClaim}
                      disabled={saving || !rejectionReason}
                      className="mt-5 w-full rounded-xl bg-red-700 px-5 py-3.5 font-extrabold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {saving ? "Saving..." : "Confirm Rejection"}
                    </button>

                    
                  </div>
                )}
              </section>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}

function DetailCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </p>

      <p className="mt-2 font-bold text-[#20252b]">{children}</p>
    </div>
  );
}