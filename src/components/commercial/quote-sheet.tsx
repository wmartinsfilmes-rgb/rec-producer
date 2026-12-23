import { formatBRL, valorPorExtenso } from "@/lib/money";
import { validityDays } from "@/lib/quote-text";
import { formatDate } from "@/lib/validators";
import { A4Document, type A4Block } from "./a4-document";
import { S } from "./a4-style";

export function Dot() {
  return <svg viewBox="0 0 10 10" className={S.dot} aria-hidden><circle cx="5" cy="5" r="5" fill="#a7052f" /></svg>;
}

type SheetQuote = {
  title: string; total: number; notes: string | null; paymentTerms: string | null; issueDate: Date; validUntil: Date | null;
  client: { name: string; tradeName: string | null }; items: { id: string; description: string }[];
};

/** Folha A4 do orçamento, pronta para ver e imprimir. */
export function QuoteSheet({ quote: q }: { quote: SheetQuote }) {
  const days = validityDays(q.issueDate, q.validUntil);
  // Textos longos viram um bloco por linha, para poderem continuar na folha seguinte.
  const lines = (text: string) => text.split(/\r?\n/);
  const blocks: A4Block[] = [
    { key: "att", node: <div className={S.att}><span>Att</span><span>-</span><h1 className="min-w-0 uppercase break-words">{q.client.tradeName ?? q.client.name}</h1></div> },
    { key: "titulo", node: <p className={S.title}>{q.title}</p> },
    ...q.items.map((i, n) => ({ key: i.id, node: <div className={n === 0 ? S.itemFirst : undefined}><div className={S.item}><Dot />{i.description}</div></div> })),
    {
      key: "investimento",
      node: (
        <>
          <p className={S.investTitle}>Investimento:</p>
          <p className={`${S.invest} valor`}>{formatBRL(q.total)} ({valorPorExtenso(q.total)}).</p>
        </>
      ),
    },
    ...(q.notes ? lines(q.notes).map((line, n) => ({ key: `obs-${n}`, node: <>{n === 0 && <p className={S.notesTitle}>Observações:</p>}<p className={S.notes}>{line}</p></> })) : []),
    ...(q.paymentTerms ? lines(q.paymentTerms).map((line, n) => ({ key: `pag-${n}`, node: <div className={n === 0 ? S.termsFirst : undefined}><p className={S.terms}>{line}</p></div> })) : []),
    { key: "data", node: <p className={S.date}>{formatDate(q.issueDate)}{days != null && ` - Orçamento válido para ${days} ${days === 1 ? "dia" : "dias"}.`}</p> },
  ];
  // A chave muda quando o orçamento muda, para medir e dividir as folhas de novo.
  return <A4Document key={JSON.stringify([q.title, q.items, q.notes, q.paymentTerms, q.client])} blocks={blocks} />;
}
