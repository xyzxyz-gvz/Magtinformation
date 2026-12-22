import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Link from "next/link";
import { HeaderMeta } from "@/components/HeaderMeta";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { SiteSearch } from "@/components/SiteSearch";
import "./globals.css";

// Self-hosted at build time: visitors never contact Google.
const display = Schibsted_Grotesk({
  subsets: ["latin"],
  variable: "--font-schibsted",
});

export const metadata: Metadata = {
  title: "Magtinformation — afstemninger i Folketinget",
  description:
    "Magtinformation: åbne data om Folketingets afstemninger, medlemmer, partier og regeringer.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="da" className={display.variable}>
      <body className="min-h-screen">
        <header className="site-header sticky -top-14 z-20 border-b border-[var(--color-line)] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 md:top-0">
          {/* Phones: the 3.5rem logo/search row scrolls away, the menu row stays */}
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 px-6 md:gap-x-4 lg:gap-x-6 md:gap-y-3 md:py-3">
            <Link
              href="/"
              className="flex h-14 items-center gap-2 font-[family-name:var(--font-display)] text-lg font-bold tracking-tight no-underline hover:no-underline md:h-auto"
              aria-label="Til forsiden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" className="h-6 w-6" />
              Magtinformation
            </Link>
            <SiteNav />
            <div className="ml-auto flex min-w-0 flex-1 items-center gap-4 md:flex-none">
              <HeaderMeta />
              <div className="w-full md:w-auto">
                <SiteSearch />
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
