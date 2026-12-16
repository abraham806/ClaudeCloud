"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";

export type NavItem = { href: string; label: string; icon: string; badge?: number; badgeLabel?: string; sep?: boolean };

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu principal" className="contents">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const label = item.badge ? `${item.label}, ${item.badge} ${item.badgeLabel ?? ""}`.trim() : item.label;
        return (
          <span key={item.href} className="contents">
            {item.sep ? <span aria-hidden="true" className="mx-1 h-7 w-px flex-none bg-line md:mx-0 md:my-2 md:h-px md:w-7" /> : null}
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              data-tip={label}
              className={`rail-link flex size-10 flex-none items-center justify-center rounded-[4px] text-ink no-underline ${
                active ? "bg-grey-soft" : "hover:bg-neutral-bg"
              }`}
            >
              <Icon name={item.icon} />
              {item.badge ? (
                <span aria-hidden="true" className="mono absolute right-px top-[3px] h-4 min-w-4 rounded-full bg-ink px-1 text-center text-[10px] leading-4 text-paper">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          </span>
        );
      })}
    </nav>
  );
}
