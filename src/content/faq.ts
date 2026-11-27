// Questions fréquentes — source : docs/contenue/infos-entreprise.md §9.
// Les questions dont la réponse est « À COMPLÉTER / À CONFIRMER » (impression des flyers, pluie) sont volontairement absentes.
import { entreprise } from "./contact";
import { fraisInscriptionFCFA } from "./cours";
import { formatFCFA } from "@/lib/format";

export type Faq = { q: string; a: string };

export const faq: readonly Faq[] = [
  {
    q: "Dans quelles zones intervenez-vous ?",
    a: "Dans toutes les communes d'Abidjan et dans les autres villes et localités de Côte d'Ivoire, selon les besoins de la mission.",
  },
  {
    q: "Comment obtenir un devis pour une campagne publicitaire ?",
    a: `Contactez-nous en priorité sur WhatsApp au ${entreprise.whatsapp.display} ou par email, en précisant votre besoin, la zone, la période et le volume souhaité. Vous pouvez aussi utiliser le formulaire de devis du site.`,
  },
  {
    q: "Combien de temps à l'avance faut-il réserver une campagne ?",
    a: "Le délai dépend de l'ampleur de la campagne et des équipes à mobiliser. Contactez-nous pour vérifier les disponibilités.",
  },
  {
    q: "Comment prouvez-vous que la distribution a été faite ?",
    a: "Les modalités de suivi et de compte rendu sont définies avec le client avant la campagne.",
  },
  {
    q: "À partir de quel âge peut-on apprendre le roller ?",
    a: "À partir de 3 ans.",
  },
  {
    q: "Où se déroulent les cours collectifs ?",
    a: "Cocody (Université / Campus), Bingerville, Port-Bouët, Marcory, Koumassi et Yopougon.",
  },
  {
    q: "Peut-on prendre des cours à domicile ?",
    a: "Oui, selon la zone et les disponibilités du client.",
  },
  {
    q: "Combien coûte un cours individuel ?",
    a: "10 000 FCFA par séance de 1 à 2 heures maximum, ou 50 000 FCFA pour le forfait mensuel individuel.",
  },
  {
    q: "Combien coûtent les cours en groupe ?",
    a: `25 000 FCFA pour 8 séances, à raison de deux séances par semaine le week-end. Frais d'inscription : ${formatFCFA(fraisInscriptionFCFA)}.`,
  },
  {
    q: "Quand êtes-vous disponibles ?",
    a: entreprise.disponibilite,
  },
  {
    q: "Quels moyens de paiement sont acceptés ?",
    a: "Orange Money, MTN MoMo, Moov Money, Wave et carte bancaire, sous réserve de la configuration du prestataire de paiement.",
  },
  {
    q: "Quel est votre délai de réponse ?",
    a: "Nous répondons immédiatement dans la mesure du possible. WhatsApp est le moyen à privilégier.",
  },
];
