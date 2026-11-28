import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Gift,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getFirebaseDb } from "@/lib/firebase/admin";

export const metadata: Metadata = {
  title:
    "Your KBM Reward | Krishna Building Material",
  description:
    "View your Krishna Building Material reward.",
};

type RewardsPageProps = {
  params: Promise<{
    registrationId: string;
  }>;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

type CouponRule = {
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
  active: boolean;
};

async function findPotentialReward(
  amount: number,
) {
  const snapshot = await getFirebaseDb()
    .collection("coupon_rules")
    .get();

  const rules: CouponRule[] =
    snapshot.docs
      .map((document) => {
        const data = document.data();

        return {
          minAmount:
            typeof data.minAmount ===
            "number"
              ? data.minAmount
              : 0,

          maxAmountExclusive:
            typeof data.maxAmountExclusive ===
            "number"
              ? data.maxAmountExclusive
              : null,

          rewardAmount:
            typeof data.rewardAmount ===
            "number"
              ? data.rewardAmount
              : 0,

          active:
            data.active === true,
        };
      })
      .filter((rule) => rule.active)
      .sort(
        (a, b) =>
          a.minAmount - b.minAmount,
      );

  return (
    rules.find(
      (rule) =>
        amount >= rule.minAmount &&
        (rule.maxAmountExclusive === null ||
          amount <
            rule.maxAmountExclusive),
    ) ?? null
  );
}

export default async function RewardsPage({
  params,
}: RewardsPageProps) {
  const { registrationId } = await params;

  if (
    !registrationId ||
    registrationId.length > 128
  ) {
    notFound();
  }

  let data: Record<string, unknown>;

  try {
    const snapshot =
      await getFirebaseDb()
        .collection(
          "customer_registrations",
        )
        .doc(registrationId)
        .get();

    if (!snapshot.exists) {
      notFound();
    }

    data = snapshot.data() ?? {};
  } catch (error) {
    console.error(
      "Firebase reward lookup error:",
      error,
    );

    throw new Error(
      "Rewards are temporarily unavailable.",
    );
  }

  const purchaseAmount =
    typeof data.purchase_amount === "number" &&
    Number.isFinite(data.purchase_amount)
      ? data.purchase_amount
      : null;

  if (
    purchaseAmount === null ||
    purchaseAmount <= 0
  ) {
    notFound();
  }

  const sellerStatus =
    typeof data.seller_status === "string"
      ? data.seller_status
      : "pending";

  const couponStatus =
    typeof data.coupon_status === "string"
      ? data.coupon_status
      : "pending";

  const confirmedReward =
    typeof data.confirmed_coupon_value ===
      "number" &&
    Number.isFinite(
      data.confirmed_coupon_value,
    )
      ? data.confirmed_coupon_value
      : null;

  const potentialCoupon =
    sellerStatus === "pending"
      ? await findPotentialReward(
          purchaseAmount,
        )
      : null;

  const rewardAmount =
    sellerStatus === "verified"
      ? confirmedReward ?? 0
      : sellerStatus === "rejected"
        ? 0
        : potentialCoupon?.rewardAmount ??
          0;

  const isVerified =
    sellerStatus === "verified" &&
    couponStatus === "approved";

  const isRejected =
    sellerStatus === "rejected" ||
    couponStatus === "rejected";

  const isPending =
    !isVerified && !isRejected;

  return (
    <>
      <Header />

      <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-10 sm:py-16">

        <div className="mx-auto w-full max-w-3xl">

          <div className="mb-7 text-center">

            <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-700">
              <Gift
                size={27}
                aria-hidden="true"
              />
            </span>

            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">
              Krishna Building Material Rewards
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20252b] sm:text-4xl">

              {isVerified
                ? "Your reward is confirmed"
                : isRejected
                  ? "Reward not approved"
                  : "A reward is waiting for you"}

            </h1>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-gray-600 sm:text-base">

              {isVerified
                ? "Thank you for shopping with KBM. Your purchase has been verified and your reward is confirmed."
                : isRejected
                  ? "Your purchase claim was reviewed by Krishna Building Material and was not approved."
                  : "Thank you for shopping with KBM. Your purchase is waiting for seller verification."}

            </p>

          </div>

          <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl">

            <div className="bg-[#20252b] px-6 py-7 text-white sm:px-10 sm:py-9">

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div>

                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">

                    {isVerified
                      ? "Confirmed Reward"
                      : isRejected
                        ? "Reward Status"
                        : "Potential Reward"}

                  </p>

                  <p className="mt-2 text-sm text-gray-300">
                    KBM Reward Coupon
                  </p>

                </div>

                {isVerified ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-green-300/40 bg-green-300/10 px-3 py-1.5 text-xs font-semibold text-green-200">

                    <BadgeCheck
                      size={14}
                    />

                    Reward Confirmed

                  </span>
                ) : isRejected ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-red-300/40 bg-red-300/10 px-3 py-1.5 text-xs font-semibold text-red-200">

                    <XCircle
                      size={14}
                    />

                    Not Approved

                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-200">

                    <Sparkles
                      size={14}
                    />

                    Pending verification

                  </span>
                )}

              </div>

              <div className="mt-6 flex items-end gap-2">

                <span className="text-3xl font-semibold text-orange-300">
                  ₹
                </span>

                <span className="text-6xl font-extrabold tracking-tight sm:text-7xl">

                  {new Intl.NumberFormat(
                    "en-IN",
                    {
                      maximumFractionDigits: 0,
                    },
                  ).format(rewardAmount)}

                </span>

              </div>

              <p className="mt-2 text-sm text-gray-300">

                {isVerified
                  ? "Confirmed KBM Reward"
                  : isRejected
                    ? "No reward approved"
                    : "Potential KBM Reward"}

              </p>

            </div>

            <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-8">

              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">

                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Submitted Purchase Amount
                </p>

                <p className="mt-2 text-xl font-extrabold text-[#20252b]">
                  {inr.format(
                    purchaseAmount,
                  )}
                </p>

              </div>

              <div
                className={`rounded-2xl border p-4 ${
                  isVerified
                    ? "border-green-200 bg-green-50"
                    : isRejected
                      ? "border-red-200 bg-red-50"
                      : "border-orange-200 bg-orange-50"
                }`}
              >

                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-700">

                  {isVerified ? (
                    <BadgeCheck
                      size={15}
                      className="text-green-700"
                    />
                  ) : isRejected ? (
                    <XCircle
                      size={15}
                      className="text-red-700"
                    />
                  ) : (
                    <Sparkles
                      size={15}
                      className="text-orange-700"
                    />
                  )}

                  Reward Status

                </p>

                <p className="mt-2 text-xl font-bold text-[#20252b]">

                  {isVerified
                    ? "Confirmed"
                    : isRejected
                      ? "Not Approved"
                      : "Pending Verification"}

                </p>

              </div>

            </div>

            <div className="mx-6 mb-6 flex gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:mx-8 sm:mb-8">

              <ShieldCheck
                className={`mt-0.5 shrink-0 ${
                  isVerified
                    ? "text-green-600"
                    : isRejected
                      ? "text-red-600"
                      : "text-orange-600"
                }`}
                size={20}
              />

              <p className="text-sm leading-relaxed text-gray-600">

                {isVerified
                  ? `Your purchase has been verified. Your confirmed KBM reward is ${inr.format(
                      rewardAmount,
                    )}.`
                  : isRejected
                    ? "This purchase claim was not approved. Please contact Krishna Building Material if you need assistance."
                    : "Your reward will be confirmed after Krishna Building Material verifies your purchase."}

              </p>

            </div>

          </section>

          <p className="mt-5 text-center text-xs text-gray-500">

            {isVerified
              ? "Reward confirmed by Krishna Building Material."
              : isRejected
                ? "Purchase verification was not approved."
                : "Reward values are subject to purchase verification by the KBM team."}

          </p>

        </div>

      </main>

      <Footer />
    </>
  );
}