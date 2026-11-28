"use client";
// Devis instantané (/pub/devis) : en moins de 2 minutes, le client chiffre, réserve et paie l'acompte.
// 1. quantité (flyers en grand ; ou hôtesses / caravane)  2. formule en cartes cliquables, prix calculé à la saisie
// 3. zones (communes + quartiers de Cocody, une seule liste) et description  4. coordonnées + récapitulatif
// 5. paiement de l'acompte (page SasPay)  6. confirmation (/pub/devis/confirmation).
// Les prix affichés ici sont INDICATIFS : le serveur recalcule tout à l'envoi et seul son résultat est enregistré.
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Button from "@/components/ui/Button";
import ContactHelp from "./ContactHelp";
import { PENDING_KEY } from "./pending-key";
import { communes } from "@/content/communes";
import { abidjanDay } from "@/lib/dates";
import { formatFCFA } from "@/lib/format";
import { computeInstantDetails, instantRecapLines, type InstantDetails } from "@/lib/quotes/instant-details";
import {
  CARAVAN_DAY_FROM,
  CARAVAN_LIMITS,
  FLYER_DISCOUNTS,
  FLYER_LIMITS,
  flyerDiscountRate,
  flyerOffers,
  formatRate,
  formulaInfo,
  HOSTESS_LIMITS,
  HOSTESS_RATES,
  hostessOffer,
  slotInfo,
  type Formula,
  type HalfDaySlot,
} from "@/lib/quotes/instant-pricing";
import { instantPrestationLabels, type InstantPrestation } from "@/lib/quotes/instant-schema";
import { payNow } from "@/server/payments-actions";
import { createInstantQuote, getQuotePrefill } from "@/server/quotes";

type Pending = { reference: string; token?: string; deposit: number; at: number };

const field =
  "mt-1 block min-h-12 w-full rounded-xl border border-white/15 bg-bg px-4 py-2 text-text placeholder:text-muted/70 focus:border-neon focus:outline-none aria-[invalid=true]:border-red-400";
const labelCls = "text-sm font-semibold text-text";
const stepTitle = "font-display text-3xl tracking-wide sm:text-4xl";

const COCODY = communes.find((c) => c.slug === "cocody");

const MESSAGE_EXAMPLE =
  "Ex. : lancement d'un nouveau restaurant, distribution devant les écoles et les marchés, public : familles du quartier.";

const noSubscribe = () => () => {};
function readPendingRaw(): string | null {
  try {
    return window.localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}
function parsePending(raw: string | null): Pending | null {
  try {
    if (!raw) return null;
    const p = JSON.parse(raw) as Pending;
    // Au-delà de 7 jours, on n'en parle plus (le lien de suivi reçu par email reste valable).
    return typeof p.reference === "string" && Date.now() - p.at < 7 * 86_400_000 ? p : null;
  } catch {
    return null;
  }
}
function writePending(p: Pending | null) {
  try {
    if (p) window.localStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else window.localStorage.removeItem(PENDING_KEY);
  } catch {
    /* navigation privée : rien à garder */
  }
}

function nextIsoDay(day: string): string {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const digitsOnly = (v: string) => v.replace(/\D/g, "").slice(0, 7);

// ─── Petits composants ──────────────────────────────────────────────────────

function Stepper({ id, label, value, min, max, onChange, unit }: { id: string; label: string; value: number; min: number; max: number; onChange: (n: number) => void; unit: string }) {
  const btn = "grid size-12 place-items-center rounded-full border border-white/20 text-2xl text-text hover:border-neon hover:text-neon disabled:opacity-30";
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={`${label} : moins`}>
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            const n = Number(digitsOnly(e.target.value));
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n || min)));
          }}
          className="h-12 w-20 rounded-xl border border-white/15 bg-bg text-center font-display text-3xl text-text focus:border-neon focus:outline-none"
        />
        <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={`${label} : plus`}>
          +
        </button>
        <span className="text-muted">{unit}</span>
      </div>
    </div>
  );
}

function StepHeader({ n, title, done }: { n: number; title: string; done?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className={`grid size-10 shrink-0 place-items-center rounded-full font-display text-2xl ${done ? "bg-neon text-bg" : "border border-neon text-neon"}`}
      >
        {n}
      </span>
      <h2 className={stepTitle}>
        <span className="sr-only">Étape {n} : </span>
        {title}
      </h2>
    </div>
  );
}

/** Piste de progression : un roller glisse le long de la ligne néon (transform uniquement). */
function Track({ progress }: { progress: number }) {
  return (
    <div className="sticky top-16 z-20 -mx-4 mb-8 bg-bg/90 px-4 py-3 backdrop-blur sm:top-20" aria-hidden="true">
      <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-neon shadow-neon motion-safe:transition-transform motion-safe:duration-500"
          style={{ transform: `scaleX(${Math.max(0.04, progress)})` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[11px] font-semibold uppercase tracking-widest text-muted">
        <span>Quantité</span>
        <span>Formule</span>
        <span>Zones</span>
        <span>Récap</span>
        <span>Acompte</span>
      </div>
    </div>
  );
}

function Recap({ details, zones, otherLocation, desiredDate, message }: { details: InstantDetails; zones: string[]; otherLocation: string; desiredDate: string; message: string }) {
  const lines = instantRecapLines(details, { zones, otherLocation: otherLocation || null, desiredDate: desiredDate || null, message: message || null });
  return (
    <dl className="divide-y divide-white/10 rounded-2xl border border-neon/40 bg-bg/60">
      {lines.map((l) => (
        <div key={l.label} className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-2.5">
          <dt className="text-sm text-muted">{l.label}</dt>
          <dd className={`max-w-full break-words text-right ${l.strong ? "font-display text-2xl tracking-wide text-neon" : "text-text"}`}>{l.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ─── Composant principal ────────────────────────────────────────────────────

export default function InstantQuote() {
  const uid = useId();
  const [prestation, setPrestation] = useState<InstantPrestation>("flyers");
  const [flyersRaw, setFlyersRaw] = useState("");
  const [formula, setFormula] = useState<Formula | null>(null);
  const [slot, setSlot] = useState<HalfDaySlot>("MORNING");
  const [hostesses, setHostesses] = useState(2);
  const [days, setDays] = useState(1);
  const [communesSel, setCommunesSel] = useState<Set<string>>(new Set());
  const [quartiersSel, setQuartiersSel] = useState<Set<string>>(new Set());
  const [otherLocation, setOtherLocation] = useState("");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [desiredDate, setDesiredDate] = useState("");
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ reference: string; token?: string; details: InstantDetails; payable: boolean } | null>(null);
  const [payMessage, setPayMessage] = useState("");
  // Valeurs propres au navigateur (lues après l'hydratation : la page reste statique).
  const storedPending = useSyncExternalStore(noSubscribe, readPendingRaw, () => null);
  const minDate = useSyncExternalStore(noSubscribe, () => nextIsoDay(abidjanDay()), () => "");
  const [pendingOverride, setPending] = useState<Pending | null | undefined>(undefined);
  const pending = pendingOverride !== undefined ? pendingOverride : parsePending(storedPending);
  const startedAt = useRef(0);
  const touched = useRef({ name: false, phone: false, email: false });
  const doneRef = useRef<HTMLDivElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  // Après chargement (la page reste statique) : horodatage anti-robot, date minimale, préremplissage, demande en cours.
  useEffect(() => {
    startedAt.current = Date.now();
    getQuotePrefill()
      .then((p) => {
        if (!p) return;
        if (!touched.current.name) setName(p.name);
        if (!touched.current.phone) setPhone(p.phone);
        if (!touched.current.email) setEmail(p.email);
      })
      .catch(() => {});
  }, []);

  const flyers = Number(flyersRaw) || 0;
  const offers = useMemo(() => (prestation === "flyers" ? flyerOffers(flyers) : []), [prestation, flyers]);
  const tooMany = prestation === "flyers" && flyers > FLYER_LIMITS.max;

  const details = useMemo(
    () =>
      computeInstantDetails({
        prestation,
        flyers: prestation === "flyers" ? flyers : undefined,
        formula: prestation === "caravane" ? undefined : (formula ?? undefined),
        slot,
        hostesses: prestation === "hotesses" ? hostesses : undefined,
        days: prestation === "flyers" ? undefined : days,
      }),
    [prestation, flyers, formula, slot, hostesses, days],
  );

  const zonesPayload = useMemo(() => {
    const list: { commune: string; quartiers: string[] }[] = [];
    for (const c of communes) {
      const q = c.slug === "cocody" ? (COCODY?.quartiers ?? []).filter((x) => quartiersSel.has(x)) : [];
      if (communesSel.has(c.slug) || q.length) list.push({ commune: c.slug, quartiers: q });
    }
    return list;
  }, [communesSel, quartiersSel]);
  const zoneLabels = zonesPayload.map((z) => {
    const n = communes.find((c) => c.slug === z.commune)?.name ?? z.commune;
    return z.quartiers.length ? `${n} (${z.quartiers.join(", ")})` : n;
  });

  const step1 = prestation === "flyers" ? flyers >= FLYER_LIMITS.min && !tooMany : true;
  const step2 = step1 && details !== null;
  const step3 = step2 && (zonesPayload.length > 0 || otherLocation.trim().length > 1);
  const step4 = step3 && name.trim().length > 1 && phone.replace(/\D/g, "").length >= 10 && /\S+@\S+\.\S+/.test(email) && Boolean(desiredDate);
  const progress = done ? 1 : step4 ? 0.8 : step3 ? 0.6 : step2 ? 0.4 : step1 ? 0.2 : 0;

  function pickPrestation(p: InstantPrestation) {
    setPrestation(p);
    setFormula(null);
    setDays(1);
    setErrors({});
  }
  function toggleCommune(slug: string) {
    setCommunesSel((s) => {
      const n = new Set(s);
      if (n.has(slug)) {
        n.delete(slug);
        if (slug === "cocody") setQuartiersSel(new Set());
      } else n.add(slug);
      return n;
    });
  }
  function toggleQuartier(q: string) {
    setQuartiersSel((s) => {
      const n = new Set(s);
      if (n.has(q)) n.delete(q);
      else n.add(q);
      return n;
    });
  }
  const allSelected = communesSel.size === communes.length;
  function toggleAll() {
    setCommunesSel(allSelected ? new Set() : new Set(communes.map((c) => c.slug)));
    if (allSelected) setQuartiersSel(new Set());
  }

  async function startPayment(reference: string, token: string | undefined) {
    setPayMessage("");
    try {
      const res = await payNow({ kind: "quote", reference, ...(token ? { token } : {}) });
      if (res.ok) {
        window.location.assign(res.checkoutUrl);
        return true;
      }
      setPayMessage(res.message);
    } catch {
      setPayMessage("Connexion impossible. Vérifiez votre connexion et réessayez.");
    }
    return false;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending || !details) return;
    setSending(true);
    setErrors({});
    setAlert("");
    try {
      const res = await createInstantQuote({
        prestation,
        flyers: prestation === "flyers" ? flyers : undefined,
        formula: prestation === "caravane" ? undefined : formula,
        slot: formula === "HALF_DAY" ? slot : undefined,
        hostesses: prestation === "hotesses" ? hostesses : undefined,
        days: prestation === "flyers" ? undefined : days,
        zones: zonesPayload,
        otherLocation,
        message,
        name,
        phone,
        email,
        desiredDate,
        website,
        startedAt: startedAt.current || Date.now(),
      });
      if (!res.ok) {
        setErrors(res.errors ?? {});
        setAlert(res.message ?? "Certaines informations sont à corriger (voir en rouge).");
        setSending(false);
        requestAnimationFrame(() => alertRef.current?.focus());
        return;
      }
      setDone({ reference: res.reference, token: res.token, details: res.details, payable: res.payable });
      if (res.payable) {
        const p = { reference: res.reference, token: res.token, deposit: res.details.deposit, at: Date.now() };
        writePending(p);
        setPending(p);
        const redirected = await startPayment(res.reference, res.token);
        if (redirected) return;
      }
      setSending(false);
      requestAnimationFrame(() => doneRef.current?.focus());
    } catch {
      setAlert("Connexion impossible. Vérifiez votre connexion et réessayez.");
      setSending(false);
    }
  }

  const err = (k: string) => errors[k] ?? Object.entries(errors).find(([key]) => key.startsWith(`${k}.`))?.[1];
  const aria = (k: string) => (err(k) ? { "aria-invalid": true, "aria-describedby": `${uid}-${k}-err` } : {});
  const errorText = (k: string) =>
    err(k) ? (
      <p id={`${uid}-${k}-err`} className="mt-1 text-sm text-red-300">
        {err(k)}
      </p>
    ) : null;

  const nextTier = prestation === "flyers" && flyers > 0 ? [...FLYER_DISCOUNTS].reverse().find((d) => flyers < d.minFlyers) : undefined;
  const section = "devis-enter rounded-3xl border border-white/10 bg-surface p-5 sm:p-8";

  // ─── Après l'envoi : paiement de l'acompte (ou demande de caravane enregistrée) ───
  if (done) {
    return (
      <div ref={doneRef} tabIndex={-1} className={`${section} border-neon/50 outline-none`} aria-live="polite">
        <Track progress={1} />
        <p className="text-sm font-semibold uppercase tracking-widest text-neon">Demande enregistrée</p>
        <h2 className={`${stepTitle} mt-1 break-all`}>Réservation {done.reference}</h2>
        <div className="mt-5">
          <Recap details={done.details} zones={zoneLabels} otherLocation={otherLocation} desiredDate={desiredDate} message={message} />
        </div>
        {done.payable ? (
          <div className="mt-6 space-y-3">
            <p>Votre créneau sera réservé dès le paiement de l&apos;acompte. Votre demande reste enregistrée : vous pouvez réessayer à tout moment.</p>
            <Button size="lg" onClick={() => void startPayment(done.reference, done.token)} className="w-full sm:w-auto">
              Payer l&apos;acompte de {formatFCFA(done.details.deposit)}
            </Button>
            {payMessage ? (
              <p role="alert" className="text-sm text-amber-300">
                {payMessage}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mt-6">Notre équipe vous recontacte rapidement pour confirmer le prix de votre caravane. Aucun paiement n&apos;est demandé à ce stade.</p>
        )}
        <ContactHelp reference={done.reference} />
      </div>
    );
  }

  return (
    <div>
      <Track progress={progress} />

      {pending ? (
        <div className="devis-enter mb-6 rounded-2xl border border-amber-300/40 bg-amber-300/10 p-4">
          <p className="text-sm">
            Votre demande <strong className="break-all">{pending.reference}</strong> attend le paiement de l&apos;acompte ({formatFCFA(pending.deposit)}).
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button size="sm" onClick={() => void startPayment(pending.reference, pending.token)}>
              Reprendre le paiement
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { writePending(null); setPending(null); }}>
              Faire une nouvelle demande
            </Button>
          </div>
          {payMessage ? (
            <p role="alert" className="mt-2 text-sm text-amber-300">
              {payMessage}
            </p>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        {alert ? (
          <div ref={alertRef} tabIndex={-1} role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300 outline-none">
            {alert}
          </div>
        ) : null}

        {/* Piège à robots : invisible pour les visiteurs. */}
        <div className="hidden" aria-hidden="true">
          <label>
            Site web
            <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>

        {/* ── Étape 1 : quantité ── */}
        <section className={section} aria-labelledby={`${uid}-s1`}>
          <fieldset>
            <legend className="sr-only">Prestation</legend>
            <div className="mb-6 flex flex-wrap gap-2">
              {(Object.keys(instantPrestationLabels) as InstantPrestation[]).map((p) => (
                <label key={p} className="cursor-pointer">
                  <input type="radio" name="prestation" value={p} checked={prestation === p} onChange={() => pickPrestation(p)} className="peer sr-only" />
                  <span className="inline-flex min-h-10 items-center rounded-full border border-white/15 px-4 text-sm font-semibold text-muted transition-colors peer-checked:border-neon peer-checked:bg-neon peer-checked:text-bg peer-focus-visible:ring-2 peer-focus-visible:ring-neon">
                    {instantPrestationLabels[p]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {prestation === "flyers" ? (
            <div id={`${uid}-s1`}>
              <label htmlFor={`${uid}-flyers`} className="block font-display text-4xl leading-none tracking-wide sm:text-6xl">
                Combien de flyers devez-vous distribuer&nbsp;?
              </label>
              <div className="relative mt-5">
                <input
                  id={`${uid}-flyers`}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Ex. 1 500"
                  value={flyersRaw ? Number(flyersRaw).toLocaleString("fr-FR") : ""}
                  onChange={(e) => {
                    setFlyersRaw(digitsOnly(e.target.value));
                  }}
                  className="block h-20 w-full rounded-2xl border-2 border-neon/50 bg-bg px-5 pr-28 font-display text-5xl tracking-wide text-neon placeholder:text-white/20 focus:border-neon focus:shadow-neon focus:outline-none sm:h-24 sm:text-6xl"
                  {...aria("flyers")}
                />
                <span className="pointer-events-none absolute inset-y-0 right-5 flex items-center text-lg text-muted">flyers</span>
              </div>
              {errorText("flyers")}
              {tooMany ? (
                <p className="mt-3 text-amber-300">
                  Au-delà de {FLYER_LIMITS.max.toLocaleString("fr-FR")} flyers, appelez-nous ou écrivez-nous sur WhatsApp : nous préparons une offre sur mesure.
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  Réduction : {FLYER_DISCOUNTS.slice().reverse().map((d) => `${formatRate(d.rate)} dès ${d.minFlyers.toLocaleString("fr-FR")}`).join(" · ")} flyers.
                </p>
              )}
            </div>
          ) : prestation === "hotesses" ? (
            <div id={`${uid}-s1`} className="space-y-5">
              <p className="font-display text-4xl leading-none tracking-wide sm:text-5xl">De combien d&apos;hôtesses avez-vous besoin&nbsp;?</p>
              <div className="flex flex-wrap gap-6">
                <Stepper id={`${uid}-hostesses`} label="Hôtesses" value={hostesses} min={HOSTESS_LIMITS.min} max={HOSTESS_LIMITS.max} onChange={setHostesses} unit="hôtesse(s)" />
                <Stepper id={`${uid}-days`} label="Nombre de jours" value={days} min={HOSTESS_LIMITS.daysMin} max={HOSTESS_LIMITS.daysMax} onChange={setDays} unit="jour(s)" />
              </div>
            </div>
          ) : (
            <div id={`${uid}-s1`} className="space-y-5">
              <p className="font-display text-4xl leading-none tracking-wide sm:text-5xl">Combien de jours de caravane&nbsp;?</p>
              <Stepper id={`${uid}-days`} label="Nombre de jours" value={days} min={CARAVAN_LIMITS.daysMin} max={CARAVAN_LIMITS.daysMax} onChange={setDays} unit="jour(s)" />
            </div>
          )}
        </section>

        {/* ── Étape 2 : formule ── */}
        {step1 && (prestation !== "flyers" || offers.length > 0) ? (
          <section className={section} aria-labelledby={`${uid}-s2`}>
            <div id={`${uid}-s2`}>
              <StepHeader n={2} title={prestation === "caravane" ? "Votre caravane" : "Choisissez votre formule"} done={step2} />
            </div>

            {prestation === "caravane" ? (
              <div className="mt-5 rounded-2xl border border-neon/50 bg-bg p-5">
                <p className="text-muted">Caravane publicitaire, à partir de {formatFCFA(CARAVAN_DAY_FROM)} la journée</p>
                <p className="mt-2 font-display text-4xl text-neon">à partir de {formatFCFA(details?.total ?? CARAVAN_DAY_FROM)}</p>
                <p className="mt-2 text-sm text-muted">
                  Le prix exact dépend du parcours, du nombre de véhicules et de l&apos;habillage : notre équipe vous le confirme avant tout paiement.
                </p>
              </div>
            ) : (
              <fieldset className="mt-5">
                <legend className="sr-only">Formule</legend>
                <div className="grid gap-4 sm:grid-cols-2" aria-live="polite">
                  {(["HALF_DAY", "FULL_DAY"] as const).map((f) => {
                    const o = prestation === "flyers" ? offers.find((x) => x.formula === f) : hostessOffer(hostesses, f, days);
                    if (!o) return null;
                    const selected = formula === f;
                    const people = "agents" in o ? `${o.agents} agent${o.agents > 1 ? "s" : ""}` : `${o.hostesses} hôtesse${o.hostesses > 1 ? "s" : ""} × ${o.days} jour${o.days > 1 ? "s" : ""}`;
                    const unit = "agents" in o ? `${o.perAgent} flyers et ${formatFCFA(o.pricePerAgent)} par agent` : `${formatFCFA(HOSTESS_RATES[f])} par hôtesse et par jour`;
                    return (
                      <label key={f} className="group block cursor-pointer">
                        <input type="radio" name="formula" value={f} checked={selected} onChange={() => setFormula(f)} className="peer sr-only" />
                        <span
                          className={`devis-card block h-full rounded-2xl border-2 bg-bg p-5 transition-[border-color,box-shadow,transform] duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-neon motion-safe:group-hover:-translate-y-0.5 ${
                            selected ? "border-neon shadow-neon" : "border-white/10 group-hover:border-neon/50"
                          }`}
                        >
                          <span className="flex items-start justify-between gap-3">
                            <span>
                              <span className="block font-display text-3xl tracking-wide">{formulaInfo[f].label}</span>
                              <span className="block text-sm text-muted">{formulaInfo[f].hours}</span>
                            </span>
                            <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-neon bg-neon text-bg" : "border-white/30"}`}>
                              {selected ? "✓" : ""}
                            </span>
                          </span>
                          <span className="mt-4 block text-lg font-semibold text-text">{people}</span>
                          <span className="block text-xs text-muted">{unit}</span>
                          <span className="mt-4 block space-y-1 text-sm">
                            {o.discount > 0 ? (
                              <>
                                <span className="flex justify-between text-muted">
                                  <span>Prix avant réduction</span>
                                  <span className="line-through">{formatFCFA(o.subtotal)}</span>
                                </span>
                                <span className="flex justify-between text-neon-soft">
                                  <span>Réduction {formatRate(o.discountRate)}</span>
                                  <span>− {formatFCFA(o.discount)}</span>
                                </span>
                              </>
                            ) : null}
                          </span>
                          <span key={o.total} className="devis-pop mt-2 block font-display text-4xl tracking-wide text-neon">
                            {formatFCFA(o.total)}
                          </span>
                          <span className="block text-sm text-muted">Acompte à la réservation : {formatFCFA(o.deposit)}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {errorText("formula")}

            {formula === "HALF_DAY" && prestation !== "caravane" ? (
              <fieldset className="devis-enter mt-5">
                <legend className={labelCls}>Matin ou après-midi ?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(slotInfo) as HalfDaySlot[]).map((s) => (
                    <label key={s} className="cursor-pointer">
                      <input type="radio" name="slot" value={s} checked={slot === s} onChange={() => setSlot(s)} className="peer sr-only" />
                      <span className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 text-sm font-semibold text-muted peer-checked:border-neon peer-checked:text-neon peer-focus-visible:ring-2 peer-focus-visible:ring-neon">
                        {slotInfo[s].label} · {slotInfo[s].hours}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            {prestation === "flyers" ? (
              <div className="mt-5 space-y-2 text-sm">
                <p className="rounded-xl border border-white/10 bg-bg px-4 py-3 text-muted">
                  <span className="font-semibold text-text">Besoin de plus de jours pour le même nombre de flyers ?</span> Le prix ne change pas : il dépend seulement du nombre de
                  flyers. Précisez-le dans la description.
                </p>
                {nextTier ? (
                  <p className="text-neon-soft">
                    Encore {(nextTier.minFlyers - flyers).toLocaleString("fr-FR")} flyers et vous passez à {formatRate(nextTier.rate)} de réduction.
                  </p>
                ) : flyerDiscountRate(flyers) > 0 ? (
                  <p className="text-neon-soft">Vous bénéficiez de la réduction maximale ({formatRate(flyerDiscountRate(flyers))}).</p>
                ) : null}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* ── Étape 3 : zones et description ── */}
        {step2 ? (
          <section className={section} aria-labelledby={`${uid}-s3`}>
            <div id={`${uid}-s3`}>
              <StepHeader n={3} title="Où intervenir ?" done={step3} />
            </div>
            <fieldset className="mt-5">
              <legend className="flex w-full flex-wrap items-center justify-between gap-2 text-sm text-muted">
                <span>Touchez les communes et quartiers concernés.</span>
                <button type="button" onClick={toggleAll} className="font-semibold text-neon underline-offset-4 hover:underline">
                  {allSelected ? "Tout décocher" : "Tout Abidjan"}
                </button>
              </legend>
              <div className="mt-3 flex flex-wrap gap-2" {...aria("zones")}>
                {communes.flatMap((c) => {
                  const chip = (key: string, label: string, checked: boolean, onChange: () => void, sub?: string) => (
                    <label key={key} className="cursor-pointer">
                      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
                      <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 px-4 text-sm font-semibold text-text transition-colors peer-checked:border-neon peer-checked:bg-neon/15 peer-checked:text-neon peer-focus-visible:ring-2 peer-focus-visible:ring-neon">
                        {label}
                        {sub ? <span className="text-xs font-normal text-muted">{sub}</span> : null}
                      </span>
                    </label>
                  );
                  const items = [chip(c.slug, c.name, communesSel.has(c.slug), () => toggleCommune(c.slug))];
                  if (c.slug === "cocody") {
                    for (const q of c.quartiers ?? []) items.push(chip(`q-${q}`, q, quartiersSel.has(q), () => toggleQuartier(q), "Cocody"));
                  }
                  return items;
                })}
              </div>
              {errorText("zones")}
            </fieldset>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor={`${uid}-other`} className={labelCls}>
                  Autre ville <span className="font-normal text-muted">(facultatif)</span>
                </label>
                <input id={`${uid}-other`} value={otherLocation} onChange={(e) => setOtherLocation(e.target.value)} placeholder="Ex. Bouaké, Yamoussoukro…" className={field} {...aria("otherLocation")} />
                {errorText("otherLocation")}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor={`${uid}-msg`} className={labelCls}>
                  Description <span className="font-normal text-muted">(facultatif)</span>
                </label>
                <textarea id={`${uid}-msg`} rows={3} maxLength={1500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={MESSAGE_EXAMPLE} className={field} {...aria("message")} />
                {errorText("message")}
              </div>
            </div>
          </section>
        ) : null}

        {/* ── Étape 4 : coordonnées + récapitulatif ── */}
        {step3 && details ? (
          <section className={section} aria-labelledby={`${uid}-s4`}>
            <div id={`${uid}-s4`}>
              <StepHeader n={4} title="Vos coordonnées" done={step4} />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor={`${uid}-name`} className={labelCls}>
                  Nom
                </label>
                <input id={`${uid}-name`} autoComplete="name" value={name} onChange={(e) => { touched.current.name = true; setName(e.target.value); }} className={field} {...aria("name")} />
                {errorText("name")}
              </div>
              <div>
                <label htmlFor={`${uid}-phone`} className={labelCls}>
                  Téléphone
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 mt-0.5 -translate-y-1/2 text-muted">+225</span>
                  <input
                    id={`${uid}-phone`}
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="07 00 00 00 00"
                    value={phone}
                    onChange={(e) => { touched.current.phone = true; setPhone(e.target.value); }}
                    className={`${field} pl-16`}
                    {...aria("phone")}
                  />
                </div>
                {errorText("phone")}
              </div>
              <div>
                <label htmlFor={`${uid}-email`} className={labelCls}>
                  Email
                </label>
                <input id={`${uid}-email`} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { touched.current.email = true; setEmail(e.target.value); }} className={field} {...aria("email")} />
                {errorText("email")}
              </div>
              <div>
                <label htmlFor={`${uid}-date`} className={labelCls}>
                  Date souhaitée
                </label>
                <input id={`${uid}-date`} type="date" min={minDate || undefined} value={desiredDate} onChange={(e) => setDesiredDate(e.target.value)} className={field} {...aria("desiredDate")} />
                {errorText("desiredDate")}
              </div>
            </div>

            <h3 className="mt-8 font-display text-2xl tracking-wide">Récapitulatif</h3>
            <div className="mt-3">
              <Recap details={details} zones={zoneLabels} otherLocation={otherLocation} desiredDate={desiredDate} message={message} />
            </div>
            {errorText("form")}

            <div className="mt-6">
              <Button type="submit" size="lg" disabled={!step4 || sending} aria-busy={sending} className="w-full sm:w-auto">
                {sending
                  ? "Enregistrement…"
                  : details.priceIsIndicative
                    ? "Envoyer ma demande"
                    : `Réserver et payer l'acompte de ${formatFCFA(details.deposit)}`}
              </Button>
              <p className="mt-2 text-sm text-muted">
                {details.priceIsIndicative
                  ? "Aucun paiement à ce stade : notre équipe vous confirme le prix."
                  : "Paiement sécurisé par SasPay : Orange Money, MTN MoMo, Moov Money, Wave ou carte. Votre demande reste enregistrée si le paiement n'aboutit pas."}
              </p>
            </div>
          </section>
        ) : null}
      </form>

      <ContactHelp />
    </div>
  );
}
