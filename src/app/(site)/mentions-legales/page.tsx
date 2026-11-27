// Mentions légales (version provisoire, à valider par un juriste).
// Informations légales de l'entreprise : volontairement vides tant que le client ne les a pas fournies.
import type { Metadata } from "next";
import LegalDocument, { ToComplete, type LegalArticle } from "@/components/sections/LegalDocument";
import { entreprise, emailHref, phoneHref } from "@/content/contact";

export const metadata: Metadata = {
  title: "Mentions légales",
  description:
    "Mentions légales de SPORT ROLLER PUB MARKETING : éditeur du site, adresse à Cocody (Abidjan), contact, hébergement et propriété intellectuelle.",
  alternates: { canonical: "/mentions-legales" },
};

const articles: LegalArticle[] = [
  {
    id: "editeur",
    title: "Éditeur du site",
    body: (
      <ul>
        <li>Nom commercial : {entreprise.nom}</li>
        <li>Forme juridique et raison sociale : <ToComplete label="forme juridique" /></li>
        <li>Capital social : <ToComplete label="capital" /></li>
        <li>RCCM : <ToComplete label="numéro RCCM" /></li>
        <li>Numéro de compte contribuable (NCC) : <ToComplete label="NCC" /></li>
        <li>Directeur de la publication : <ToComplete label="nom du responsable de la publication" /></li>
      </ul>
    ),
  },
  {
    id: "adresse",
    title: "Adresse",
    body: (
      <>
        <p>Siège : Cocody, Abidjan (Côte d&apos;Ivoire).</p>
        <p>Adresse postale complète : <ToComplete label="adresse du siège" /></p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <ul>
        <li>Téléphone : <a href={phoneHref}>{entreprise.phone.display}</a></li>
        <li>WhatsApp : {entreprise.whatsapp.display}</li>
        <li>Email : <a href={emailHref}>{entreprise.email}</a></li>
      </ul>
    ),
  },
  {
    id: "hebergement",
    title: "Hébergement",
    body: (
      <>
        <p>
          Le site est hébergé par Vercel, et ses données (comptes, base de données, images) sont gérées par Supabase.
        </p>
        <p>Adresses des hébergeurs : <ToComplete label="coordonnées légales des hébergeurs" /></p>
      </>
    ),
  },
  {
    id: "propriete",
    title: "Propriété intellectuelle",
    body: (
      <p>
        Les textes, images, vidéos, logos et éléments graphiques du site sont la propriété de {entreprise.nom} ou utilisés
        avec autorisation. Toute reproduction sans accord écrit préalable est interdite.
      </p>
    ),
  },
];

export default function Page() {
  return <LegalDocument title="Mentions légales" articles={articles} />;
}
