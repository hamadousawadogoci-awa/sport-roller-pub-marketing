// Photo optimisée : AVIF puis WebP (versions -640 / -1080 déjà générées), jamais l'original lourd.
type PhotoProps = {
  /** Chemin sans suffixe ni extension, ex. "/images/services/equipe-agents-rollers-03" */
  base: string;
  alt: string;
  width: number;
  height: number;
  size?: 640 | 1080;
  priority?: boolean;
  className?: string;
  sizes?: string;
};

export default function Photo({ base, alt, width, height, size = 1080, priority = false, className = "", sizes }: PhotoProps) {
  const src = `${base}-${size}`;
  return (
    <picture>
      <source type="image/avif" srcSet={`${src}.avif`} sizes={sizes} />
      <source type="image/webp" srcSet={`${src}.webp`} sizes={sizes} />
      <img
        src={`${src}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={className}
      />
    </picture>
  );
}
