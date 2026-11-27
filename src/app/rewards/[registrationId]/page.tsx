import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, Gift, ShieldCheck, Sparkles } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getFirebaseDb } from "@/lib/firebase/admin";
import { getEligibleCoupon } from "@/lib/rewards/coupons";
import { getDemoEligibleCoupon } from "@/lib/rewards/demo-coupon-data";
import { getDemoSellerRegistration } from "@/lib/seller/demo-data";

export const metadata: Metadata = {
  title: "Your KBM Reward | Krishna Building Material",
  description: "View your potential Krishna Building Material reward.",
};

type RewardsPageProps = {
  params: Promise<{ registrationId: string }>;
};

export default async function RewardsPage({ params }: RewardsPageProps) {
  const { registrationId } = await params;
  if (!registrationId || registrationId.length > 128) notFound();

  let purchaseAmount: unknown;
let registrationExists = false;

const isDemoRegistration =
  registrationId.startsWith("demo-reg-") ||
  registrationId.startsWith("local-reg-");

if (process.env.NODE_ENV === "development" && isDemoRegistration) {
  const registration = getDemoSellerRegistration(registrationId);

  if (registration) {
    registrationExists = true;
    purchaseAmount = registration.purchase_amount;
  }
} else {
  try {
    const registration = await getFirebaseDb()
      .collection("customer_registrations")
      .doc(registrationId)
      .get();

    registrationExists = registration.exists;

    if (registrationExists) {
      purchaseAmount = registration.get("purchase_amount");
    }
  } catch (error) {
    console.error("Firebase reward lookup error:", error);
    throw new Error("Rewards are temporarily unavailable.");
  }
}

if (!registrationExists) notFound();
  if (
    typeof purchaseAmount !== "number" ||
    !Number.isFinite(purchaseAmount) ||
    purchaseAmount <= 0
  ) {
    notFound();
  }

  const coupon =
  process.env.NODE_ENV === "development" && isDemoRegistration
    ? getDemoEligibleCoupon(purchaseAmount)
    : getEligibleCoupon(purchaseAmount);

  return (
    <>
      <Header />
      <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-10 sm:py-16">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-7 text-center">
            <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-orange-100 text-orange-700">
              <Gift size={27} aria-hidden="true" />
            </span>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">
              Krishna Building Material Rewards
            </p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#20252b] sm:text-4xl">
              A reward is waiting for you
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-gray-600 sm:text-base">
              Thank you for shopping with KBM. Based on the purchase amount you
              submitted, here is your potential reward.
            </p>
          </div>

          <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xl">
            <div className="bg-[#20252b] px-6 py-7 text-white sm:px-10 sm:py-9">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
                    Potential Reward
                  </p>
                  <p className="mt-2 text-sm text-gray-300">KBM Reward Coupon</p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
                  <Sparkles size={14} aria-hidden="true" />
                  Pending verification
                </span>
              </div>
              <div className="mt-6 flex items-end gap-2">
                <span className="text-3xl font-semibold text-orange-300">₹</span>
                <span className="text-6xl font-extrabold tracking-tight sm:text-7xl">
                  {coupon
  ? new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 0,
    }).format(coupon.rewardAmount)
  : "0"}
                </span>
              </div>
              <p className="mt-2 text-sm text-gray-300">Potential KBM Reward</p>
            </div>

            <div className="grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Submitted purchase amount
                </p>
                <p className="mt-2 text-sm text-gray-300">
  {coupon
    ? "Potential KBM Reward"
    : "No reward available for this purchase range"}
</p>
              </div>
              <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-orange-800">
                  <BadgeCheck size={15} aria-hidden="true" />
                  Reward status
                </p>
                <p className="mt-2 text-xl font-bold text-[#20252b]">
                  Pending verification
                </p>
              </div>
            </div>

            <div className="mx-6 mb-6 flex gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:mx-8 sm:mb-8">
              <ShieldCheck className="mt-0.5 shrink-0 text-orange-600" size={20} aria-hidden="true" />
              <p className="text-sm leading-relaxed text-gray-600">
                Your reward will be confirmed after Krishna Building Material
                verifies your purchase.
              </p>
            </div>
          </section>

          <p className="mt-5 text-center text-xs text-gray-500">
            Reward values are subject to purchase verification by the KBM team.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
