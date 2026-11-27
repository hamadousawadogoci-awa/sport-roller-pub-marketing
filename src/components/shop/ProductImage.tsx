// Image produit (URL fournie par l'admin) ou emplacement discret s'il n'y en a pas encore.
export default function ProductImage({ src, alt, className = "" }: { src?: string | null; alt: string; className?: string }) {
  if (!src) {
    return (
      <div aria-hidden="true" className={`flex items-center justify-center bg-surface text-muted ${className}`}>
        <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth={1.4}>
          <path d="M4 16h13l3-4-4-5h-4l-1 4H6l-2 5z" strokeLinejoin="round" />
          <circle cx="8" cy="19" r="1.5" />
          <circle cx="16" cy="19" r="1.5" />
        </svg>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- images hébergées (Supabase), dimensions inconnues
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}
