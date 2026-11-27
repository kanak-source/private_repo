"use client";

import { Printer } from "lucide-react";

export default function PrintBillButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-orange-700"
    >
      <Printer size={17} />
      Print / Save PDF
    </button>
  );
}