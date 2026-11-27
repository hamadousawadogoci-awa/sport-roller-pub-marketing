// Petits blocs d'affichage partagés par les pages d'administration (serveur, sans état).
import Link from "next/link";
import type { ReactNode } from "react";

export const chip = "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold";
export const chipOn = `${chip} border-neon bg-neon text-on-neon`;
export const chipOff = `${chip} border-white/20 hover:border-neon`;

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-4xl tracking-wide">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action && (
        <Link href={action.href} className="inline-flex min-h-11 items-center rounded-full bg-neon px-5 text-sm font-semibold text-on-neon hover:bg-neon-soft">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-neon">
      ← {children}
    </Link>
  );
}

export function Panel({ title, id, children }: { title?: string; id?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-6 rounded-2xl border border-white/10 bg-surface p-5">
      {title && (
        <h2 id={id} className="mb-4 font-display text-2xl tracking-wide">
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="mt-6 rounded-2xl border border-white/10 bg-surface p-5 text-muted">{children}</p>;
}

export function StatusPill({ label, tone = "muted" }: { label: string; tone?: "ok" | "warn" | "bad" | "muted" }) {
  const t = {
    ok: "border-neon/50 text-neon",
    warn: "border-amber-400/50 text-amber-300",
    bad: "border-red-400/50 text-red-300",
    muted: "border-white/20 text-muted",
  }[tone];
  return <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${t}`}>{label}</span>;
}

export function Pager({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (p: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={chipOff}>
          Précédent
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-muted">
        Page {page} sur {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={chipOff}>
          Suivant
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function Dl({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
