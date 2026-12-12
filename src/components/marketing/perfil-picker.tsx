"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui";

type Opt = { id: string; name: string; username?: string };

/** Troca o perfil (produtora ou cliente) mostrado na tela, mantendo os outros filtros da URL. */
export function PerfilPicker({ options, value, path, keep = {}, allLabel }: { options: Opt[]; value: string; path: string; keep?: Record<string, string>; allLabel?: string }) {
  const router = useRouter();
  return (
    <Select
      aria-label="Perfil"
      data-testid="perfil-picker"
      value={value}
      className="min-w-64"
      onChange={(e) => {
        const q = new URLSearchParams(keep);
        if (e.target.value && e.target.value !== "todos") q.set("perfil", e.target.value);
        router.push(q.size ? `${path}?${q}` : path);
      }}
    >
      {allLabel && <option value="todos">{allLabel}</option>}
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}{o.username ? ` · @${o.username}` : ""}</option>)}
    </Select>
  );
}
