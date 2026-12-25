"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/votes", label: "Afstemninger", match: /^\/votes/ },
  { href: "/topics", label: "Emner", match: /^\/topics/ },
  { href: "/parties", label: "Partier", match: /^\/parties/ },
  { href: "/members", label: "Medlemmer", match: /^\/members/ },
  {
    href: "/analyse",
    label: "Analyse",
    match: /^\/(analyse|partiskiftere|governments)/,
  },
];

export function SiteNav() {
  const pathname = usePathname() ?? "/";
  return (
    <nav
      aria-label="Hovedmenu"
      className="order-last -mx-6 flex w-screen gap-x-1 overflow-x-auto px-4 pb-2 text-sm md:order-none md:-mx-1 md:w-auto md:px-0 md:pb-0"
    >
      {ITEMS.map((item) => {
        const active = item.match.test(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-md px-2 py-2 transition md:py-1 no-underline hover:no-underline ${
              active
                ? "bg-[var(--color-hall)] text-white"
                : "text-[var(--color-muted)] hover:bg-[var(--color-soft)] hover:text-[var(--color-ink)]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
