"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

export function MonthChart({ data }: { data: { label: string; receitas: number; despesas: number }[] }) {
  return (
    <div className="valor-grafico h-64 w-full" role="img" aria-label="Gráfico de faturamento e custos por mês">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="#e4e4e7" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickLine={false} axisLine={false} fontSize={12} width={48} tickFormatter={(v: number) => compact.format(v)} />
          <Tooltip formatter={(v) => brl.format(Number(v))} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="receitas" name="Faturamento" fill="#1D252D" radius={[3, 3, 0, 0]} />
          <Bar dataKey="despesas" name="Custos" fill="#971B2F" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
