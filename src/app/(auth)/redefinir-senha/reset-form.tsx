"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, Card, Field, Input } from "@/components/ui";

export function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const [error, setError] = useState<string | null>(params.get("error") ? "Link inválido ou expirado." : null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) return setError("As senhas não conferem.");
    if (password.length < 10) return setError("A senha precisa ter pelo menos 10 caracteres.");
    setPending(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    setPending(false);
    if (error) return setError("Link inválido ou expirado. Peça um novo.");
    router.replace("/entrar?senha=redefinida");
  }

  if (!token || params.get("error")) {
    return (
      <Card className="space-y-4 p-6">
        <Alert>Link inválido ou expirado.</Alert>
        <Link href="/esqueci-senha" className="block text-center text-sm text-brand-600 hover:underline">
          Pedir um novo link
        </Link>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <h1 className="mb-1 text-2xl font-medium tracking-tight">Definir senha</h1>
      <p className="mb-6 text-sm text-zinc-500">Mínimo de 10 caracteres.</p>
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <Field label="Nova senha" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required autoFocus />
        </Field>
        <Field label="Confirmar senha" htmlFor="confirm">
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
        </Field>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Salvando…" : "Salvar senha"}
        </Button>
      </form>
    </Card>
  );
}
