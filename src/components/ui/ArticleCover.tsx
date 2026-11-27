// Image d'un article : chemin du site (/…) optimisé par Next ; adresse https externe servie telle quelle.
import Image from "next/image";

type Props = { src: string; title: string; priority?: boolean; sizes: string; className?: string };

export default function ArticleCover({ src, title, priority = false, sizes, className = "" }: Props) {
  return (
    <div className={`relative aspect-[16/9] w-full overflow-hidden bg-bg ${className}`.trim()}>
      <Image
        src={src}
        alt={`Illustration de l'article « ${title} »`}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={src.startsWith("https://")}
        className="object-cover"
      />
    </div>
  );
}
