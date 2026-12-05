// Couche d'ambiance de tout le site, montée une seule fois dans le layout racine : fond au trait,
// pilote des thèmes et balayage entre les pages. Purement décorative.
import "./backdrop.css";
import PageSweep from "./PageSweep";
import SiteBackdrop from "./SiteBackdrop";
import ThemeDriver from "./ThemeDriver";

export default function Ambiance() {
  return (
    <>
      <SiteBackdrop />
      <ThemeDriver />
      <PageSweep />
    </>
  );
}
