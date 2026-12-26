import { Inter } from "next/font/google";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      className={`${inter.variable} relative flex min-h-screen items-center justify-center overflow-x-hidden bg-[#F8FAFC] px-4 py-8 font-[family-name:var(--font-inter),system-ui,sans-serif] text-[#0F172A] sm:px-6 lg:px-8`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#4F46E5]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#4F46E5]/10 blur-3xl"
      />
      <div className="relative z-10 flex w-full justify-center">{children}</div>
    </main>
  );
}
