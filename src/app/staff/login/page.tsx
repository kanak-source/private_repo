import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StaffLoginForm from "@/components/StaffLoginForm";

export const metadata: Metadata = {
  title: "Staff Sign In | Krishna Building Material",
  robots: { index: false, follow: false },
};

export default function StaffLoginPage() {
  return (
    <>
      <Header />
      <main className="min-h-[calc(100vh-140px)] bg-[#f3f4f2] px-5 py-12 sm:py-16">
        <section className="mx-auto max-w-md rounded-3xl border border-gray-100 bg-white p-6 shadow-xl sm:p-9">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">
              Krishna Building Material
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#20252b]">
              Staff Sign In
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              Sign in with your authorized KBM staff account to continue.
            </p>
          </div>
          <StaffLoginForm />
        </section>
      </main>
      <Footer />
    </>
  );
}
