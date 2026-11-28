// Logo en cartouche blanc (le fichier fourni a un fond blanc) avec contour néon décoratif.
// Réutilise le logo optimisé du site ; le contour (data-logo-outline) est animé en opacité par la chronologie.
type MotionLogoProps = { size: number; className?: string };

export default function MotionLogo({ size, className = "" }: MotionLogoProps) {
  return (
    <div data-logo className={`relative ${className}`} style={{ width: size, height: size }}>
      <div className="size-full overflow-hidden rounded-[36px] bg-white">
        <picture>
          <source type="image/avif" srcSet="/media/optimise/logo-960.avif" />
          <img
            src="/media/optimise/logo-960.webp"
            alt="Rollers Sport Pub Marketing"
            width={960}
            height={960}
            loading="eager"
            decoding="async"
            className="size-full object-cover"
          />
        </picture>
      </div>
      {/* Contour néon : lueur statique, seule l'opacité est animée */}
      <div
        aria-hidden="true"
        data-logo-outline
        className="absolute -inset-2 rounded-[44px] border-4 border-neon opacity-0 shadow-[0_0_24px_var(--glow-neon),inset_0_0_24px_var(--glow-neon-soft)]"
      />
    </div>
  );
}
