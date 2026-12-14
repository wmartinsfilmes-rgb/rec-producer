"use client";

import { createContext, startTransition, useContext } from "react";
import { useFormStatus } from "react-dom";
import { Alert, Button } from "./ui";
import type { FormState } from "@/lib/form";

const PendingContext = createContext<boolean | null>(null);

/**
 * Formulário ligado a uma Server Action que NÃO limpa os campos depois de enviar
 * (o React limpa formulários com `action`, o que apagaria o que a pessoa digitou quando há erro).
 */
export function ActionForm({
  action,
  pending,
  children,
  className,
  confirmMessage,
}: {
  action: (formData: FormData) => void;
  pending: boolean;
  children: React.ReactNode;
  className?: string;
  confirmMessage?: string;
}) {
  return (
    <PendingContext.Provider value={pending}>
      <form
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          if (confirmMessage && !confirm(confirmMessage)) return;
          const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => action(data));
        }}
      >
        {children}
      </form>
    </PendingContext.Provider>
  );
}

export function SubmitButton({ children, pendingText = "Salvando…", variant }: { children: React.ReactNode; pendingText?: string; variant?: "primary" | "secondary" | "danger" | "success" }) {
  const ctx = useContext(PendingContext);
  const { pending: formPending } = useFormStatus();
  const pending = ctx ?? formPending;
  return (
    <Button type="submit" disabled={pending} variant={variant}>
      {pending ? pendingText : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.message) return null;
  return <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>;
}
