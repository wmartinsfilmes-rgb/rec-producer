import { Lexend } from "next/font/google";

export const lexend = Lexend({ subsets: ["latin"] });

// Medidas em mm/pt tiradas do modelo da REC. O editor e o PDF usam as mesmas classes, então quebram linha igual.
export const S = {
  att: "flex gap-[2.6mm] text-[13.7pt] leading-[8mm] tracking-[0.02em]",
  title: "pt-[5.4mm] text-[11.7pt] font-light uppercase leading-[6mm] break-words",
  itemFirst: "pt-[18.7mm]",
  item: "relative pb-[3.87mm] text-[11.7pt] font-light uppercase leading-[6mm] break-words",
  dot: "absolute -left-[6.5mm] top-[1.5mm] size-[3mm]",
  investTitle: "pt-[10.5mm] text-[13.7pt] font-bold leading-[5.6mm]",
  invest: "text-[11.6pt] font-bold leading-[5.4mm]",
  notesTitle: "pt-[13.1mm] text-[11.6pt] font-bold leading-[5.2mm]",
  notes: "min-h-[4.6mm] text-[10.6pt] font-light leading-[4.6mm] break-words",
  termsFirst: "pt-[4.3mm]",
  terms: "min-h-[5mm] text-[11.4pt] font-light leading-[5mm] break-words",
  date: "pt-[10mm] text-[9.9pt] leading-[5mm]",
};
