import type { ReactNode } from "react";

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-1 pt-1.5">
      <div className="flex flex-col gap-0.5">
        <h1 className="text-[26px] font-medium leading-tight tracking-[-0.02em]">{title}</h1>
        {sub ? <span className="text-[13px] text-muted">{sub}</span> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionTitle({ id, children, aside }: { id?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id={id} className="text-[19px] font-medium tracking-[-0.01em]">
        {children}
      </h2>
      {aside ? <span className="text-[13px] text-muted">{aside}</span> : null}
    </div>
  );
}

export function LoadingBlock({ label = "Chargement…" }: { label?: string }) {
  return (
    <div role="status" className="card flex min-h-40 items-center justify-center text-muted">
      {label}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 rounded-[4px] border border-dashed border-line-3 px-4 py-6 text-center">
      <span className="font-medium">{title}</span>
      {children ? <span className="text-sm text-muted">{children}</span> : null}
    </div>
  );
}
