// Photo de la scène 1 (Départ) : l'agent en rollers tend un flyer à une voiture jaune.
// Source : public/images/services/distribution-flyers-automobilistes-01 (logo incrusté conservé).
// `blur` : version 24 × 32 px de la photo (WebP, 304 octets), affichée avant l'arrivée de la vraie photo.
export const DEPART_PHOTO = {
  base: "/images/services/distribution-flyers-automobilistes-01",
  alt: "Agent en rollers qui distribue un flyer à un automobiliste dans la circulation à Abidjan",
  width: 960,
  height: 1280,
  // Garde le visage, le flyer et le logo quand le cadre recadre la photo
  objectPosition: "55% 40%",
  blur: "data:image/webp;base64,UklGRigBAABXRUJQVlA4IBwBAABwBgCdASoYACAAPxF0sVAsJySisAgBgCIJbAC/7y5rqwsMXHH7pb7oo6rwb3V3fml9yuCF86nJVVAjrIAA/smXgDLWjK0VWoCCc31Tnll2L+Y0KmdsMHkpOPp35vRj0f8ax5+Au0fLEHAD7MXp4KIW4afzukIgQthqyC8h6r3XORDKIv+m9JB/16RNKaZ5MYKS47y2OtjDJsjtjIL+4/+Hw/G3vx8OwEFvKWQhiKG33w10e1S8EltDfojdgWNHYIgnVREiYeWUeG1zhLddWgz9wyg6kKpcvOkVTg4NyF7H9z8+cR5njpV1pQwK5MOzAlQXP8epoZPOQ6V2Rdtdcl/nrqn+awOhuuY/8w/j79me2Lv827Dr+I6S+fAAAA==",
} as const;
