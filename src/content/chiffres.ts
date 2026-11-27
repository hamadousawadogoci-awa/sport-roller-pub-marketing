// Chiffres clés du tableau de score (scène 5). Source : docs/contenue/infos-entreprise.md (« Chiffres clés »).
// Ne jamais inventer : « campagnes réalisées » et le nombre de clients restent à compléter, donc absents ici.
// `aConfirmer: true` affiche un badge « valeur à confirmer » (point bloquant de la mise en ligne, étape 12).
import { communes } from "./communes";

export type Chiffre = {
  label: string;
  value: number;
  suffix: string;
  aConfirmer: boolean;
};

export const chiffres: readonly Chiffre[] = [
  {
    label: "Flyers distribués",
    value: 1_000_000,
    suffix: "+",
    aConfirmer: false,
  },
  {
    label: "Élèves formés au roller",
    value: 400,
    suffix: "+",
    aConfirmer: false,
  },
  {
    label: "Agents de terrain mobilisables",
    value: 200,
    suffix: "+",
    aConfirmer: false,
  },
  // Dérivé de la source unique des communes
  {
    label: "Communes couvertes",
    value: communes.length,
    suffix: "",
    aConfirmer: false,
  },
];
