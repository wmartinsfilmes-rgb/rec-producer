"use client";

import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const nf = new Intl.NumberFormat("pt-BR");
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const curto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const longo = (d: string) => new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

type Ponto = { date: string; value: number };

export function GraficoAlcance({ serie }: { serie: Ponto[] }) {
  return (
    <div className="h-56" role="img" aria-label="Gráfico de contas alcançadas por dia">
      <ResponsiveContainer>
        <AreaChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="alcance-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2f5aa8" stopOpacity={0.22} />
              <stop offset="100%" stopColor="#2f5aa8" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#e4e4e7" strokeDasharray="3 3" />
          <XAxis dataKey="date" tickFormatter={curto} tickLine={false} axisLine={false} fontSize={11} minTickGap={24} />
          <YAxis tickLine={false} axisLine={false} fontSize={11} width={40} allowDecimals={false} tickFormatter={(v: number) => compact.format(v)} />
          <Tooltip labelFormatter={(l) => longo(String(l))} formatter={(v) => [nf.format(Number(v)), "Contas alcançadas"]} />
          <Area type="monotone" dataKey="value" stroke="#2f5aa8" strokeWidth={2} fill="url(#alcance-fill)" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraficoSeguidores({ serie }: { serie: Ponto[] }) {
  const vals = serie.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const folga = Math.max(2, Math.round((max - min) * 0.15));
  return (
    <div className="h-48" role="img" aria-label="Gráfico de seguidores no fim de cada dia">
      <ResponsiveContainer>
        <LineChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e4e4e7" strokeDasharray="3 3" />
          <XAxis dataKey="date" tickFormatter={curto} tickLine={false} axisLine={false} fontSize={11} minTickGap={24} />
          <YAxis domain={[min - folga, max + folga]} tickLine={false} axisLine={false} fontSize={11} width={48} allowDecimals={false} tickFormatter={(v: number) => nf.format(v)} />
          <Tooltip labelFormatter={(l) => longo(String(l))} formatter={(v) => [nf.format(Number(v)), "Seguidores"]} />
          <Line type="monotone" dataKey="value" stroke="#16191f" strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
