import { redirect } from "next/navigation";
import type { Metadata } from "next";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellerRecords from "@/components/SellerRecords";
import { getAuthorizedStaff } from "@/lib/auth/staff";

export const metadata: Metadata = {
  title:
    "Customer Records | Krishna Building Material",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SellerRecordsPage() {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    redirect(
      "/staff/login?next=%2Fseller%2Frecords",
    );
  }

  return (
    <>
      <Header />

      <SellerRecords />

      <Footer />
    </>
  );
}