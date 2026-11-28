// Scène 3 (12-54 s) : les 7 prestations de src/content/services.ts, dans l'ordre de MOTION_SERVICE_ORDER.
// Photos : /images/services/${photo.slug}-1080.avif|webp (même source que le carrousel de l'accueil).
import Photo from "@/components/ui/Photo";
import { services } from "@/content/services";
import { MOTION_SERVICE_ORDER } from "../motion-timeline";
import SlideScene, { buildSlideScene, type SlideItem } from "./SlideScene";
import type { BuildArgs } from "../motion-anim";

const items: SlideItem[] = MOTION_SERVICE_ORDER.flatMap((slug) => {
  const service = services.find((s) => s.slug === slug);
  if (!service) return [];
  return [
    {
      id: service.slug,
      title: service.nom,
      text: service.court,
      media: service.photo ? (
        <Photo
          base={`/images/services/${service.photo.slug}`}
          alt={service.photo.alt}
          width={1080}
          height={1080}
          priority
          className="size-full object-cover"
        />
      ) : null,
    },
  ];
});

export default function ServicesScene() {
  return <SlideScene sceneId="services" label="Nos prestations" tag="Sport Roller Pub" items={items} />;
}

export function buildServices(args: BuildArgs) {
  buildSlideScene(args, "services", items.length);
}
