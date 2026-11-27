// CGV : conditions générales de vente (version provisoire, à valider par un juriste).
// Toute information absente de docs/contenue/infos-entreprise.md est laissée en « [À compléter] ».
import type { Metadata } from "next";
import Link from "next/link";
import LegalDocument, { ToComplete, type LegalArticle } from "@/components/sections/LegalDocument";
import { entreprise, emailHref } from "@/content/contact";

export const metadata: Metadata = {
  title: "Conditions générales de vente",
  description:
    "Conditions générales de vente de SPORT ROLLER PUB MARKETING : prestations publicitaires sur devis, cours de roller, boutique, paiement en ligne et données personnelles.",
  alternates: { canonical: "/cgv" },
};

const articles: LegalArticle[] = [
  {
    id: "objet",
    title: "Objet",
    body: (
      <>
        <p>
          Les présentes conditions générales de vente encadrent les commandes passées sur ce site auprès de{" "}
          {entreprise.nom}, basée à Cocody, Abidjan (Côte d&apos;Ivoire). Elles couvrent les prestations de publicité terrain
          (SPORT ROLLER PUB), les cours de roller et la boutique d&apos;équipements (ROLLER TRAINING &amp; SHOP).
        </p>
        <p>Toute commande ou demande implique l&apos;acceptation de ces conditions.</p>
      </>
    ),
  },
  {
    id: "prestations-pub",
    title: "Prestations publicitaires",
    body: (
      <>
        <p>
          Les prestations publicitaires se font <strong>sur devis</strong> : le site ne calcule pas de prix final pour ces
          prestations. La demande de devis est gratuite et ne vous engage pas.
        </p>
        <p>
          Le prix est fixé par l&apos;entreprise après étude de votre demande. Le paiement n&apos;est possible
          <strong> qu&apos;après validation du prix</strong> par l&apos;entreprise et acceptation du devis par le client.
        </p>
        <p>
          Acompte : <ToComplete label="montant ou pourcentage de l'acompte" />
        </p>
        <p>
          Annulation ou report d&apos;une campagne (y compris en cas de pluie) : <ToComplete label="conditions et délai de prévenance" />
        </p>
      </>
    ),
  },
  {
    id: "cours",
    title: "Cours de roller",
    body: (
      <>
        <p>
          Les cours sont réservés depuis le site, à partir de 3 ans. Les cours à domicile et individuels se font selon
          l&apos;horaire du client et la disponibilité du coach ; l&apos;adresse et la zone sont nécessaires et la zone doit
          être desservie. Les cours collectifs ont lieu les samedis et dimanches selon le planning de chaque zone.
        </p>
        <p>
          Les cours collectifs ont un nombre de places limité : une réservation n&apos;est possible que s&apos;il reste une
          place. Pendant le paiement, la place est bloquée un temps limité, puis libérée si le paiement n&apos;aboutit pas.
        </p>
        <p>
          Annulation ou report d&apos;un cours : <ToComplete label="conditions et délai de prévenance" />
        </p>
        <p>
          Matériel fourni ou à apporter : <ToComplete label="matériel" />
        </p>
      </>
    ),
  },
  {
    id: "boutique",
    title: "Boutique",
    body: (
      <>
        <p>
          Les prix sont indiqués en francs CFA (FCFA), toutes sommes en entiers. Le prix payé est celui recalculé par nos
          serveurs au moment de la commande. Les articles dépendent du stock disponible : une variante en rupture ne peut pas
          être commandée, et le stock est confirmé au paiement.
        </p>
        <p>
          Livraison (modalités, délais, frais) : <ToComplete label="livraison" />
        </p>
        <p>
          Retrait sur place à Cocody : <ToComplete label="lieu et horaires exacts" />
        </p>
        <p>
          Échanges et retours : <ToComplete label="politique de retours" />
        </p>
      </>
    ),
  },
  {
    id: "paiement",
    title: "Paiement en ligne",
    body: (
      <>
        <p>
          Le paiement est possible par Mobile Money (Orange Money, MTN MoMo, Moov Money, Wave) et par carte bancaire. Il est
          réalisé sur la page d&apos;un <strong>prestataire de paiement</strong> indépendant.
        </p>
        <p>
          Aucune donnée de carte bancaire n&apos;est conservée par {entreprise.nom}. Une commande, une réservation ou un devis
          est considéré comme payé uniquement après confirmation du paiement par le prestataire.
        </p>
      </>
    ),
  },
  {
    id: "donnees",
    title: "Données personnelles",
    body: (
      <>
        <p>
          Les informations demandées (nom, téléphone au format ivoirien, email, adresse pour les livraisons et cours à
          domicile) servent uniquement à traiter votre demande, votre commande ou votre réservation, et à vous contacter à ce
          sujet.
        </p>
        <p>
          Pour toute question ou demande sur vos données, écrivez à <a href={emailHref}>{entreprise.email}</a>. Durée de
          conservation : <ToComplete label="durée de conservation" />
        </p>
      </>
    ),
  },
  {
    id: "droit",
    title: "Droit applicable et litiges",
    body: (
      <>
        <p>
          Les présentes conditions sont soumises au droit applicable en Côte d&apos;Ivoire. En cas de difficulté, contactez
          d&apos;abord l&apos;entreprise (<Link href="/contact">page contact</Link>) pour trouver une solution amiable.
        </p>
        <p>
          Tribunal compétent : <ToComplete label="juridiction compétente" />
        </p>
      </>
    ),
  },
];

export default function Page() {
  return (
    <LegalDocument
      title="Conditions générales de vente"
      intro={<p>Dernière mise à jour : <ToComplete label="date" /></p>}
      articles={articles}
    />
  );
}
