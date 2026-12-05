// Image produit (photo ajoutée par l'admin) ; tant qu'il n'y en a pas, l'icône de l'article.
import ShopIcon from "./ShopIcon";

export default function ProductImage({ src, slug, alt, className = "" }: { src?: string | null; slug: string; alt: string; className?: string }) {
  if (!src) return <ShopIcon slug={slug} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element -- images hébergées (Supabase), dimensions inconnues
  return <img src={src} alt={alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}
