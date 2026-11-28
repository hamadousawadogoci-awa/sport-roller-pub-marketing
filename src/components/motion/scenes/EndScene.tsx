// Scène 6 (86-97,1 s) : coordonnées (src/content/contact.ts), gros bouton « Demander un devis » et logo.
// Reste affichée jusqu'à la fin de la vidéo.
import Link from "next/link";
import { entreprise } from "@/content/contact";
import MotionLogo from "../MotionLogo";
import { MOTION_QUOTE_HREF } from "../motion-timeline";
import { LEFT_COL, q, q1, RIGHT_COL, SCENE_CLASS, showScene, slideIn, type BuildArgs } from "../motion-anim";

function Contact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div data-contact>
      <p className="font-sans text-[26px] font-semibold uppercase tracking-[0.18em] text-neon-soft">{label}</p>
      <p className="font-display text-[88px] leading-[1] text-text">{children}</p>
    </div>
  );
}

export default function EndScene() {
  return (
    <section data-scene="end" aria-label="Contact" className={SCENE_CLASS}>
      <div className={`${LEFT_COL} top-[190px] flex flex-col items-center gap-14`}>
        <div data-end-logo>
          <MotionLogo size={400} />
        </div>
        <Link
          href={MOTION_QUOTE_HREF}
          data-cta
          className="flex h-[130px] w-full items-center justify-center rounded-full bg-neon font-display text-[68px] uppercase leading-none tracking-wide text-on-neon shadow-[0_0_40px_var(--glow-neon),0_0_90px_var(--glow-neon-soft)]"
        >
          Demander un devis
        </Link>
      </div>
      <div className={`${RIGHT_COL} top-[190px] flex flex-col gap-12`}>
        <Contact label="WhatsApp">{entreprise.whatsapp.short}</Contact>
        <Contact label="Appel">{entreprise.phone.short}</Contact>
        <Contact label="E-mail">
          <span className="whitespace-nowrap text-[48px]">{entreprise.email}</span>
        </Contact>
      </div>
    </section>
  );
}

export function buildEnd({ tl, stage, start, reduce }: BuildArgs) {
  const scene = stage.querySelector<HTMLElement>('[data-scene="end"]');
  if (!scene) return;
  showScene(tl, scene, start, null);
  const logo = q1(scene, "[data-end-logo]");
  const outline = q1(scene, "[data-logo-outline]");
  const cta = q1(scene, "[data-cta]");
  const contacts = q(scene, "[data-contact]");

  slideIn(tl, logo, "left", start + 0.2, reduce);
  slideIn(tl, contacts, "right", start + 0.35, reduce, { stagger: 0.25 });
  tl.fromTo(outline, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "none" }, start + 1);
  // Le bouton arrive avec un petit rebond d'échelle
  if (reduce) tl.fromTo(cta, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none" }, start + 1.6);
  else tl.fromTo(cta, { scale: 0.85, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(2)" }, start + 1.6);
}
