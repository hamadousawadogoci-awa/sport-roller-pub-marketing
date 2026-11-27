// 404 des pages publiques (en-tête et pied de page fournis par le layout du groupe).
import type { Metadata } from "next";
import NotFoundMessage from "@/components/sections/NotFoundMessage";

export const metadata: Metadata = { title: "Page introuvable" };

export default function NotFound() {
  return <NotFoundMessage />;
}
