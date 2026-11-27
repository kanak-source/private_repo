import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SellerDashboard from "@/components/SellerDashboard";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import { isDevelopmentDemoStaff } from "@/lib/auth/demo-session";

export const metadata: Metadata = {
  title: "Seller Dashboard | Krishna Building Material",
  robots: { index: false, follow: false },
};

export default async function SellerPage() {
  const staff = await getAuthorizedStaff();
  if (!staff) redirect("/staff/login?next=%2Fseller");

  return (
    <>
      <Header />
      <SellerDashboard
        staffName={staff.fullName}
        demoMode={isDevelopmentDemoStaff(staff)}
      />
      <Footer />
    </>
  );
}
