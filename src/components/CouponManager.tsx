"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Gift,
  Plus,
  X,
  Pencil,
  Trash2,
  Power,
} from "lucide-react";

type CouponRule = {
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

export default function CouponManager() {
  const [coupons, setCoupons] = useState<CouponRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [rewardAmount, setRewardAmount] = useState("");
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);

  const loadCoupons = useCallback(async () => {
    try {
      setError("");

      const response = await fetch("/api/seller/coupons", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not load coupon rules.",
        );
      }

      setCoupons(result.coupons || []);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not load coupon rules.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  function resetForm() {
  setName("");
  setMinAmount("");
  setMaxAmount("");
  setRewardAmount("");
  setEditingCouponId(null);
}
function startEditing(coupon: CouponRule) {
  setEditingCouponId(coupon.id);
  setName(coupon.name);
  setMinAmount(String(coupon.minAmount));

  setMaxAmount(
    coupon.maxAmountExclusive === null
      ? ""
      : String(coupon.maxAmountExclusive - 1),
  );

  setRewardAmount(String(coupon.rewardAmount));

  setShowForm(true);
  setError("");
  setSuccess("");

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}

  async function createCoupon() {
    if (saving) return;

    setError("");
    setSuccess("");

    if (
      !name.trim() ||
      !minAmount ||
      !rewardAmount
    ) {
      setError(
        "Coupon name, minimum purchase and reward are required.",
      );
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/seller/coupons", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          minAmount: Number(minAmount),
          maxAmountExclusive:
            maxAmount.trim() === ""
              ? null
              : Number(maxAmount) + 1,
          rewardAmount: Number(rewardAmount),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not create coupon rule.",
        );
      }

      setSuccess("Coupon rule created successfully.");
      setShowForm(false);
      resetForm();

      await loadCoupons();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not create coupon rule.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateCoupon() {
  if (!editingCouponId || saving) return;

  setError("");
  setSuccess("");

  if (!name.trim() || !minAmount || !rewardAmount) {
    setError(
      "Coupon name, minimum purchase and reward are required.",
    );
    return;
  }

  const existingCoupon = coupons.find(
    (coupon) => coupon.id === editingCouponId,
  );

  if (!existingCoupon) {
    setError("Coupon rule could not be found.");
    return;
  }

  setSaving(true);

  try {
    const response = await fetch(
      `/api/seller/coupons/${encodeURIComponent(editingCouponId)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          minAmount: Number(minAmount),

          maxAmountExclusive:
            maxAmount.trim() === ""
              ? null
              : Number(maxAmount) + 1,

          rewardAmount: Number(rewardAmount),

          active: existingCoupon.active,
        }),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Could not update coupon rule.",
      );
    }

    setSuccess("Coupon rule updated successfully.");

    setShowForm(false);
    resetForm();

    await loadCoupons();
  } catch (error) {
    setError(
      error instanceof Error
        ? error.message
        : "Could not update coupon rule.",
    );
  } finally {
    setSaving(false);
  }
}
async function toggleCoupon(coupon: CouponRule) {
  if (saving) return;

  setSaving(true);
  setError("");
  setSuccess("");

  try {
    const response = await fetch(
      `/api/seller/coupons/${encodeURIComponent(coupon.id)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: coupon.name,
          minAmount: coupon.minAmount,
          maxAmountExclusive: coupon.maxAmountExclusive,
          rewardAmount: coupon.rewardAmount,
          active: !coupon.active,
        }),
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Could not change coupon status.",
      );
    }

    setSuccess(
      coupon.active
        ? "Coupon disabled successfully."
        : "Coupon enabled successfully.",
    );

    await loadCoupons();
  } catch (error) {
    setError(
      error instanceof Error
        ? error.message
        : "Could not change coupon status.",
    );
  } finally {
    setSaving(false);
  }
}
async function deleteCoupon(coupon: CouponRule) {
  const confirmed = window.confirm(
    `Delete "${coupon.name}" permanently?`,
  );

  if (!confirmed || saving) return;

  setSaving(true);
  setError("");
  setSuccess("");

  try {
    const response = await fetch(
      `/api/seller/coupons/${encodeURIComponent(coupon.id)}`,
      {
        method: "DELETE",
      },
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Could not delete coupon rule.",
      );
    }

    setSuccess("Coupon rule deleted successfully.");

    await loadCoupons();
  } catch (error) {
    setError(
      error instanceof Error
        ? error.message
        : "Could not delete coupon rule.",
    );
  } finally {
    setSaving(false);
  }
}
  return (
    <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-8 sm:py-12">
      <div className="mx-auto max-w-6xl">

        <Link
          href="/seller"
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-gray-600 hover:text-orange-700"
        >
          <ArrowLeft size={17} />
          Back to Seller Dashboard
        </Link>

        <section className="overflow-hidden rounded-3xl bg-white shadow-xl">

          <div className="flex flex-col justify-between gap-5 bg-[#20252b] px-6 py-8 text-white sm:flex-row sm:items-center sm:px-9">

            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-300">
                KRISHNA BUILDING MATERIAL
              </p>

              <h1 className="mt-2 text-3xl font-extrabold">
                Coupon Management
              </h1>

              <p className="mt-2 text-sm text-gray-300">
                Manage purchase ranges and KBM customer rewards.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
  resetForm();
  setShowForm(true);
  setError("");
  setSuccess("");
}}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 font-bold text-white hover:bg-orange-700"
            >
              <Plus size={18} />
              Add Coupon Rule
            </button>

          </div>

          <div className="p-6 sm:p-9">

            {success && (
              <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-bold text-green-800">
                {success}
              </div>
            )}

            {error && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">
                {error}
              </div>
            )}

            {showForm && (
              <div className="mb-8 rounded-2xl border border-orange-200 bg-orange-50 p-5 sm:p-6">

                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold text-[#20252b]">
                      {editingCouponId ? "Edit Coupon Rule" : "New Coupon Rule"}
                    </h2>

                    <p className="mt-1 text-sm text-gray-600">
                      {editingCouponId
  ? "Update this coupon's range, reward and details."
  : "Set the purchase range and reward value."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      resetForm();
                    }}
                    className="rounded-lg p-2 text-gray-500 hover:bg-white"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">

                  <div className="sm:col-span-2">
                    <label className="text-sm font-bold text-gray-700">
                      Coupon Name
                    </label>

                    <input
                      value={name}
                      onChange={(event) =>
                        setName(event.target.value)
                      }
                      placeholder="e.g. KBM Festival Reward"
                      className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-gray-700">
                      Minimum Purchase ₹
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={minAmount}
                      onChange={(event) =>
                        setMinAmount(event.target.value)
                      }
                      placeholder="10000"
                      className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-gray-700">
                      Maximum Purchase ₹
                    </label>

                    <input
                      type="number"
                      value={maxAmount}
                      onChange={(event) =>
                        setMaxAmount(event.target.value)
                      }
                      placeholder="Leave empty for no limit"
                      className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
                    />

                    <p className="mt-1 text-xs text-gray-500">
                      Leave empty if there is no maximum.
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-sm font-bold text-gray-700">
                      Customer Reward ₹
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={rewardAmount}
                      onChange={(event) =>
                        setRewardAmount(event.target.value)
                      }
                      placeholder="500"
                      className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 outline-none focus:border-orange-500"
                    />
                  </div>

                </div>

                <button
                  type="button"
                  onClick={editingCouponId ? updateCoupon : createCoupon}
                  disabled={saving}
                  className="mt-6 w-full rounded-xl bg-orange-600 px-5 py-3.5 font-extrabold text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {saving
  ? "Saving..."
  : editingCouponId
    ? "Save Changes"
    : "Create Coupon Rule"}
                </button>

              </div>
            )}

            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-orange-100 p-2 text-orange-700">
                <Gift size={21} />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-[#20252b]">
                  Active Reward Rules
                </h2>

                <p className="text-sm text-gray-500">
                  {coupons.length} coupon rules configured
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center font-medium text-gray-500">
                Loading coupon rules...
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-gray-200">

                <div className="hidden grid-cols-12 bg-gray-100 px-5 py-3 text-xs font-bold uppercase tracking-wide text-gray-500 sm:grid">
  <div className="col-span-3">Coupon</div>
  <div className="col-span-3">Purchase Range</div>
  <div className="col-span-2">Reward</div>
  <div className="col-span-1">Status</div>
  <div className="col-span-3 text-right">Actions</div>
</div>

                {coupons.map((coupon) => (
                  <div
                    key={coupon.id}
                    className="grid gap-4 border-t border-gray-200 px-5 py-5 first:border-t-0 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-3">
                      <p className="font-extrabold text-[#20252b]">
                        {coupon.name}
                      </p>

                      <p className="mt-1 font-mono text-xs text-gray-400">
                        {coupon.id}
                      </p>
                    </div>

                    <div className="sm:col-span-3">
                      <p className="text-xs font-bold uppercase text-gray-400 sm:hidden">
                        Purchase Range
                      </p>

                      <p className="font-bold text-gray-700">
                        {inr.format(coupon.minAmount)}
                        {" – "}
                        {coupon.maxAmountExclusive === null
                          ? "No limit"
                          : inr.format(
                              coupon.maxAmountExclusive - 1,
                            )}
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <p className="text-xs font-bold uppercase text-gray-400 sm:hidden">
                        Reward
                      </p>

                      <p className="text-lg font-extrabold text-orange-600">
                        {inr.format(coupon.rewardAmount)}
                      </p>
                    </div>

                    <div className="sm:col-span-1">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                          coupon.active
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {coupon.active
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:col-span-3 sm:justify-end">
  <button
    type="button"
    onClick={() => startEditing(coupon)}
    disabled={saving}
    className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
  >
    <Pencil size={14} />
    Edit
  </button>

  <button
    type="button"
    onClick={() => void toggleCoupon(coupon)}
    disabled={saving}
    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50 ${
      coupon.active
        ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
        : "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
    }`}
  >
    <Power size={14} />
    {coupon.active ? "Disable" : "Enable"}
  </button>

  <button
    type="button"
    onClick={() => void deleteCoupon(coupon)}
    disabled={saving}
    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
  >
    <Trash2 size={14} />
    Delete
  </button>
</div>
                  </div>
                ))}

              </div>
            )}

          </div>
        </section>
      </div>
    </main>
  );
}