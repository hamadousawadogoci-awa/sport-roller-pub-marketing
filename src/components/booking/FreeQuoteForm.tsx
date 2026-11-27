"use client";
// Formulaire de devis libre : lit `?service=<slug>` côté client pour garder la page statique.
import { useSearchParams } from "next/navigation";
import QuoteBriefForm from "@/components/booking/QuoteBriefForm";
import { services } from "@/content/services";

export default function FreeQuoteForm() {
  const param = useSearchParams().get("service");
  // Slug inconnu : on retombe sur « Je ne sais pas encore » (valeur par défaut du formulaire).
  const slug = services.some((s) => s.slug === param) ? (param ?? undefined) : undefined;
  return <QuoteBriefForm mode="free" serviceSlug={slug} />;
}
