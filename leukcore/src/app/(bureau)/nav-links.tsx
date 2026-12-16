"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; badge?: number };

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-0.5 text-[15px] font-medium">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center justify-between gap-2 rounded-[10px] px-3 py-[11px] no-underline ${
              active ? "bg-cmyk font-semibold text-ink" : "text-paper hover:bg-[#26261f]"
            }`}
          >
            {item.label}
            {item.badge ? (
              <span className={`mono rounded-md px-[7px] py-px text-xs ${active ? "bg-ink text-paper" : "bg-paper text-ink"}`}>
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
