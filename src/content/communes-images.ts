// Photo de chaque commune dans la scène 4 de l'accueil (carte, grille et bande de photos).
// Pour changer une image : modifier le nom de fichier sur la ligne de la commune
// (photo présente dans public/images/services, version « -640.webp »).
// L'association photo / commune est libre : les photos n'indiquent pas le lieu de prise de vue.
const communeImageFiles: Readonly<Record<string, string>> = {
  abobo: "distribution-flyers-automobilistes-01",
  adjame: "agent-flyer-portrait-15",
  attecoube: "distribution-flyers-automobilistes-04",
  cocody: "distribution-porte-a-porte-01",
  koumassi: "distribution-flyers-automobilistes-13",
  marcory: "agent-flyer-portrait-03",
  plateau: "agent-flyer-portrait-17",
  "port-bouet": "distribution-flyers-automobilistes-22",
  treichville: "distribution-flyers-automobilistes-08",
  yopougon: "distribution-flyers-automobilistes-15",
  bingerville: "agent-flyer-portrait-04",
  anyama: "distribution-flyers-automobilistes-24",
  songon: "distribution-flyers-automobilistes-06",
};

export function communePhoto(slug: string): string | undefined {
  const file = communeImageFiles[slug];
  return file ? `/images/services/${file}-640.webp` : undefined;
}

export function communePhotoAlt(communeName: string): string {
  return `Agent en roller distribuant des flyers, zone d'intervention : ${communeName}`;
}
