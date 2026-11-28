"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  Download,
  ExternalLink,
  Filter,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";

import type {
  SellerRegistration,
} from "@/lib/seller/types";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const customerTypeLabels: Record<
  string,
  string
> = {
  first_time: "First-time",
  regular: "Regular",
  mistri: "Mistri",
  contractor: "Thekedar",
};

function formatDate(
  value?: string | null,
) {
  if (!value) return "—";

  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  ).format(date);
}

function statusLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(
      /\b\w/g,
      (letter) =>
        letter.toUpperCase(),
    );
}

export default function SellerRecords() {
  const router = useRouter();

  const [
    registrations,
    setRegistrations,
  ] = useState<
    SellerRegistration[]
  >([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState("all");

  const [
    customerType,
    setCustomerType,
  ] = useState("all");

  const [billStatus, setBillStatus] =
    useState("all");

  const [dateFrom, setDateFrom] =
    useState("");

  const [dateTo, setDateTo] =
    useState("");

  const [minAmount, setMinAmount] =
    useState("");

  const [maxAmount, setMaxAmount] =
    useState("");

  const [sortBy, setSortBy] =
    useState("newest");

  const loadRecords =
    useCallback(async () => {
      try {
        setLoading(true);

        const response = await fetch(
          "/api/seller/registrations",
          {
            cache: "no-store",
          },
        );

        if (response.status === 401) {
          router.replace(
            "/staff/login?next=%2Fseller%2Frecords",
          );

          return;
        }

        const result =
          await response.json();

        if (!response.ok) {
          throw new Error(
            result.error ||
              "Could not load customer records.",
          );
        }

        setRegistrations(
          result.registrations || [],
        );

        setError("");
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load customer records.",
        );
      } finally {
        setLoading(false);
      }
    }, [router]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const filteredRecords =
    useMemo(() => {
      const query =
        search
          .trim()
          .toLowerCase();

      const minimum =
        minAmount === ""
          ? null
          : Number(minAmount);

      const maximum =
        maxAmount === ""
          ? null
          : Number(maxAmount);

      const fromTime =
        dateFrom
          ? new Date(
              `${dateFrom}T00:00:00`,
            ).getTime()
          : null;

      const toTime =
        dateTo
          ? new Date(
              `${dateTo}T23:59:59.999`,
            ).getTime()
          : null;

      const records =
        registrations.filter(
          (registration) => {
            if (query) {
              const searchable = [
                registration.name,
                registration.phone,
                registration.id,
                registration.bill_number ||
                  "",
                registration
                  .customer_type,
              ]
                .join(" ")
                .toLowerCase();

              if (
                !searchable.includes(
                  query,
                )
              ) {
                return false;
              }
            }

            if (
              status !== "all" &&
              registration
                .seller_status !==
                status
            ) {
              return false;
            }

            if (
              customerType !== "all" &&
              registration
                .customer_type !==
                customerType
            ) {
              return false;
            }

            if (
              billStatus !== "all" &&
              registration.bill_status !==
                billStatus
            ) {
              return false;
            }

            const amount =
              registration
                .verified_purchase_amount ??
              registration
                .purchase_amount ??
              0;

            if (
              minimum !== null &&
              Number.isFinite(
                minimum,
              ) &&
              amount < minimum
            ) {
              return false;
            }

            if (
              maximum !== null &&
              Number.isFinite(
                maximum,
              ) &&
              amount > maximum
            ) {
              return false;
            }

            const createdTime =
              registration.created_at
                ? new Date(
                    registration.created_at,
                  ).getTime()
                : null;

            if (
              fromTime !== null &&
              (createdTime === null ||
                createdTime <
                  fromTime)
            ) {
              return false;
            }

            if (
              toTime !== null &&
              (createdTime === null ||
                createdTime >
                  toTime)
            ) {
              return false;
            }

            return true;
          },
        );

      records.sort((a, b) => {
        if (sortBy === "oldest") {
          return (
            Date.parse(
              a.created_at || "",
            ) -
            Date.parse(
              b.created_at || "",
            )
          );
        }

        if (
          sortBy ===
          "amount_high"
        ) {
          const aAmount =
            a.verified_purchase_amount ??
            a.purchase_amount ??
            0;

          const bAmount =
            b.verified_purchase_amount ??
            b.purchase_amount ??
            0;

          return bAmount - aAmount;
        }

        if (
          sortBy ===
          "amount_low"
        ) {
          const aAmount =
            a.verified_purchase_amount ??
            a.purchase_amount ??
            0;

          const bAmount =
            b.verified_purchase_amount ??
            b.purchase_amount ??
            0;

          return aAmount - bAmount;
        }

        return (
          Date.parse(
            b.created_at || "",
          ) -
          Date.parse(
            a.created_at || "",
          )
        );
      });

      return records;
    }, [
      registrations,
      search,
      status,
      customerType,
      billStatus,
      dateFrom,
      dateTo,
      minAmount,
      maxAmount,
      sortBy,
    ]);

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setCustomerType("all");
    setBillStatus("all");
    setDateFrom("");
    setDateTo("");
    setMinAmount("");
    setMaxAmount("");
    setSortBy("newest");
  }

  return (
    <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-8 sm:py-12">

      <div className="mx-auto max-w-[1500px]">

        <Link
          href="/seller"
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-orange-700"
        >
          <ArrowLeft size={17} />

          Back to Seller Dashboard
        </Link>

        <header className="rounded-3xl bg-[#20252b] p-6 text-white shadow-lg sm:p-8">

          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">

            <div>

              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
                KRISHNA BUILDING MATERIAL
              </p>

              <h1 className="mt-2 text-3xl font-extrabold">
                Customer Records
              </h1>

              <p className="mt-2 text-sm text-gray-300">
                Search, filter and review all customer purchase records.
              </p>

            </div>

            <div className="flex flex-wrap gap-3">

              <button
                type="button"
                onClick={() =>
                  void loadRecords()
                }
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/20 disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                />

                Refresh
              </button>

              <a
                href="/api/seller/export"
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700"
              >
                <Download
                  size={17}
                />

                Export CSV
              </a>

            </div>

          </div>

        </header>

        {/* FILTERS */}

        <section className="mt-6 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">

          <div className="mb-5 flex items-center justify-between">

            <div className="flex items-center gap-2">

              <Filter
                size={19}
                className="text-orange-600"
              />

              <h2 className="font-extrabold text-[#20252b]">
                Filters
              </h2>

            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-gray-500 hover:text-red-600"
            >
              <X size={15} />

              Clear
            </button>

          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wide text-gray-500">
                Search
              </span>

              <div className="relative mt-2">

                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value,
                    )
                  }
                  placeholder="Name, mobile, invoice..."
                  className="w-full rounded-xl border border-gray-300 py-3 pl-10 pr-4 outline-none focus:border-orange-500"
                />

              </div>
            </label>

            <FilterSelect
              label="Status"
              value={status}
              onChange={setStatus}
              options={[
                ["all", "All statuses"],
                [
                  "pending",
                  "Pending",
                ],
                [
                  "verified",
                  "Verified",
                ],
                [
                  "rejected",
                  "Rejected",
                ],
              ]}
            />

            <FilterSelect
              label="Customer Type"
              value={customerType}
              onChange={
                setCustomerType
              }
              options={[
                ["all", "All types"],
                [
                  "first_time",
                  "First-time",
                ],
                [
                  "regular",
                  "Regular",
                ],
                [
                  "mistri",
                  "Mistri",
                ],
                [
                  "contractor",
                  "Thekedar",
                ],
              ]}
            />

            <FilterSelect
              label="Bill Status"
              value={billStatus}
              onChange={
                setBillStatus
              }
              options={[
                [
                  "all",
                  "All bill statuses",
                ],
                [
                  "not_generated",
                  "Not generated",
                ],
                [
                  "generated",
                  "Generated",
                ],
                ["sent", "Sent"],
              ]}
            />

            <FilterInput
              label="Date From"
              type="date"
              value={dateFrom}
              onChange={setDateFrom}
            />

            <FilterInput
              label="Date To"
              type="date"
              value={dateTo}
              onChange={setDateTo}
            />

            <FilterInput
              label="Minimum Amount"
              type="number"
              value={minAmount}
              onChange={setMinAmount}
              placeholder="₹0"
            />

            <FilterInput
              label="Maximum Amount"
              type="number"
              value={maxAmount}
              onChange={setMaxAmount}
              placeholder="No limit"
            />

          </div>

          <div className="mt-4 max-w-sm">

            <FilterSelect
              label="Sort"
              value={sortBy}
              onChange={setSortBy}
              options={[
                [
                  "newest",
                  "Newest first",
                ],
                [
                  "oldest",
                  "Oldest first",
                ],
                [
                  "amount_high",
                  "Amount: High to Low",
                ],
                [
                  "amount_low",
                  "Amount: Low to High",
                ],
              ]}
            />

          </div>

        </section>

        {/* RESULTS */}

        <section className="mt-6 overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-lg">

          <div className="flex items-center justify-between border-b border-gray-100 p-5 sm:p-7">

            <div>

              <h2 className="text-xl font-extrabold text-[#20252b]">
                Records
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {filteredRecords.length} of{" "}
                {registrations.length} customer records
              </p>

            </div>

            <Users
              size={25}
              className="text-gray-400"
            />

          </div>

          {error ? (
            <div className="m-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
              {error}
            </div>
          ) : loading ? (
            <div className="grid min-h-52 place-items-center text-sm font-bold text-gray-500">
              Loading records...
            </div>
          ) : filteredRecords.length ===
            0 ? (
            <div className="px-6 py-16 text-center">

              <Users
                size={36}
                className="mx-auto text-gray-300"
              />

              <p className="mt-3 font-bold text-[#20252b]">
                No matching records
              </p>

              <p className="mt-1 text-sm text-gray-500">
                Try changing your filters.
              </p>

            </div>
          ) : (
            <div className="overflow-x-auto">

              <table className="min-w-[1250px] w-full">

                <thead className="bg-gray-50 text-left text-xs font-bold uppercase tracking-wide text-gray-500">

                  <tr>
                    <th className="px-5 py-4">
                      Customer
                    </th>

                    <th className="px-5 py-4">
                      Date
                    </th>

                    <th className="px-5 py-4">
                      Type
                    </th>

                    <th className="px-5 py-4">
                      Amount
                    </th>

                    <th className="px-5 py-4">
                      Reward
                    </th>

                    <th className="px-5 py-4">
                      Status
                    </th>

                    <th className="px-5 py-4">
                      Bill
                    </th>

                    <th className="px-5 py-4 text-right">
                      Actions
                    </th>
                  </tr>

                </thead>

                <tbody className="divide-y divide-gray-100">

                  {filteredRecords.map(
                    (registration) => {
                      const amount =
                        registration
                          .verified_purchase_amount ??
                        registration
                          .purchase_amount;

                      return (
                        <tr
                          key={
                            registration.id
                          }
                          className="hover:bg-gray-50"
                        >

                          <td className="px-5 py-4">

                            <p className="font-extrabold text-[#20252b]">
                              {registration.name ||
                                "Customer"}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              +91{" "}
                              {
                                registration.phone
                              }
                            </p>

                          </td>

                          <td className="px-5 py-4 text-sm text-gray-600">
                            {formatDate(
                              registration.created_at,
                            )}
                          </td>

                          <td className="px-5 py-4 text-sm font-medium text-gray-700">
                            {customerTypeLabels[
                              registration
                                .customer_type
                            ] ||
                              registration
                                .customer_type}
                          </td>

                          <td className="px-5 py-4 font-extrabold text-[#20252b]">
                            {amount !==
                            null
                              ? inr.format(
                                  amount,
                                )
                              : "—"}
                          </td>

                          <td className="px-5 py-4 font-extrabold text-orange-600">
                            {registration
                              .confirmed_coupon_value !=
                            null
                              ? inr.format(
                                  registration
                                    .confirmed_coupon_value,
                                )
                              : "—"}
                          </td>

                          <td className="px-5 py-4">

                            <StatusBadge
                              status={
                                registration
                                  .seller_status
                              }
                            />

                          </td>

                          <td className="px-5 py-4">

                            <p className="text-sm font-bold text-[#20252b]">
                              {statusLabel(
                                registration
                                  .bill_status,
                              )}
                            </p>

                            {registration.bill_number && (
                              <p className="mt-1 text-xs text-gray-500">
                                {
                                  registration.bill_number
                                }
                              </p>
                            )}

                          </td>

                          <td className="px-5 py-4">

                            <div className="flex justify-end gap-2">

                              <Link
                                href={`/seller/customers/${encodeURIComponent(
                                  registration.id,
                                )}`}
                                className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100"
                              >
                                View
                              </Link>

                              {(registration.bill_status ===
                                "generated" ||
                                registration.bill_status ===
                                  "sent") && (
                                <Link
                                  href={`/seller/customers/${encodeURIComponent(
                                    registration.id,
                                  )}/bill`}
                                  className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-3 py-2 text-xs font-bold text-white hover:bg-orange-700"
                                >
                                  Bill

                                  <ExternalLink
                                    size={12}
                                  />
                                </Link>
                              )}

                            </div>

                          </td>

                        </tr>
                      );
                    },
                  )}

                </tbody>

              </table>

            </div>
          )}

        </section>

      </div>

    </main>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  return (
    <label className="block">

      <span className="text-xs font-bold uppercase tracking-wide text-gray-500">
        {label}
      </span>

      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
      >
        {options.map(
          ([optionValue, optionLabel]) => (
            <option
              key={optionValue}
              value={optionValue}
            >
              {optionLabel}
            </option>
          ),
        )}
      </select>

    </label>
  );
}

function FilterInput({
  label,
  type,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">

      <span className="text-xs font-bold uppercase tracking-wide text-gray-500">
        {label}
      </span>

      <input
        type={type}
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-orange-500"
      />

    </label>
  );
}

function StatusBadge({
  status,
}: {
  status: string;
}) {
  const classes =
    status === "verified"
      ? "bg-green-100 text-green-800"
      : status === "rejected"
        ? "bg-red-100 text-red-800"
        : "bg-amber-100 text-amber-800";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-extrabold ${classes}`}
    >
      {statusLabel(status)}
    </span>
  );
}