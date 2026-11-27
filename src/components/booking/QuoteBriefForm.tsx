"use client";
// Demande de devis en 3 étapes : 1. brief, 2. coordonnées, 3. récapitulatif puis envoi.
// Aucun prix, aucun paiement (CLAUDE.md §7 règle 3). La validation ici sert au confort : le serveur est la référence.
// `mode="service"` : fiche d'une prestation (champs adaptés à la prestation) ; `mode="free"` : demande libre (lot D).
import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import { communes } from "@/content/communes";
import { services } from "@/content/services";
import { servicesDetail, type ServiceBrief } from "@/content/services-detail";
import { buildQuoteSummary, buildQuoteSummaryLines, type QuoteSummary, type SummaryLine } from "@/lib/quotes/summary";
import {
  QUOTE_LIMITS,
  UNKNOWN_SERVICE,
  durationUnits,
  quantityUnits,
  quoteRequestSchema,
} from "@/lib/validation";
import { createQuoteRequest, getQuotePrefill } from "@/server/quotes";
import type { CreateQuoteResult } from "@/server/quote-requests";

type Props = { mode: "service" | "free"; serviceSlug?: string; className?: string };
type Errors = Record<string, string>;

const STEPS = ["Votre projet", "Vos coordonnées", "Récapitulatif"] as const;
const STEP1_KEYS = ["serviceSlug", "quantity", "quantityUnit", "durationValue", "durationUnit", "agentsCount", "zones", "otherLocation", "desiredDate", "message"];
const STEP2_KEYS = ["name", "company", "phone", "email", "consentContact", "website", "startedAt"];

/** Mode libre : tous les champs du brief (rien n'est présumé). */
const FREE_BRIEF: ServiceBrief = { duration: true, agents: true };

const field =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-bg px-4 py-2 text-text placeholder:text-muted focus:border-neon aria-[invalid=true]:border-red-400";
const labelCls = "text-sm font-semibold text-text";
const hint = <span className="font-normal text-muted"> (facultatif)</span>;

type Values = {
  serviceSlug: string;
  quantity: string;
  quantityUnit: string;
  durationValue: string;
  durationUnit: string;
  agentsCount: string;
  communes: string[];
  quartiers: Record<string, string[]>;
  otherLocation: string;
  desiredDate: string;
  message: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  consent: boolean;
  website: string;
};

function issuesToErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): Errors {
  const out: Errors = {};
  for (const i of issues) out[i.path.map(String).join(".") || "form"] ??= i.message;
  return out;
}

const rootKey = (k: string) => k.split(".")[0] ?? k;

export default function QuoteBriefForm({ mode, serviceSlug, className = "" }: Props) {
  const initialSlug = serviceSlug ?? (mode === "free" ? UNKNOWN_SERVICE : "");
  const initialBrief = servicesDetail[initialSlug]?.brief ?? FREE_BRIEF;

  const [values, setValues] = useState<Values>({
    serviceSlug: initialSlug,
    quantity: "",
    quantityUnit: initialBrief.quantityUnit ?? "",
    durationValue: "",
    durationUnit: "DAY",
    agentsCount: "",
    communes: [],
    quartiers: {},
    otherLocation: "",
    desiredDate: "",
    message: "",
    name: "",
    company: "",
    phone: "",
    email: "",
    consent: false,
    website: "",
  });
  // Champs du brief : ceux de la prestation choisie, ou tous si elle est inconnue (mode libre).
  const brief = servicesDetail[values.serviceSlug]?.brief ?? FREE_BRIEF;
  const showQuantity = brief === FREE_BRIEF || brief.quantityUnit !== undefined;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Extract<CreateQuoteResult, { ok: true }> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [fallback, setFallback] = useState<QuoteSummary | null>(null);
  const [connected, setConnected] = useState(false);
  const [review, setReview] = useState<SummaryLine[]>([]);

  const startedAt = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pendingFocus = useRef<"heading" | "error" | null>(null);
  const touched = useRef({ name: false, phone: false, email: false });

  // Horodatage d'ouverture, date minimale (jour d'Abidjan) et préremplissage : après chargement, pour garder la page statique.
  useEffect(() => {
    startedAt.current = Date.now();
    getQuotePrefill()
      .then((p) => {
        if (!p) return;
        setConnected(true);
        setValues((v) => ({
          ...v,
          name: touched.current.name ? v.name : p.name,
          phone: touched.current.phone ? v.phone : p.phone,
          email: touched.current.email ? v.email : p.email,
        }));
      })
      .catch(() => {});
  }, []);

  // Focus : titre de l'étape après un changement d'étape, premier champ en erreur après une validation.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === "error") {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      if (document.activeElement === document.body || !formRef.current?.contains(document.activeElement)) headingRef.current?.focus();
    } else headingRef.current?.focus();
  });

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues((v) => ({ ...v, [key]: value }));

  function toggleCommune(slug: string, checked: boolean) {
    setValues((v) => ({
      ...v,
      communes: checked ? [...v.communes, slug] : v.communes.filter((c) => c !== slug),
      quartiers: checked ? v.quartiers : { ...v.quartiers, [slug]: [] },
    }));
  }

  function toggleQuartier(slug: string, quartier: string, checked: boolean) {
    setValues((v) => {
      const current = v.quartiers[slug] ?? [];
      return { ...v, quartiers: { ...v.quartiers, [slug]: checked ? [...current, quartier] : current.filter((q) => q !== quartier) } };
    });
  }

  /** Données au format du schéma partagé. `withContact: false` met des coordonnées valides factices pour ne tester que le brief. */
  function payload(withContact: boolean) {
    const v = values;
    return {
      source: mode === "service" ? "SERVICE_PAGE" : "FREE_FORM",
      serviceSlug: v.serviceSlug || undefined,
      quantity: showQuantity ? v.quantity : undefined,
      quantityUnit: showQuantity && v.quantity.trim() ? v.quantityUnit : undefined,
      durationValue: brief.duration ? v.durationValue : undefined,
      durationUnit: brief.duration && v.durationValue.trim() ? v.durationUnit : undefined,
      agentsCount: brief.agents ? v.agentsCount : undefined,
      zones: v.communes.map((c) => ({ commune: c, quartiers: v.quartiers[c] ?? [] })),
      otherLocation: v.otherLocation,
      desiredDate: v.desiredDate,
      message: v.message,
      name: withContact ? v.name : "Client",
      company: withContact ? v.company : undefined,
      phone: withContact ? v.phone : "0700000000",
      email: withContact ? v.email : "client@exemple.ci",
      consentContact: withContact ? v.consent : true,
      website: v.website,
      startedAt: startedAt.current || Date.now(),
    };
  }

  function validate(keys: string[], withContact: boolean) {
    const parsed = quoteRequestSchema.safeParse(payload(withContact));
    if (parsed.success) return { data: parsed.data, errors: {} as Errors };
    const all = issuesToErrors(parsed.error.issues);
    const mine: Errors = {};
    for (const [k, m] of Object.entries(all)) if (keys.includes(rootKey(k))) mine[k] = m;
    return { data: null, errors: mine };
  }

  function goTo(next: 1 | 2 | 3) {
    pendingFocus.current = "heading";
    setStep(next);
  }

  function next() {
    setFailure(null);
    const keys = step === 1 ? STEP1_KEYS : STEP2_KEYS;
    const { data, errors: found } = validate(keys, step === 2);
    setErrors(found);
    if (step === 2 && data) setReview(buildQuoteSummaryLines(data));
    if (Object.keys(found).length > 0) {
      pendingFocus.current = "error";
      return;
    }
    goTo((step + 1) as 2 | 3);
  }

  async function send() {
    const { data, errors: found } = validate([...STEP1_KEYS, ...STEP2_KEYS], true);
    if (!data) {
      setErrors(found);
      goTo(Object.keys(found).some((k) => STEP1_KEYS.includes(rootKey(k))) ? 1 : 2);
      pendingFocus.current = "error";
      return;
    }
    setSending(true);
    setFailure(null);
    try {
      const result = await createQuoteRequest(payload(true));
      if (result.ok) {
        setDone(result);
        pendingFocus.current = "heading";
        return;
      }
      // Le serveur est la référence : on affiche ses erreurs sur les bons champs.
      const serverErrors = result.errors ?? {};
      setErrors(serverErrors);
      const fieldKeys = Object.keys(serverErrors).filter((k) => [...STEP1_KEYS, ...STEP2_KEYS].includes(rootKey(k)));
      if (fieldKeys.length > 0) {
        goTo(fieldKeys.some((k) => STEP1_KEYS.includes(rootKey(k))) ? 1 : 2);
        pendingFocus.current = "error";
      }
      setFailure(result.message ?? serverErrors.form ?? "Votre demande n'a pas pu être enregistrée.");
      setFallback(buildQuoteSummary(data));
    } catch {
      setFailure("Un problème de connexion a empêché l'envoi. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.");
      setFallback(buildQuoteSummary(data));
    } finally {
      setSending(false);
    }
  }

  // Aides d'affichage -----------------------------------------------------------------------------
  const errMsg = (k: string) =>
    errors[k] ? (
      <p id={`${k}-err`} className="mt-1 text-sm text-red-400">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: string) => ({
    "aria-invalid": errors[k] ? (true as const) : undefined,
    "aria-describedby": errors[k] ? `${k}-err` : undefined,
  });
  const zonesError = Object.entries(errors).find(([k]) => rootKey(k) === "zones")?.[1];

  // Écran de confirmation -----------------------------------------------------------------------
  if (done) {
    return (
      <section id="devis" aria-labelledby="devis-titre" className={`scroll-mt-24 rounded-2xl border border-neon/40 bg-surface p-5 sm:p-8 ${className}`}>
        <h2 id="devis-titre" ref={headingRef} tabIndex={-1} className="text-3xl text-text outline-none">
          Demande envoyée
        </h2>
        <p role="status" className="mt-3 text-text">
          Votre référence : <strong className="font-mono text-neon">{done.reference}</strong>
        </p>
        <p className="mt-2 text-muted">Nous vous répondons rapidement. Aucun paiement n&apos;est demandé à ce stade.</p>
        {done.trackingPath && !connected && <TrackingLinkBox path={done.trackingPath} />}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button href={done.summary.whatsappHref} target="_blank" rel="noopener noreferrer" size="lg" className="py-2 text-center">
            Envoyer aussi par WhatsApp
          </Button>
          {connected && (
            <Button href="/compte/devis" variant="outline" size="lg">
              Suivre mes devis
            </Button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section id="devis" aria-labelledby="devis-titre" className={`scroll-mt-24 rounded-2xl border border-white/10 bg-surface p-5 sm:p-8 ${className}`}>
      <h2 id="devis-titre" className="text-3xl text-text">
        Demander un devis
      </h2>
      <p className="mt-2 text-muted">Gratuit et sans paiement : nous étudions votre demande puis revenons vers vous avec un prix.</p>

      <ol aria-label="Étapes de la demande" className="mt-5 grid grid-cols-3 gap-2">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n === step ? "current" : n < step ? "done" : "todo";
          return (
            <li key={label} aria-current={state === "current" ? "step" : undefined} className="flex flex-col gap-1">
              <span
                aria-hidden="true"
                className={`h-1 rounded-full ${state === "todo" ? "bg-white/15" : "bg-neon"}`}
              />
              <span className={`text-xs sm:text-sm ${state === "current" ? "font-semibold text-text" : "text-muted"}`}>
                <span className="sr-only">Étape </span>
                {n}
                <span className="sr-only"> sur 3 :</span> {label}
                {state === "done" && <span className="sr-only"> (terminée)</span>}
              </span>
            </li>
          );
        })}
      </ol>

      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (sending) return;
          if (step === 3) void send();
          else next();
        }}
        className="mt-6"
      >
        {failure && (
          <div role="alert" className="mb-5 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
            <p>{failure}</p>
            {fallback && (
              <p className="mt-3">
                <Button href={fallback.whatsappHref} target="_blank" rel="noopener noreferrer" variant="outline" size="md">
                  Envoyer ma demande par WhatsApp
                </Button>
              </p>
            )}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <h3 ref={headingRef} tabIndex={-1} className="text-2xl text-text outline-none">
              1. Votre projet
            </h3>

            {mode === "free" && (
              <div>
                <label htmlFor="serviceSlug" className={labelCls}>Prestation</label>
                <select
                  id="serviceSlug" value={values.serviceSlug} className={field} {...aria("serviceSlug")}
                  onChange={(e) => {
                    const slug = e.target.value;
                    setValues((v) => ({ ...v, serviceSlug: slug, quantityUnit: servicesDetail[slug]?.brief.quantityUnit ?? v.quantityUnit }));
                  }}
                >
                  {services.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.nom}</option>
                  ))}
                  <option value={UNKNOWN_SERVICE}>Je ne sais pas encore</option>
                </select>
                {errMsg("serviceSlug")}
              </div>
            )}

            {showQuantity && (
              <div>
                <label htmlFor="quantity" className={labelCls}>Quantité{hint}</label>
                <div className="mt-1 grid grid-cols-[1fr_8.5rem] gap-2 sm:grid-cols-[1fr_12rem]">
                  <input
                    id="quantity" type="number" inputMode="numeric" min={QUOTE_LIMITS.quantity.min} max={QUOTE_LIMITS.quantity.max}
                    value={values.quantity} onChange={(e) => set("quantity", e.target.value)}
                    placeholder="Ex. 5000" className={`${field} mt-0!`} {...aria("quantity")}
                  />
                  <select aria-label="Unité de la quantité" value={values.quantityUnit} onChange={(e) => set("quantityUnit", e.target.value)} className={`${field} mt-0!`} {...aria("quantityUnit")}>
                    <option value="">Unité…</option>
                    {Object.entries(quantityUnits).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>
                {errMsg("quantity")}
                {errMsg("quantityUnit")}
              </div>
            )}

            {brief.duration && (
              <div>
                <label htmlFor="durationValue" className={labelCls}>Durée{hint}</label>
                <div className="mt-1 grid grid-cols-[1fr_8.5rem] gap-2 sm:grid-cols-[1fr_12rem]">
                  <input
                    id="durationValue" type="number" inputMode="numeric" min={QUOTE_LIMITS.durationValue.min} max={QUOTE_LIMITS.durationValue.max}
                    value={values.durationValue} onChange={(e) => set("durationValue", e.target.value)}
                    placeholder="Ex. 3" className={`${field} mt-0!`} {...aria("durationValue")}
                  />
                  <select aria-label="Unité de la durée" value={values.durationUnit} onChange={(e) => set("durationUnit", e.target.value)} className={`${field} mt-0!`} {...aria("durationUnit")}>
                    {Object.entries(durationUnits).map(([k, u]) => (
                      <option key={k} value={k}>{u.many}</option>
                    ))}
                  </select>
                </div>
                {errMsg("durationValue")}
                {errMsg("durationUnit")}
              </div>
            )}

            {brief.agents && (
              <div>
                <label htmlFor="agentsCount" className={labelCls}>{brief.agentsLabel ?? "Nombre d'agents"}{hint}</label>
                <input
                  id="agentsCount" type="number" inputMode="numeric" min={QUOTE_LIMITS.agentsCount.min} max={QUOTE_LIMITS.agentsCount.max}
                  value={values.agentsCount} onChange={(e) => set("agentsCount", e.target.value)}
                  placeholder="Ex. 4" className={field} {...aria("agentsCount")}
                />
                {errMsg("agentsCount")}
              </div>
            )}

            <fieldset>
              <legend className={labelCls}>Où ? Communes concernées</legend>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {communes.map((c) => (
                  <CheckRow
                    key={c.slug} id={`commune-${c.slug}`} label={c.name}
                    checked={values.communes.includes(c.slug)} onChange={(on) => toggleCommune(c.slug, on)}
                  />
                ))}
              </div>
              {communes.map(
                (c) =>
                  c.quartiers &&
                  values.communes.includes(c.slug) && (
                    <fieldset key={c.slug} className="mt-3 rounded-xl border border-white/10 p-3">
                      <legend className="px-1 text-sm text-muted">Quartiers de {c.name}{hint}</legend>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {c.quartiers.map((q) => (
                          <CheckRow
                            key={q} id={`quartier-${c.slug}-${q}`} label={q}
                            checked={(values.quartiers[c.slug] ?? []).includes(q)} onChange={(on) => toggleQuartier(c.slug, q, on)}
                          />
                        ))}
                      </div>
                    </fieldset>
                  ),
              )}
              {zonesError && <p id="zones-err" className="mt-2 text-sm text-red-400">{zonesError}</p>}
            </fieldset>

            <div>
              <label htmlFor="otherLocation" className={labelCls}>Autre ville ou localité{hint}</label>
              <input
                id="otherLocation" value={values.otherLocation} onChange={(e) => set("otherLocation", e.target.value)}
                maxLength={QUOTE_LIMITS.otherLocationMax} placeholder="Ex. Bouaké, Yamoussoukro…" className={field} {...aria("otherLocation")}
              />
              {errMsg("otherLocation")}
            </div>

            <div>
              <label htmlFor="desiredDate" className={labelCls}>Date souhaitée{hint}</label>
              <input id="desiredDate" type="date" value={values.desiredDate} onChange={(e) => set("desiredDate", e.target.value)} className={field} {...aria("desiredDate")} />
              {errMsg("desiredDate")}
            </div>

            <div>
              <label htmlFor="message" className={labelCls}>{mode === "free" ? "Décrivez votre besoin" : <>Message{hint}</>}</label>
              <textarea
                id="message" rows={4} maxLength={QUOTE_LIMITS.messageMax} value={values.message} onChange={(e) => set("message", e.target.value)}
                placeholder="Objectif, public visé, précisions utiles…" className={field} {...aria("message")}
              />
              {errMsg("message")}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h3 ref={headingRef} tabIndex={-1} className="text-2xl text-text outline-none">
              2. Vos coordonnées
            </h3>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className={labelCls}>Nom</label>
                <input id="name" autoComplete="name" value={values.name} onChange={(e) => { touched.current.name = true; set("name", e.target.value); }} className={field} {...aria("name")} />
                {errMsg("name")}
              </div>
              <div>
                <label htmlFor="company" className={labelCls}>Entreprise{hint}</label>
                <input id="company" autoComplete="organization" value={values.company} onChange={(e) => set("company", e.target.value)} className={field} {...aria("company")} />
                {errMsg("company")}
              </div>
              <div>
                <label htmlFor="phone" className={labelCls}>Téléphone</label>
                <input
                  id="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="07 00 00 00 00"
                  value={values.phone} onChange={(e) => { touched.current.phone = true; set("phone", e.target.value); }} className={field} {...aria("phone")}
                />
                {errMsg("phone")}
              </div>
              <div>
                <label htmlFor="email" className={labelCls}>Email</label>
                <input id="email" type="email" autoComplete="email" value={values.email} onChange={(e) => { touched.current.email = true; set("email", e.target.value); }} className={field} {...aria("email")} />
                {errMsg("email")}
              </div>
            </div>

            <div>
              <label htmlFor="consent" className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm text-text">
                <input
                  id="consent" type="checkbox" checked={values.consent} onChange={(e) => set("consent", e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-neon" {...aria("consentContact")}
                />
                J&apos;accepte d&apos;être recontacté au sujet de ma demande.
              </label>
              {errMsg("consentContact")}
            </div>

            {/* Piège à robots : hors écran, invisible pour les lecteurs d'écran, jamais atteint au clavier. */}
            <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
              <label>
                Ne pas remplir
                <input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set("website", e.target.value)} />
              </label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h3 ref={headingRef} tabIndex={-1} className="text-2xl text-text outline-none">
              3. Voici votre demande
            </h3>
            <dl className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10">
              {review.map((l) => (
                <div key={l.label} className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                  <dt className="text-sm text-muted">{l.label}</dt>
                  <dd className="break-words text-text">{l.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-muted">Aucun prix à ce stade : nous vous communiquons le devis après étude de votre demande.</p>
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          {step > 1 ? (
            <Button variant="outline" size="lg" disabled={sending} onClick={() => { setErrors({}); setFailure(null); goTo((step - 1) as 1 | 2); }}>
              Modifier
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" size="lg" disabled={sending}>
            {step === 3 ? (sending ? "Envoi en cours…" : "Envoyer ma demande") : "Continuer"}
          </Button>
        </div>
        <p className="sr-only" aria-live="polite">
          {sending
            ? "Envoi de la demande en cours"
            : Object.keys(errors).length > 0
              ? "Certains champs sont à corriger : voir les messages sous les champs."
              : ""}
        </p>
      </form>
    </section>
  );
}

/** Lien secret de suivi (visiteur sans compte) : affiché une seule fois, avec un bouton pour le copier. */
function TrackingLinkBox({ path }: { path: string }) {
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);
  const linkRef = useRef<HTMLParagraphElement>(null);
  const url = `${window.location.origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      // Presse-papiers indisponible : on sélectionne le lien pour une copie manuelle.
      if (linkRef.current) window.getSelection()?.selectAllChildren(linkRef.current);
      setCopied("fail");
    }
  }

  return (
    <div className="mt-6 rounded-xl border border-neon/40 bg-bg p-4">
      <h3 className="text-xl text-text">Gardez ce lien pour suivre votre demande</h3>
      <p className="mt-1 text-sm text-muted">
        Il vous permet de voir où en est votre demande, sans compte. Attention : toute personne qui a ce lien peut voir
        l&apos;état de la demande. Ne le partagez pas.
      </p>
      <p id="lien-suivi-titre" className="mt-3 text-sm font-semibold text-text">
        Votre lien de suivi
      </p>
      <p
        id="lien-suivi" ref={linkRef} aria-labelledby="lien-suivi-titre"
        className="mt-1 select-all break-all rounded-xl border border-white/15 bg-surface px-3 py-2 font-mono text-sm text-text"
      >
        {url}
      </p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant="outline" size="md" onClick={() => void copy()}>
          Copier le lien
        </Button>
        <a href={path} className="inline-flex min-h-11 items-center text-sm font-semibold text-neon underline underline-offset-4">
          Ouvrir la page de suivi
        </a>
      </div>
      <p aria-live="polite" className="mt-2 text-sm text-neon">
        {copied === "ok" ? "Lien copié." : copied === "fail" ? "Copie impossible : le lien est sélectionné, copiez-le manuellement." : ""}
      </p>
    </div>
  );
}

function CheckRow({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label
      htmlFor={id}
      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${checked ? "border-neon bg-neon/10 text-text" : "border-white/15 text-muted hover:border-white/40"}`}
    >
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-neon" />
      {label}
    </label>
  );
}
