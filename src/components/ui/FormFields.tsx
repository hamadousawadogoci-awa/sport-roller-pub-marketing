"use client";
// Champs de formulaire réutilisables (libellé relié, erreur annoncée, 44 px de haut minimum pour le tactile).
// Les erreurs par champ viennent du contexte fourni par <AdminForm> (ou de la prop `error`).
import { createContext, useContext, useId, type ReactNode } from "react";

export const FormErrorsContext = createContext<Record<string, string> | undefined>(undefined);

const control =
  "mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-bg px-4 py-2 text-text placeholder:text-muted focus:border-neon";

type Base = { name: string; label: string; hint?: string; error?: string; className?: string };

function useFieldError(name: string, error?: string) {
  const ctx = useContext(FormErrorsContext);
  return error ?? ctx?.[name];
}

function Wrap({ id, label, hint, err, children, className = "" }: { id: string; label: string; hint?: string; err?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      {err && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-red-400">
          {err}
        </p>
      )}
    </div>
  );
}

const aria = (id: string, hint?: string, err?: string) => ({
  "aria-invalid": err ? true : undefined,
  "aria-describedby": [hint ? `${id}-hint` : "", err ? `${id}-err` : ""].filter(Boolean).join(" ") || undefined,
});

type InputProps = Base & {
  type?: "text" | "number" | "date" | "time" | "tel" | "email";
  defaultValue?: string | number | null;
  required?: boolean;
  inputMode?: "numeric" | "text" | "tel";
  placeholder?: string;
  maxLength?: number;
  min?: number;
};

export function TextField({ name, label, hint, error, className, type = "text", defaultValue, required, inputMode, placeholder, maxLength, min }: InputProps) {
  const err = useFieldError(name, error);
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} err={err} className={className}>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        inputMode={inputMode}
        placeholder={placeholder}
        maxLength={maxLength}
        min={min}
        className={control}
        {...aria(id, hint, err)}
      />
    </Wrap>
  );
}

/** Montant en FCFA entier. */
export function MoneyField(props: Omit<InputProps, "type" | "inputMode">) {
  return <TextField {...props} inputMode="numeric" hint={props.hint ?? "En FCFA, nombre entier (ex. 25000)."} />;
}

export function TextAreaField({ name, label, hint, error, className, defaultValue, required, rows = 4, maxLength }: Base & { defaultValue?: string | null; required?: boolean; rows?: number; maxLength?: number }) {
  const err = useFieldError(name, error);
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} err={err} className={className}>
      <textarea id={id} name={name} rows={rows} defaultValue={defaultValue ?? ""} required={required} maxLength={maxLength} className={control} {...aria(id, hint, err)} />
    </Wrap>
  );
}

export function SelectField({ name, label, hint, error, className, defaultValue, options, emptyLabel, required }: Base & { defaultValue?: string | null; options: { value: string; label: string }[]; emptyLabel?: string; required?: boolean }) {
  const err = useFieldError(name, error);
  const id = useId();
  return (
    <Wrap id={id} label={label} hint={hint} err={err} className={className}>
      <select id={id} name={name} defaultValue={defaultValue ?? ""} required={required} className={control} {...aria(id, hint, err)}>
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

export function CheckField({ name, label, defaultChecked, className = "" }: { name: string; label: string; defaultChecked?: boolean; className?: string }) {
  return (
    <label className={`flex min-h-11 items-center gap-3 text-sm font-semibold ${className}`}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-5 accent-neon" />
      {label}
    </label>
  );
}
