"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, Card, Field, Input } from "@/components/ui";

export function ForgotForm({ mail }: { mail: boolean }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setPending(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/redefinir-senha" });
    setPending(false);
    if (error?.status === 429) return setError("Muitas tentativas. Aguarde um minuto.");
    // Mesma resposta exista ou não o e-mail, para não revelar quem tem conta.
    setSent(true);
  }

  return (
    <Card className="p-6">
      <h1 className="mb-1 text-2xl font-medium tracking-tight">Recuperar senha</h1>
      {mail && <p className="mb-6 text-sm text-zinc-500">Enviaremos um link válido por 1 hora.</p>}
      {!mail ? (
        <Alert tone="info">Peça a um administrador do sistema um link de acesso. Ele gera o link em Configurações › Usuários e envia para você.</Alert>
      ) : sent ? (
        <Alert tone="success">Se o e-mail estiver cadastrado, o link chegará em instantes.</Alert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label="E-mail" htmlFor="email">
            <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
          </Field>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Enviando…" : "Enviar link"}
          </Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm">
        <Link href="/entrar" className="text-brand-600 hover:underline">
          Voltar para o login
        </Link>
      </p>
    </Card>
  );
}
