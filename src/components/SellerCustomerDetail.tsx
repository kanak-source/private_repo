"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Plus,
  Trash2,
  ShieldCheck,
  XCircle,
  ReceiptText,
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
  id: string;
  product_name: string;
};

type ManagedCouponRule = {
  id: string;
  name: string;
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
  active: boolean;
};

function formatDate(value?: string | null) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function readable(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase(),
    );
}

export default function SellerCustomerDetail({
  registrationId,
}: {
  registrationId: string;
}) {
  const router = useRouter();

  const [registration, setRegistration] =
    useState<SellerRegistration | null>(
      null,
    );

  const [managedCoupons, setManagedCoupons] =
    useState<ManagedCouponRule[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [verificationMode, setVerificationMode] =
    useState<
      "none" | "verify" | "reject"
    >("none");

  const [items, setItems] =
    useState<PurchaseItem[]>([
      {
        id: "item-1",
        product_name: "",
      },
    ]);

  const [
    rejectionReason,
    setRejectionReason,
  ] = useState("");

  const [sellerNote, setSellerNote] =
    useState("");

  const [saving, setSaving] =
    useState(false);

  const [
    actionError,
    setActionError,
  ] = useState("");

  const [
    actionSuccess,
    setActionSuccess,
  ] = useState("");

  const [
    generatingBill,
    setGeneratingBill,
  ] = useState(false);

  const [billError, setBillError] =
    useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        setLoading(true);
        setError("");

        /*
         * Mark seller notification as read.
         */
        const readResponse = await fetch(
          `/api/seller/customers/${encodeURIComponent(
            registrationId,
          )}/read`,
          {
            method: "POST",
          },
        );

        if (
          readResponse.status === 401
        ) {
          router.replace(
            `/staff/login?next=${encodeURIComponent(
              `/seller/customers/${registrationId}`,
            )}`,
          );

          return;
        }

        if (!readResponse.ok) {
          const result =
            await readResponse.json();

          throw new Error(
            result.error ||
              "Could not open this customer record.",
          );
        }

        /*
         * Load customer + coupon rules.
         */
        const [
          customerResponse,
          couponResponse,
        ] = await Promise.all([
          fetch(
            `/api/seller/customers/${encodeURIComponent(
              registrationId,
            )}`,
            {
              cache: "no-store",
            },
          ),

          fetch(
            "/api/seller/coupons",
            {
              cache: "no-store",
            },
          ),
        ]);

        if (
          customerResponse.status ===
          401
        ) {
          router.replace(
            `/staff/login?next=${encodeURIComponent(
              `/seller/customers/${registrationId}`,
            )}`,
          );

          return;
        }

        const customerResult =
          await customerResponse.json();

        if (!customerResponse.ok) {
          throw new Error(
            customerResult.error ||
              "Could not load this customer.",
          );
        }

        if (active) {
          setRegistration(
            customerResult.registration as SellerRegistration,
          );
        }

        if (couponResponse.ok) {
          const couponResult =
            await couponResponse.json();

          if (active) {
            setManagedCoupons(
              couponResult.coupons || [],
            );
          }
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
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

  function getManagedCoupon(
    amount: number,
  ) {
    if (
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return null;
    }

    return (
      managedCoupons.find(
        (rule) =>
          rule.active &&
          amount >= rule.minAmount &&
          (rule.maxAmountExclusive ===
            null ||
            amount <
              rule.maxAmountExclusive),
      ) ?? null
    );
  }

  const purchaseAmount =
    registration?.purchase_amount ??
    null;

  const eligibleCoupon =
    purchaseAmount !== null
      ? getManagedCoupon(
          purchaseAmount,
        )
      : null;

  function updateItem(
    id: string,
    value: string,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              product_name: value,
            }
          : item,
      ),
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        product_name: "",
      },
    ]);
  }

  function removeItem(id: string) {
    setItems((current) => {
      if (current.length === 1) {
        return current;
      }

      return current.filter(
        (item) => item.id !== id,
      );
    });
  }

  async function handleVerifyPurchase() {
    if (saving) return;

    const cleanedItems = items
      .map((item) => ({
        id: item.id,
        product_name:
          item.product_name.trim(),
      }))
      .filter(
        (item) =>
          item.product_name.length > 0,
      );

    if (
      cleanedItems.length === 0
    ) {
      setActionError(
        "Please enter at least one purchased item.",
      );

      return;
    }

    if (
      items.some(
        (item) =>
          !item.product_name.trim(),
      )
    ) {
      setActionError(
        "Please enter the name of every purchased item or remove the empty row.",
      );

      return;
    }

    setSaving(true);
    setActionError("");
    setActionSuccess("");

    try {
      const response = await fetch(
        `/api/seller/customers/${encodeURIComponent(
          registrationId,
        )}`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            action: "verify",

            verified_items:
              cleanedItems,
          }),
        },
      );

      const result =
        await response.json();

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
          result.error ||
            "Could not verify this purchase.",
        );
      }

      if (result.registration) {
        setRegistration(
          result.registration as SellerRegistration,
        );
      }

      setVerificationMode("none");

      setActionSuccess(
        "Purchase verified successfully.",
      );

      router.refresh();
    } catch (verifyError) {
      setActionError(
        verifyError instanceof Error
          ? verifyError.message
          : "Could not verify this purchase.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRejectClaim() {
    if (saving) return;

    if (!rejectionReason) {
      setActionError(
        "Please select a rejection reason.",
      );

      return;
    }

    setSaving(true);
    setActionError("");
    setActionSuccess("");

    try {
      const response = await fetch(
        `/api/seller/customers/${encodeURIComponent(
          registrationId,
        )}`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            action: "reject",

            rejection_reason:
              rejectionReason,

            seller_note:
              sellerNote.trim(),
          }),
        },
      );

      const result =
        await response.json();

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
          result.error ||
            "Could not reject this claim.",
        );
      }

      if (result.registration) {
        setRegistration(
          result.registration as SellerRegistration,
        );
      }

      setVerificationMode("none");

      setActionSuccess(
        "Customer claim rejected.",
      );

      router.refresh();
    } catch (rejectError) {
      setActionError(
        rejectError instanceof Error
          ? rejectError.message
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

      const result =
        await response.json();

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
          result.error ||
            "Could not generate bill.",
        );
      }

      if (result.registration) {
        setRegistration(
          result.registration as SellerRegistration,
        );
      }

      if (result.billUrl) {
        router.push(
          result.billUrl,
        );
      }
    } catch (billGenerationError) {
      setBillError(
        billGenerationError instanceof
          Error
          ? billGenerationError.message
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
          <ArrowLeft
            size={17}
            aria-hidden="true"
          />

          Back to Seller Dashboard
        </Link>

        <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-xl">

          <div className="bg-[#20252b] px-6 py-7 text-white sm:px-9">

            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
              KRISHNA BUILDING MATERIAL
            </p>

            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Customer Purchase
            </h1>

            <p className="mt-1 text-sm text-gray-300">
              Review and verify the
              customer&apos;s purchase.
            </p>

          </div>

          {loading ? (
            <div className="grid min-h-64 place-items-center p-8 text-sm font-medium text-gray-500">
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
                <p className="font-bold">
                  Customer details
                  unavailable
                </p>

                <p className="mt-1">
                  {error}
                </p>
              </div>
            </div>
          ) : registration ? (
            <div className="p-6 sm:p-9">

              {/* CUSTOMER */}

              <div className="mb-7 flex flex-wrap items-start justify-between gap-4">

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Customer
                  </p>

                  <h2 className="mt-1 text-2xl font-extrabold text-[#20252b]">
                    {registration.name ||
                      "Name not provided"}
                  </h2>

                  <p className="mt-1 text-sm text-gray-600">
                    {customerTypeLabels[
                      registration
                        .customer_type
                    ] ||
                      registration
                        .customer_type ||
                      "Customer"}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1.5 text-xs font-bold text-green-800">
                  <Check
                    size={14}
                    aria-hidden="true"
                  />
                  Notification Read
                </span>

              </div>

              {/* DETAILS */}

              <div className="grid gap-4 sm:grid-cols-2">

                <DetailCard label="Mobile number">
                  <a
                    href={`tel:${registration.phone}`}
                    className="text-orange-700 hover:underline"
                  >
                    +91{" "}
                    {registration.phone}{" "}

                    <ExternalLink
                      className="inline"
                      size={13}
                      aria-hidden="true"
                    />
                  </a>
                </DetailCard>

                <DetailCard label="Claimed purchase amount">
                  {purchaseAmount !== null
                    ? inr.format(
                        purchaseAmount,
                      )
                    : "Not available"}
                </DetailCard>

                <DetailCard label="Potential reward">
                  {eligibleCoupon
                    ? registration
                        .seller_status ===
                      "pending"
                      ? `${inr.format(
                          eligibleCoupon.rewardAmount,
                        )} · Pending verification`
                      : inr.format(
                          eligibleCoupon.rewardAmount,
                        )
                    : "No reward"}
                </DetailCard>

                <DetailCard label="WhatsApp consent">
                  {registration
                    .whatsapp_consent
                    ? "Given"
                    : "Not given"}
                </DetailCard>

                <DetailCard label="Seller status">
                  {readable(
                    registration.seller_status,
                  )}
                </DetailCard>

                <DetailCard label="Coupon status">
                  {readable(
                    registration.coupon_status,
                  )}
                </DetailCard>

                <DetailCard label="Submitted">
                  {formatDate(
                    registration.created_at,
                  )}
                </DetailCard>

                <DetailCard label="Reference ID">
                  <span className="break-all font-mono text-sm">
                    {registration.id}
                  </span>
                </DetailCard>

              </div>

              {/* SUCCESS / ERROR */}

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
                    <ShieldCheck
                      size={22}
                      aria-hidden="true"
                    />
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold text-[#20252b]">
                      Purchase Verification
                    </h3>

                    <p className="mt-1 text-sm text-gray-600">
                      Confirm the items
                      purchased before
                      approving the customer
                      reward.
                    </p>
                  </div>

                </div>

                {billError && (
                  <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
                    {billError}
                  </div>
                )}

                {/* PENDING ACTIONS */}

                {registration
                  .seller_status ===
                  "pending" &&
                  verificationMode ===
                    "none" && (
                    <div className="mt-6 grid gap-3 sm:grid-cols-2">

                      <button
                        type="button"
                        onClick={() => {
                          setActionError("");
                          setActionSuccess("");
                          setVerificationMode(
                            "verify",
                          );
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 font-bold text-white transition hover:bg-orange-700"
                      >
                        <ShieldCheck
                          size={18}
                        />

                        Verify Purchase
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setActionError("");
                          setActionSuccess("");
                          setVerificationMode(
                            "reject",
                          );
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-5 py-3 font-bold text-red-700 transition hover:bg-red-50"
                      >
                        <XCircle
                          size={18}
                        />

                        Reject Claim
                      </button>

                    </div>
                  )}

                {/* VERIFY */}

                {registration
                  .seller_status ===
                  "pending" &&
                  verificationMode ===
                    "verify" && (
                    <div className="mt-7">

                      <div className="flex items-center justify-between gap-4">
                        <h4 className="font-extrabold text-[#20252b]">
                          Purchased Items
                        </h4>

                        <button
                          type="button"
                          onClick={() =>
                            setVerificationMode(
                              "none",
                            )
                          }
                          className="text-sm font-bold text-gray-500 hover:text-gray-800"
                        >
                          Cancel
                        </button>
                      </div>

                      <p className="mt-2 text-sm text-gray-600">
                        Enter only the names
                        of the products
                        purchased by the
                        customer.
                      </p>

                      <div className="mt-5 space-y-3">

                        {items.map(
                          (item, index) => (
                            <div
                              key={item.id}
                              className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4"
                            >
                              <div className="flex-1">

                                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                  Item{" "}
                                  {index + 1}
                                </label>

                                <input
                                  type="text"
                                  value={
                                    item.product_name
                                  }
                                  onChange={(
                                    event,
                                  ) =>
                                    updateItem(
                                      item.id,
                                      event
                                        .target
                                        .value,
                                    )
                                  }
                                  placeholder="e.g. Cement"
                                  className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500"
                                />

                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  removeItem(
                                    item.id,
                                  )
                                }
                                disabled={
                                  items.length ===
                                  1
                                }
                                className="mt-6 rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                                aria-label="Remove item"
                              >
                                <Trash2
                                  size={18}
                                />
                              </button>

                            </div>
                          ),
                        )}

                      </div>

                      <button
                        type="button"
                        onClick={addItem}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2.5 text-sm font-bold text-orange-800 hover:bg-orange-100"
                      >
                        <Plus size={17} />

                        Add Another Item
                      </button>

                      {/* SUMMARY */}

                      <div className="mt-6 rounded-2xl bg-[#20252b] p-5 text-white">

                        <div className="flex items-center justify-between gap-4">
                          <span className="text-gray-300">
                            Customer Purchase
                          </span>

                          <strong>
                            {purchaseAmount !==
                            null
                              ? inr.format(
                                  purchaseAmount,
                                )
                              : "N/A"}
                          </strong>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-4 border-t border-gray-700 pt-4">

                          <span>
                            Confirmed Reward
                          </span>

                          <strong className="text-orange-300">
                            {eligibleCoupon
                              ? inr.format(
                                  eligibleCoupon.rewardAmount,
                                )
                              : "No reward"}
                          </strong>

                        </div>

                      </div>

                      <button
                        type="button"
                        onClick={
                          handleVerifyPurchase
                        }
                        disabled={
                          saving ||
                          items.some(
                            (item) =>
                              !item.product_name.trim(),
                          )
                        }
                        className="mt-5 w-full rounded-xl bg-green-700 px-5 py-3.5 font-extrabold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {saving
                          ? "Approving..."
                          : "Approve Purchase"}
                      </button>

                    </div>
                  )}

                {/* REJECT */}

                {registration
                  .seller_status ===
                  "pending" &&
                  verificationMode ===
                    "reject" && (
                    <div className="mt-7">

                      <div className="flex items-center justify-between">

                        <h4 className="font-extrabold text-red-800">
                          Reject Customer
                          Claim
                        </h4>

                        <button
                          type="button"
                          onClick={() =>
                            setVerificationMode(
                              "none",
                            )
                          }
                          className="text-sm font-bold text-gray-500 hover:text-gray-800"
                        >
                          Cancel
                        </button>

                      </div>

                      <label className="mt-5 block text-sm font-bold text-gray-700">
                        Rejection reason
                      </label>

                      <select
                        value={
                          rejectionReason
                        }
                        onChange={(event) =>
                          setRejectionReason(
                            event.target.value,
                          )
                        }
                        className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-red-500"
                      >
                        <option value="">
                          Select a reason
                        </option>

                        <option value="incorrect_amount">
                          Incorrect amount
                        </option>

                        <option value="purchase_not_verified">
                          Purchase could not
                          be verified
                        </option>

                        <option value="duplicate_submission">
                          Duplicate submission
                        </option>

                        <option value="no_purchase">
                          Customer did not make
                          purchase
                        </option>

                        <option value="other">
                          Other
                        </option>
                      </select>

                      <label className="mt-5 block text-sm font-bold text-gray-700">
                        Seller note
                        (optional)
                      </label>

                      <textarea
                        value={sellerNote}
                        onChange={(event) =>
                          setSellerNote(
                            event.target.value,
                          )
                        }
                        rows={3}
                        placeholder="Add an internal note..."
                        className="mt-2 w-full resize-none rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-red-500"
                      />

                      <button
                        type="button"
                        onClick={
                          handleRejectClaim
                        }
                        disabled={
                          saving ||
                          !rejectionReason
                        }
                        className="mt-5 w-full rounded-xl bg-red-700 px-5 py-3.5 font-extrabold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {saving
                          ? "Saving..."
                          : "Confirm Rejection"}
                      </button>

                    </div>
                  )}

                {/* VERIFIED */}

                {registration
                  .seller_status ===
                  "verified" && (
                    <div className="mt-6">

                      <div className="rounded-2xl border border-green-200 bg-green-50 p-5">

                        <div className="flex items-center gap-3">

                          <div className="rounded-full bg-green-100 p-2 text-green-700">
                            <Check
                              size={20}
                            />
                          </div>

                          <div>
                            <p className="font-extrabold text-green-900">
                              Purchase Verified
                            </p>

                            <p className="mt-1 text-sm text-green-800">
                              Customer purchase
                              and reward have been
                              approved.
                            </p>
                          </div>

                        </div>

                        <div className="mt-5 grid gap-3 sm:grid-cols-2">

                          <div className="rounded-xl bg-white p-4">
                            <p className="text-xs font-bold uppercase text-gray-500">
                              Verified Amount
                            </p>

                            <p className="mt-2 text-xl font-extrabold text-[#20252b]">
                              {registration
                                .verified_purchase_amount !=
                              null
                                ? inr.format(
                                    registration
                                      .verified_purchase_amount,
                                  )
                                : "Not available"}
                            </p>
                          </div>

                          <div className="rounded-xl bg-white p-4">
                            <p className="text-xs font-bold uppercase text-gray-500">
                              Confirmed Reward
                            </p>

                            <p className="mt-2 text-xl font-extrabold text-orange-600">
                              {registration
                                .confirmed_coupon_value !=
                              null
                                ? inr.format(
                                    registration
                                      .confirmed_coupon_value,
                                  )
                                : "No reward"}
                            </p>
                          </div>

                        </div>

                      </div>

                      {registration
                        .verified_items &&
                        registration
                          .verified_items
                          .length >
                          0 && (
                          <div className="mt-5">

                            <h4 className="font-extrabold text-[#20252b]">
                              Purchased Items
                            </h4>

                            <div className="mt-3 space-y-2">

                              {registration.verified_items.map(
                                (
                                  item,
                                  index,
                                ) => (
                                  <div
                                    key={
                                      item.id
                                    }
                                    className="rounded-xl border border-gray-200 bg-white p-4"
                                  >
                                    <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
                                      Item{" "}
                                      {index +
                                        1}
                                    </p>

                                    <p className="mt-1 font-bold text-[#20252b]">
                                      {
                                        item.product_name
                                      }
                                    </p>
                                  </div>
                                ),
                              )}

                            </div>

                          </div>
                        )}

                      {/* BILL */}

                      <div className="mt-6">

                        {registration.bill_status ===
                          "generated" ||
                        registration.bill_status ===
                          "sent" ? (
                          <button
                            type="button"
                            onClick={() =>
                              router.push(
                                `/seller/customers/${encodeURIComponent(
                                  registration.id,
                                )}/bill`,
                              )
                            }
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#20252b] px-5 py-3.5 font-extrabold text-white hover:bg-black"
                          >
                            <ReceiptText
                              size={18}
                            />

                            View KBM Bill
                            {registration.bill_number
                              ? ` · ${registration.bill_number}`
                              : ""}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={
                              handleGenerateBill
                            }
                            disabled={
                              generatingBill
                            }
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3.5 font-extrabold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <ReceiptText
                              size={18}
                            />

                            {generatingBill
                              ? "Generating Bill..."
                              : "Generate KBM Bill"}
                          </button>
                        )}

                      </div>

                    </div>
                  )}

                {/* REJECTED */}

                {registration
                  .seller_status ===
                  "rejected" && (
                    <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5">

                      <div className="flex items-center gap-3">

                        <XCircle
                          size={22}
                          className="text-red-700"
                        />

                        <div>
                          <p className="font-extrabold text-red-900">
                            Customer Claim
                            Rejected
                          </p>

                          <p className="mt-1 text-sm text-red-800">
                            This purchase claim
                            was not approved.
                          </p>
                        </div>

                      </div>

                      <div className="mt-5 rounded-xl bg-white p-4">

                        <p className="text-xs font-bold uppercase text-gray-500">
                          Rejection Reason
                        </p>

                        <p className="mt-2 font-bold text-[#20252b]">
                          {registration
                            .rejection_reason
                            ? readable(
                                registration
                                  .rejection_reason,
                              )
                            : "Not provided"}
                        </p>

                      </div>

                      {registration
                        .seller_note && (
                        <div className="mt-3 rounded-xl bg-white p-4">

                          <p className="text-xs font-bold uppercase text-gray-500">
                            Internal Seller Note
                          </p>

                          <p className="mt-2 text-sm font-medium text-[#20252b]">
                            {
                              registration
                                .seller_note
                            }
                          </p>

                        </div>
                      )}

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

      <div className="mt-2 font-bold text-[#20252b]">
        {children}
      </div>

    </div>
  );
}