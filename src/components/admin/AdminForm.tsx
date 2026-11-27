"use client";
// Formulaire d'administration : appelle une action serveur, affiche succès / erreurs (en français, annoncés aux lecteurs d'écran).
// La validation définitive est faite côté serveur (Zod) ; l'action revérifie aussi le rôle ADMIN.
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import Button from "@/components/ui/Button";
import { FormErrorsContext } from "@/components/ui/FormFields";
import type { AdminFormState } from "@/lib/admin/form";

type Props = {
  action: (prev: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  children: ReactNode;
  submitLabel: string;
  /** Texte demandé avant l'envoi (actions sensibles : annulation, suppression). */
  confirmText?: string;
  variant?: "primary" | "outline";
  className?: string;
  /** Bouton plus discret, sur une ligne (actions rapides). */
  compact?: boolean;
  /** Vider les champs après un succès (ajouts, ajustement de stock). */
  resetOnSuccess?: boolean;
};

export default function AdminForm({ action, children, submitLabel, confirmText, variant = "primary", className = "space-y-4", compact, resetOnSuccess }: Props) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state.ok) return;
    if (resetOnSuccess) formRef.current?.reset();
    if (state.redirectTo) router.push(state.redirectTo);
    else router.refresh();
  }, [state, router, resetOnSuccess]);

  return (
    <FormErrorsContext.Provider value={state.fields}>
      <form
        ref={formRef}
        action={formAction}
        noValidate
        className={className}
        onSubmit={(e) => {
          // Envoi manuel : React 19 viderait sinon les champs après l'action, même en cas d'erreur de saisie.
          e.preventDefault();
          if (pending || (confirmText && !window.confirm(confirmText))) return;
          const data = new FormData(e.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        {state.error && (
          <p role="alert" className="rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-300">
            {state.error}
          </p>
        )}
        {state.ok && state.message && (
          <p role="status" className="rounded-xl border border-neon/40 bg-neon/10 px-4 py-3 text-sm">
            {state.message}
          </p>
        )}
        {children}
        <Button type="submit" variant={variant} size={compact ? "sm" : "md"} disabled={pending} className={compact ? "" : "w-full sm:w-auto"}>
          {pending ? "Enregistrement…" : submitLabel}
        </Button>
      </form>
    </FormErrorsContext.Provider>
  );
}
