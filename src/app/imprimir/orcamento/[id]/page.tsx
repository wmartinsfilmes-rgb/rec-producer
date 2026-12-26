import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { quoteCode } from "@/lib/labels";
import { requirePermission } from "@/lib/session";
import { PrintButton } from "@/components/commercial/print-button";
import { QuoteSheet } from "@/components/commercial/quote-sheet";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const q = await db.quote.findFirst({ where: { id: (await params).id }, select: { number: true } });
  return { title: q ? `Orçamento ${quoteCode(q.number)}` : "Orçamento" };
}

export default async function PrintQuotePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("comercial", "ver");
  const { id } = await params;
  const q = await db.quote.findFirst({ where: { id, deletedAt: null }, include: { client: { select: { name: true, tradeName: true } }, items: { orderBy: { position: "asc" } } } });
  if (!q) notFound();

  return (
    <div className="min-h-dvh bg-zinc-200 px-3 py-6 print:min-h-0 print:bg-white print:p-0">
      <style>{"@page { size: A4; margin: 0; }"}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/comercial/orcamentos/${q.id}`} className="text-sm text-zinc-700 hover:underline">← Voltar ao orçamento</Link>
        <PrintButton />
      </div>
      <QuoteSheet quote={q} />
    </div>
  );
}
