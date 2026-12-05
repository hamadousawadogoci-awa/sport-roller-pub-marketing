// Vidéo de présentation (export de /motion) : fichiers servis et textes. Source unique (section et données structurées).
export const presentationVideo = {
  title: "Découvrez-nous en vidéo",
  text: "En 1 min 37 : nos prestations terrain, nos cours de roller, la boutique et les communes où nous intervenons.",
  seconds: 97,
  isoDuration: "PT1M37S",
  uploadDate: "2026-11-28",
  /** Aperçu muet en boucle (7 s) */
  preview: "/media/optimise/presentation-apercu.mp4",
  previewPoster: "/media/optimise/presentation-apercu-poster.webp",
  /** Vidéo complète, chargée à l'ouverture du lecteur seulement */
  small: "/media/optimise/motion-presentation-360.mp4",
  large: "/media/optimise/motion-presentation-1080.mp4",
  poster: "/media/optimise/motion-presentation-poster.webp",
} as const;

export function videoJsonLd(siteUrl: string) {
  const url = (path: string) => new URL(path, siteUrl).toString();
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: "Présentation de Sport Roller Pub Marketing",
    description: presentationVideo.text,
    thumbnailUrl: url(presentationVideo.poster),
    contentUrl: url(presentationVideo.large),
    duration: presentationVideo.isoDuration,
    uploadDate: presentationVideo.uploadDate,
  };
}
