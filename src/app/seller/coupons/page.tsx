import { redirect } from "next/navigation";
import { getAuthorizedStaff } from "@/lib/auth/staff";
import CouponManager from "@/components/CouponManager";

export default async function SellerCouponsPage() {
  const staff = await getAuthorizedStaff();

  if (!staff) {
    redirect("/staff/login?next=/seller/coupons");
  }

  return <CouponManager />;
}