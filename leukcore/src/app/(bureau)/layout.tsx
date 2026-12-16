import { Suspense } from "react";
import { SideNav } from "./side-nav";

export default function BureauLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-wrap items-start gap-3.5 bg-paper-2 p-3.5 text-ink print:block print:bg-white print:p-0">
      <Suspense fallback={<div className="card hidden h-[calc(100vh-28px)] w-16 md:block" aria-hidden="true" />}>
        <SideNav />
      </Suspense>
      <main className="min-w-0 flex-[999_1_560px] print:p-0">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3.5">{children}</div>
      </main>
    </div>
  );
}
