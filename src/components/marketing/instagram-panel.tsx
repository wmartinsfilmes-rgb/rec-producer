"use client";

import { useActionState, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Heart, MessageCircle, Play, RefreshCw, Copy as Layers } from "lucide-react";
import { disconnectInstagram, syncNow } from "@/app/(app)/marketing/instagram/actions";
import { aggregate, type DayRow, type Period } from "@/lib/instagram-stats";
import { cn } from "@/lib/utils";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

const nf = new Intl.NumberFormat("pt-BR");
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

export function SyncButtons({ canEdit, accountId, username }: { canEdit: boolean; accountId: string; username: string }) {
  const [s1, sync, p1] = useActionState(syncNow, undefined);
  const [s2, disc, p2] = useActionState(disconnectInstagram, undefined);
  if (!canEdit) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <ActionForm action={sync} pending={p1}><input type="hidden" name="accountId" value={accountId} /><SubmitButton variant="secondary" pendingText="Atualizando…"><RefreshCw className="size-4" />Atualizar agora</SubmitButton></ActionForm>
        <ActionForm action={disc} pending={p2} confirmMessage={`Desconectar o Instagram @${username}? Os números já guardados dele serão apagados (os posts planejados continuam).`}><input type="hidden" name="accountId" value={accountId} /><SubmitButton variant="secondary" pendingText="…">Desconectar</SubmitButton></ActionForm>
      </div>
      <FormMessage state={s1 ?? s2} />
    </div>
  );
}

const SERIES = [
  { key: "curtidas", label: "Curtidas", color: "#f07a45" },
  { key: "comentarios", label: "Comentários", color: "#2f5aa8" },
  { key: "seguidores", label: "Novos seguidores", color: "#16191f" },
] as const;

export function InstagramCharts({ rows }: { rows: DayRow[] }) {
  const [period, setPeriod] = useState<Period>("dia");
  const data = aggregate(rows, period);
  const tabs: [Period, string][] = [["dia", "Por dia"], ["semana", "Por semana"], ["mes", "Por mês"]];
  return (
    <div>
      <div className="mb-4 inline-flex rounded-full border border-zinc-200 bg-white p-0.5 text-sm dark:border-zinc-700 dark:bg-zinc-900" role="tablist">
        {tabs.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={period === k} onClick={() => setPeriod(k)} className={cn("rounded-full px-3.5 py-1.5", period === k ? "bg-ink-900 text-white dark:bg-white dark:text-ink-900" : "text-zinc-600 hover:text-zinc-900")}>{l}</button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {SERIES.map((s) => {
          const total = data.reduce((t, p) => t + p[s.key], 0);
          return (
            <div key={s.key} className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="eyebrow">{s.label}</p>
              <p className="mt-1 text-2xl font-medium tabular-nums">{total > 0 && s.key === "seguidores" ? "+" : ""}{nf.format(total)}</p>
              <p className="text-xs text-zinc-500">{period === "dia" ? "últimos 30 dias" : period === "semana" ? "últimas 12 semanas" : "últimos 12 meses"}</p>
              <div className="mt-3 h-40" role="img" aria-label={`Gráfico de ${s.label.toLowerCase()} ${tabs.find((t) => t[0] === period)![1].toLowerCase()}`}>
                <ResponsiveContainer>
                  <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e4e4e7" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis tickLine={false} axisLine={false} fontSize={10} width={32} allowDecimals={false} tickFormatter={(v: number) => compact.format(v)} />
                    <Tooltip formatter={(v) => nf.format(Number(v))} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                    <Bar dataKey={s.key} name={s.label} fill={s.color} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export type GridItem = { id: string; mediaType: string; url: string | null; permalink: string | null; caption: string | null; likes: number | null; comments: number | null };

export function InstagramGrid({ items }: { items: GridItem[] }) {
  if (!items.length) return <p className="p-6 text-center text-sm text-zinc-500">Nenhuma publicação encontrada no perfil.</p>;
  return (
    <ul className="grid grid-cols-3 gap-0.5 sm:gap-1">
      {items.map((m) => (
        <li key={m.id} className="relative aspect-square bg-zinc-100">
          <a href={m.permalink ?? "#"} target="_blank" rel="noopener noreferrer" className="group block size-full" title={m.caption?.slice(0, 120) ?? ""}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.url ? <img src={m.url} alt={m.caption?.slice(0, 80) ?? "Publicação"} referrerPolicy="no-referrer" className="size-full object-cover" loading="lazy" /> : <span className="grid size-full place-items-center text-xs text-zinc-400">sem prévia</span>}
            {m.mediaType === "VIDEO" && <Play className="absolute right-2 top-2 size-4 fill-white text-white drop-shadow" />}
            {m.mediaType === "CAROUSEL_ALBUM" && <Layers className="absolute right-2 top-2 size-4 text-white drop-shadow" />}
            <span className="absolute inset-0 hidden items-center justify-center gap-4 bg-black/40 text-sm font-semibold text-white group-hover:flex">
              <span className="flex items-center gap-1"><Heart className="size-4 fill-white" />{nf.format(m.likes ?? 0)}</span>
              <span className="flex items-center gap-1"><MessageCircle className="size-4 fill-white" />{nf.format(m.comments ?? 0)}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
