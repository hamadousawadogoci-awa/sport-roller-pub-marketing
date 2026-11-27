// Liste de vrais liens vers les pages communes (lisible par Google). Source unique : communes.ts.
import Link from "next/link";
import { communeHref, communes } from "@/content/communes";

export default function CommuneLinks({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`.trim()}>
      {communes.map((c) => (
        <li key={c.slug}>
          <Link
            href={communeHref(c)}

            className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-surface px-4 text-sm font-semibold text-text transition-colors hover:border-neon hover:text-neon"
          >
            {c.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
