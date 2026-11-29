"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CircleDollarSign,
  Clock3,
  RefreshCw,
  Users,
  Download,
  Gift,
  TableProperties,
} from "lucide-react";
import StaffLogoutButton from "@/components/StaffLogoutButton";
import type { SellerRegistration } from "@/lib/seller/types";

const customerTypeLabels: Record<string, string> = {
  first_time: "First-time Customer",
  regular: "Regular Customer",
  mistri: "Mistri",
  contractor: "Thekedar",
};

type ManagedCouponRule = {
  id: string;
  name: string;
  minAmount: number;
  maxAmountExclusive: number | null;
  rewardAmount: number;
  active: boolean;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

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

function statusLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase(),
    );
}

export default function SellerDashboard({
  staffName,
}: {
  staffName: string;
}) {
  const router = useRouter();

  const [registrations, setRegistrations] =
    useState<SellerRegistration[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [openingId, setOpeningId] =
    useState("");

  const [
    quickApprovingId,
    setQuickApprovingId,
  ] = useState("");

  const [
    quickApproveMessage,
    setQuickApproveMessage,
  ] = useState("");

  const [
    managedCoupons,
    setManagedCoupons,
  ] = useState<ManagedCouponRule[]>([]);

  const loadRegistrations =
    useCallback(async () => {
      try {
        const response = await fetch(
          "/api/seller/registrations",
          {
            cache: "no-store",
          },
        );

        if (response.status === 401) {
          router.replace(
            "/staff/login?next=%2Fseller",
          );
          return;
        }

        const result =
          await response.json();

        if (!response.ok) {
          throw new Error(
            result.error ||
              "Could not load customers.",
          );
        }

        setRegistrations(
          result.registrations as SellerRegistration[],
        );

        const couponResponse =
          await fetch(
            "/api/seller/coupons",
            {
              cache: "no-store",
            },
          );

        if (couponResponse.ok) {
          const couponResult =
            await couponResponse.json();

          setManagedCoupons(
            couponResult.coupons || [],
          );
        }

        setError("");
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load customers.",
        );
      } finally {
        setLoading(false);
      }
    }, [router]);

  useEffect(() => {
    void loadRegistrations();

    const interval =
      window.setInterval(
        () =>
          void loadRegistrations(),
        15_000,
      );

    return () =>
      window.clearInterval(interval);
  }, [loadRegistrations]);

  const unreadCount =
    registrations.filter(
      (registration) =>
        registration
          .seller_notification_status ===
        "unread",
    ).length;

  const pendingCount =
    registrations.filter(
      (registration) =>
        ["pending", ""].includes(
          registration.amount_status.toLowerCase(),
        ),
    ).length;

  const verifiedCount =
    registrations.filter(
      (registration) =>
        ["verified", "approved"].includes(
          registration.amount_status.toLowerCase(),
        ),
    ).length;

  const rejectedCount =
    registrations.filter(
      (registration) =>
        registration.amount_status.toLowerCase() ===
        "rejected",
    ).length;

  async function openCustomer(
    registrationId: string,
  ) {
    setOpeningId(registrationId);

    try {
      const response = await fetch(
        `/api/seller/customers/${encodeURIComponent(
          registrationId,
        )}/read`,
        {
          method: "POST",
        },
      );

      if (response.status === 401) {
        router.replace(
          "/staff/login?next=%2Fseller",
        );
        return;
      }

      if (!response.ok) {
        const result =
          await response.json();

        throw new Error(
          result.error ||
            "Could not open customer record.",
        );
      }

      setRegistrations((current) =>
        current.map((registration) =>
          registration.id ===
          registrationId
            ? {
                ...registration,
                seller_notification_status:
                  "read",
              }
            : registration,
        ),
      );

      router.push(
        `/seller/customers/${encodeURIComponent(
          registrationId,
        )}`,
      );
    } catch (openError) {
      setError(
        openError instanceof Error
          ? openError.message
          : "Could not open customer record.",
      );

      setOpeningId("");
    }
  }

  async function quickApprove(
  registrationId: string,
) {
  if (quickApprovingId) return;

  // Open immediately so browser does not block WhatsApp popup.
  const whatsappWindow = window.open(
    "about:blank",
    "_blank",
  );

  setQuickApprovingId(registrationId);
  setQuickApproveMessage("");
  setError("");

  try {
    // STEP 1: APPROVE CUSTOMER
    const response = await fetch(
      `/api/seller/customers/${encodeURIComponent(
        registrationId,
      )}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "quick_verify",
        }),
      },
    );

    if (response.status === 401) {
      whatsappWindow?.close();

      router.replace(
        "/staff/login?next=%2Fseller",
      );

      return;
    }

    const result = await response.json();

    if (!response.ok) {
      whatsappWindow?.close();

      throw new Error(
        result.error ||
          "Could not approve customer.",
      );
    }

    const updatedRegistration =
      result.registration as SellerRegistration;

    // STEP 2: GENERATE BILL AUTOMATICALLY
    const billResponse = await fetch(
      `/api/seller/customers/${encodeURIComponent(
        registrationId,
      )}/bill`,
      {
        method: "POST",
      },
    );

    const billResult =
      await billResponse.json();

    if (!billResponse.ok) {
      whatsappWindow?.close();

      throw new Error(
        billResult.error ||
          "Customer approved, but bill could not be generated.",
      );
    }

    // Use bill-updated registration if available.
    const finalRegistration =
      (billResult.registration ||
        updatedRegistration) as SellerRegistration;

    setRegistrations((current) =>
      current.map((registration) =>
        registration.id === registrationId
          ? finalRegistration
          : registration,
      ),
    );

    const reward =
      finalRegistration
        .confirmed_coupon_value ?? 0;

    const customerPhone =
      finalRegistration.phone?.replace(
        /\D/g,
        "",
      );

    // STEP 3: CREATE PUBLIC BILL LINK
    const publicBillUrl =
      billResult.publicBillUrl
        ? `${window.location.origin}${billResult.publicBillUrl}`
        : "";

    // STEP 4: OPEN WHATSAPP
    if (customerPhone) {
      const verifiedAmount =
        finalRegistration
          .verified_purchase_amount ??
        finalRegistration.purchase_amount ??
        0;

      const verifiedDate =
        finalRegistration.verified_at
          ? formatDate(
              finalRegistration.verified_at,
            )
          : formatDate(
              new Date().toISOString(),
            );

      const whatsappMessage = [
        `Hello ${
          finalRegistration.name ||
          "Customer"
        },`,
        "",
        "Your purchase at Krishna Building Material has been verified.",
        "",
        `Purchase Amount: ${inr.format(
          verifiedAmount,
        )}`,
        `KBM Reward: ${inr.format(
          reward,
        )}`,
        "Status: Verified",
        `Verified On: ${verifiedDate}`,
        "",
        "View your KBM Bill:",
        publicBillUrl,
        "",
        "Thank you for shopping with Krishna Building Material.",
      ].join("\n");

      const whatsappUrl =
        `https://wa.me/91${customerPhone}?text=${encodeURIComponent(
          whatsappMessage,
        )}`;

      if (whatsappWindow) {
        whatsappWindow.location.href =
          whatsappUrl;
      } else {
        window.location.href =
          whatsappUrl;
      }
    } else {
      whatsappWindow?.close();
    }

    setQuickApproveMessage(
      reward > 0
        ? `Purchase approved. ${inr.format(
            reward,
          )} reward confirmed. Bill generated and WhatsApp message is ready.`
        : "Purchase approved. Bill generated and WhatsApp message is ready.",
    );
  } catch (approveError) {
    whatsappWindow?.close();

    setError(
      approveError instanceof Error
        ? approveError.message
        : "Could not approve customer.",
    );
  } finally {
    setQuickApprovingId("");
  }
}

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
          amount >=
            rule.minAmount &&
          (rule.maxAmountExclusive ===
            null ||
            amount <
              rule.maxAmountExclusive),
      ) ?? null
    );
  }

  const summaries = [
    {
      label: "New Customers",
      value: unreadCount,
      icon: Bell,
      color:
        "text-orange-700 bg-orange-100",
    },
    {
      label: "Pending Verification",
      value: pendingCount,
      icon: Clock3,
      color:
        "text-amber-700 bg-amber-100",
    },
    {
      label: "Verified",
      value: verifiedCount,
      icon: CircleDollarSign,
      color:
        "text-green-700 bg-green-100",
    },
    {
      label: "Rejected",
      value: rejectedCount,
      icon: Users,
      color:
        "text-red-700 bg-red-100",
    },
  ];

  const overdueCount =
    registrations.filter(
      (registration) => {
        if (
          registration.seller_status !==
          "pending"
        ) {
          return false;
        }

        if (!registration.created_at) {
          return false;
        }

        const createdTime =
          new Date(
            registration.created_at,
          ).getTime();

        if (
          !Number.isFinite(
            createdTime,
          )
        ) {
          return false;
        }

        const twentyFourHours =
          24 * 60 * 60 * 1000;

        return (
          Date.now() -
            createdTime >=
          twentyFourHours
        );
      },
    ).length;

  /*
   * Dashboard stays compact:
   * pending customers first,
   * followed by recent completed customers.
   * Maximum 5 records are shown.
   */
  const dashboardRegistrations = [...registrations].sort(
  (a, b) => {
    const aTime = a.created_at
      ? new Date(a.created_at).getTime()
      : 0;

    const bTime = b.created_at
      ? new Date(b.created_at).getTime()
      : 0;

    return bTime - aTime;
  },
);

  return (
    <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-7xl">

        {/* DASHBOARD HEADER */}

        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-[#20252b] p-6 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
              KRISHNA BUILDING MATERIAL
            </p>

            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Seller Dashboard
            </h1>

            <p className="mt-2 text-sm text-gray-300">
              Welcome, {staffName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/seller/coupons"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20"
            >
              <Gift size={17} />
              Coupons
            </a>

            <a
              href="/seller/records"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20"
            >
              <TableProperties
                size={17}
              />
              Customer Records
            </a>

            <a
              href="/api/seller/export"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-orange-700"
            >
              <Download size={17} />
              Export CSV
            </a>

            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-bold">
              <Bell
                size={17}
                aria-hidden="true"
              />
              {unreadCount} unread
            </span>

            <StaffLogoutButton />
          </div>
        </header>

        {/* SUMMARY CARDS */}

        <section
          aria-label="Registration summary"
          className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {summaries.map(
            ({
              label,
              value,
              icon: Icon,
              color,
            }) => (
              <article
                key={label}
                className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-gray-600">
                    {label}
                  </p>

                  <span
                    className={`flex size-10 items-center justify-center rounded-xl ${color}`}
                  >
                    <Icon
                      size={19}
                      aria-hidden="true"
                    />
                  </span>
                </div>

                <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#20252b]">
                  {loading
                    ? "—"
                    : value}
                </p>
              </article>
            ),
          )}
        </section>

        {/* OVERDUE WARNING */}

        {overdueCount > 0 && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5">
            <p className="font-extrabold text-red-900">
              ⚠ {overdueCount}{" "}
              customer{" "}
              {overdueCount === 1
                ? "verification is"
                : "verifications are"}{" "}
              overdue
            </p>

            <p className="mt-1 text-sm text-red-700">
              These customer purchases
              have been waiting for seller
              verification for more than
              24 hours.
            </p>
          </div>
        )}

        {/* CUSTOMER NOTIFICATIONS */}

        <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-lg">

          {/* NOTIFICATION HEADER */}

          <div className="flex flex-col gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#20252b]">
                  Customer Notifications
                </h2>

                <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-800">
                  {unreadCount} unread
                </span>
              </div>

              <p className="mt-1 text-sm text-gray-500">
                Latest customer submissions appear first. Scroll down to view older customers.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void loadRegistrations()
              }
              className="btn-outline self-start text-sm text-[#20252b] sm:self-auto"
              disabled={loading}
            >
              <RefreshCw
                size={15}
                aria-hidden="true"
              />
              Refresh
            </button>
          </div>

          {/* SUCCESS */}

          {quickApproveMessage && (
            <div
              className="m-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-bold text-green-800 sm:m-7"
              role="status"
            >
              {quickApproveMessage}
            </div>
          )}

          {/* ERROR */}

          {error && (
            <div
              className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:m-7"
              role="alert"
            >
              {error}

              <button
                className="ml-2 font-bold underline"
                onClick={() =>
                  void loadRegistrations()
                }
              >
                Try again
              </button>
            </div>
          )}

          {/* LOADING / EMPTY / RECORDS */}

          {loading ? (
            <div
              className="grid min-h-52 place-items-center p-8 text-sm font-medium text-gray-500"
              role="status"
            >
              <span className="flex items-center gap-3">
                <span className="size-5 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                Loading customer
                registrations...
              </span>
            </div>
          ) : !error &&
            registrations.length ===
              0 ? (
            <div className="px-6 py-16 text-center">
              <Users
                className="mx-auto text-gray-300"
                size={34}
                aria-hidden="true"
              />

              <h3 className="mt-3 font-bold text-[#20252b]">
                No customer
                registrations yet
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                New submissions from the
                welcome page will appear
                here.
              </p>
            </div>
          ) : (
            <div className="max-h-[720px] overflow-y-auto divide-y divide-gray-100">
  {dashboardRegistrations.map(
                (registration) => {
                  const coupon =
                    registration.purchase_amount ===
                    null
                      ? null
                      : getManagedCoupon(
                          registration.purchase_amount,
                        );

                  const isUnread =
                    registration
                      .seller_notification_status ===
                    "unread";

                  const isOverdue =
                    registration.seller_status ===
                      "pending" &&
                    registration.created_at !==
                      null &&
                    Date.now() -
                      new Date(
                        registration.created_at,
                      ).getTime() >=
                      24 *
                        60 *
                        60 *
                        1000;

                  return (
                    <article
                      key={
                        registration.id
                      }
                      className={`p-5 sm:p-7 ${
                        isUnread
                          ? "bg-orange-50/50"
                          : "bg-white"
                      }`}
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

                        {/* CUSTOMER */}

                        <div className="min-w-0">
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            {isUnread && (
                              <span className="rounded-full bg-orange-500 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-white">
                                NEW
                              </span>
                            )}

                            {isOverdue && (
                              <span className="rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-white">
                                OVERDUE · 24H+
                              </span>
                            )}

                            <span className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-gray-600">
                              Seller:{" "}
                              {statusLabel(
                                registration.seller_status,
                              )}
                            </span>

                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                              Amount:{" "}
                              {statusLabel(
                                registration.amount_status,
                              )}
                            </span>
                          </div>

                          <h3 className="truncate text-lg font-extrabold text-[#20252b]">
                            {registration.name ||
                              "Customer"}
                          </h3>

                          <p className="mt-0.5 text-sm text-gray-600">
                            {registration.phone
                              ? `+91 ${registration.phone}`
                              : "No mobile number"}

                            <span className="mx-1 text-gray-300">
                              ·
                            </span>

                            {customerTypeLabels[
                              registration
                                .customer_type
                            ] ||
                              registration.customer_type ||
                              "Customer"}
                          </p>

                          <p className="mt-2 text-xs text-gray-500">
                            Submitted{" "}
                            {formatDate(
                              registration.created_at,
                            )}
                          </p>
                        </div>

                        {/* VALUES + ACTIONS */}

                        <div className="flex flex-wrap items-center gap-5 lg:justify-end">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
                              Claimed amount
                            </p>

                            <p className="mt-1 font-extrabold text-[#20252b]">
                              {registration.purchase_amount ===
                              null
                                ? "—"
                                : inr.format(
                                    registration.purchase_amount,
                                  )}
                            </p>
                          </div>

                          {registration.seller_status ===
                            "verified" && (
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
                                Verified amount
                              </p>

                              <p className="mt-1 font-extrabold text-green-700">
                                {registration.verified_purchase_amount !=
                                null
                                  ? inr.format(
                                      registration.verified_purchase_amount,
                                    )
                                  : "—"}
                              </p>
                            </div>
                          )}

                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
                              {registration.seller_status ===
                              "verified"
                                ? "Confirmed reward"
                                : registration.seller_status ===
                                    "rejected"
                                  ? "Reward"
                                  : "Potential reward"}
                            </p>

                            <p className="mt-1 font-extrabold text-orange-700">
                              {registration.seller_status ===
                              "verified"
                                ? registration.confirmed_coupon_value !=
                                  null
                                  ? inr.format(
                                      registration.confirmed_coupon_value,
                                    )
                                  : "₹0"
                                : registration.seller_status ===
                                    "rejected"
                                  ? "Rejected"
                                  : coupon
                                    ? inr.format(
                                        coupon.rewardAmount,
                                      )
                                    : "No reward"}
                            </p>
                          </div>

                          {/* QUICK APPROVE */}

                          {registration.seller_status ===
                            "pending" &&
                            registration.purchase_amount !==
                              null && (
                              <button
                                type="button"
                                onClick={() =>
                                  void quickApprove(
                                    registration.id,
                                  )
                                }
                                disabled={
                                  quickApprovingId ===
                                  registration.id
                                }
                                className="rounded-xl bg-green-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {quickApprovingId ===
                                registration.id
                                  ? "Approving..."
                                  : "Quick Approve"}
                              </button>
                            )}

                          {/* VIEW */}

                          <button
                            type="button"
                            onClick={() =>
                              void openCustomer(
                                registration.id,
                              )
                            }
                            disabled={
                              openingId ===
                              registration.id
                            }
                            className="btn-primary text-sm disabled:opacity-60"
                          >
                            {openingId ===
                            registration.id
                              ? "Opening..."
                              : "View Customer"}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}

          {/* FOOTER */}

          {!loading &&
            !error &&
            registrations.length >
              0 && (
              <>
                <p className="border-t border-gray-100 px-5 py-3 text-center text-xs text-gray-400 sm:px-7">
  {registrations.length} customer records · newest submissions shown first · scroll to view older customers · updates automatically every 15 seconds.
</p>

                <div className="border-t border-gray-100 p-4 text-center">
                  <a
                    href="/seller/records"
                    className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-bold text-[#20252b] transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700"
                  >
                    <TableProperties
                      size={16}
                    />
                    View All Customer
                    Records
                  </a>
                </div>
              </>
            )}
        </section>
      </div>
    </main>
  );
}