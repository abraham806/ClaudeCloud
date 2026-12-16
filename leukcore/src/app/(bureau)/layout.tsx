import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { SideNav } from "./side-nav";

export default function BureauLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-wrap bg-paper-2 text-ink print:bg-white">
      <aside className="on-dark print:hidden flex max-w-full flex-[1_1_240px] flex-col gap-7 bg-ink px-4 py-5 text-paper md:sticky md:top-0 md:h-screen md:max-w-[260px]">
        <Link href="/" className="px-2 py-1 no-underline">
          <Logo dark />
        </Link>
        <Suspense fallback={<div className="h-64" aria-hidden="true" />}>
          <SideNav />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-[999_1_560px] px-5 py-7 md:px-8 print:p-0">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-6">{children}</div>
      </main>
    </div>
  );
}
