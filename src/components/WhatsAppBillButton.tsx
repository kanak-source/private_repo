"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";

type Props = {
  registrationId: string;
  customerName: string;
  phone: string;
  billNumber: string;
  verifiedAmount: number;
  rewardAmount: number;
  publicBillToken: string;
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function WhatsAppBillButton({
  registrationId,
  customerName,
  phone,
  billNumber,
  verifiedAmount,
  rewardAmount,
  publicBillToken,
}: Props) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function sendOnWhatsApp() {
    if (sending) return;

    setSending(true);
    setError("");

    try {
        const billResponse = await fetch(
  `/api/seller/customers/${encodeURIComponent(
    registrationId,
  )}/bill`,
  {
    method: "POST",
  },
);

const billResult = await billResponse.json();

if (!billResponse.ok) {
  throw new Error(
    billResult.error ||
      "Could not prepare the customer bill.",
  );
}

const resolvedPublicBillToken =
  typeof billResult.publicBillToken === "string"
    ? billResult.publicBillToken
    : publicBillToken;

if (!resolvedPublicBillToken) {
  throw new Error(
    "Customer bill link could not be created.",
  );
}
      const response = await fetch(
        `/api/seller/customers/${encodeURIComponent(
          registrationId,
        )}/bill/sent`,
        {
          method: "POST",
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error ||
            "Could not prepare WhatsApp message.",
        );
      }

      const cleanPhone = phone.replace(/\D/g, "");
      const billUrl =
  `${window.location.origin}/bill/${encodeURIComponent(
    resolvedPublicBillToken,
  )}`;
      const message = [
  `Hello ${customerName || "Customer"},`,
  "",
  "Thank you for shopping with Krishna Building Material.",
  "",
  `Invoice: ${billNumber}`,
  `Verified Purchase: ${inr.format(verifiedAmount)}`,
  `KBM Reward: ${inr.format(rewardAmount)}`,
  "",
  "View / Download your full bill:",
  billUrl,
  "",
  "Krishna Building Material",
  "+91 7728869226",
].join("\n");

      const whatsappUrl =
        `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(
          message,
        )}`;

      window.open(
        whatsappUrl,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not open WhatsApp.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={sendOnWhatsApp}
        disabled={sending}
        className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-green-700 disabled:opacity-50"
      >
        <MessageCircle size={17} />

        {sending
          ? "Opening WhatsApp..."
          : "Send on WhatsApp"}
      </button>

      {error && (
        <p className="mt-2 text-xs font-bold text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}