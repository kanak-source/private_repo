import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellerCustomerDetail from "@/components/SellerCustomerDetail";
import { getAuthorizedStaff } from "@/lib/auth/staff";

export const metadata: Metadata = {
  title: "Customer Registration | Seller Dashboard",
  robots: { index: false, follow: false },
};

type PageProps = { params: Promise<{ registrationId: string }> };

export default async function SellerCustomerPage({ params }: PageProps) {
  const { registrationId } = await params;
  const staff = await getAuthorizedStaff();
  if (!staff) {
    const next = encodeURIComponent(`/seller/customers/${registrationId}`);
    redirect(`/staff/login?next=${next}`);
  }

  return (
    <>
      <Header />
      <SellerCustomerDetail registrationId={registrationId} />
      <Footer />
    </>
  );
}
