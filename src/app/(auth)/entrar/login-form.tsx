"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, Card, Field, Input } from "@/components/ui";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setPending(false);
    if (error) {
      setError(
        error.status === 429
          ? "Muitas tentativas. Aguarde um minuto e tente de novo."
          : "E-mail ou senha incorretos, ou usuário desativado.",
      );
      return;
    }
    const back = params.get("voltar");
    router.replace(back && back.startsWith("/") && !back.startsWith("//") ? back : "/");
    router.refresh();
  }

  return (
    <Card className="p-6">
      <h1 className="mb-1 text-2xl font-medium tracking-tight">Entrar</h1>
      <p className="mb-6 text-sm text-zinc-500">Use o e-mail e a senha do seu convite.</p>
      <form onSubmit={onSubmit} className="space-y-4">
        {params.get("senha") === "redefinida" && <Alert tone="success">Senha definida. Entre com a nova senha.</Alert>}
        {error && <Alert>{error}</Alert>}
        <Field label="E-mail" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" required autoFocus />
        </Field>
        <Field label="Senha" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
        <p className="text-center text-sm">
          <Link href="/esqueci-senha" className="text-brand-600 hover:underline">
            Esqueci minha senha
          </Link>
        </p>
      </form>
    </Card>
  );
}
