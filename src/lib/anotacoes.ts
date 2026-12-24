import { z } from "zod";

export const TITULO_MAX = 150;
export const CURSO_MAX = 100;
export const TEXTO_MAX = 20_000;

export const anotacaoSchema = z.object({
  titulo: z.string().trim().min(1, "Escreva um título.").max(TITULO_MAX, `O título passa de ${TITULO_MAX} caracteres.`),
  curso: z.string().trim().max(CURSO_MAX, `O nome do curso passa de ${CURSO_MAX} caracteres.`).transform((v) => v || null),
  texto: z
    .string()
    .transform((v) => v.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().min(1, "Escreva a anotação.").max(TEXTO_MAX, "A anotação passa de 20 mil caracteres. Divida em duas.")),
});

export type Anotacao = { id: string; titulo: string; curso: string | null; texto: string; aplicada: boolean; quando: string };
export type Situacao = "todas" | "aplicar" | "aplicadas";

const normal = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Filtra por situação, curso e busca (sem diferenciar acentos nem maiúsculas). */
export function filtrarAnotacoes(lista: Anotacao[], f: { busca: string; curso: string; situacao: Situacao }) {
  const q = normal(f.busca.trim());
  return lista.filter(
    (a) =>
      (f.situacao === "todas" || a.aplicada === (f.situacao === "aplicadas")) &&
      (!f.curso || a.curso === f.curso) &&
      (!q || normal(`${a.titulo}\n${a.curso ?? ""}\n${a.texto}`).includes(q)),
  );
}
