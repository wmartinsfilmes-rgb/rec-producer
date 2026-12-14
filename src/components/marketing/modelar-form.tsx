"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input, Textarea } from "../ui";

/** Chave do sessionStorage onde a narração colada vai até o Novo roteiro (texto longo não cabe bem no endereço). */
export const NARRACAO_KEY = "metodo-rec:narracao";

/** Aba "Modelar": link do vídeo (a IA transcreve) ou a narração já transcrita colada aqui. */
export function ModelarForm() {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [de, setDe] = useState("");
  const [narracao, setNarracao] = useState("");
  const [erro, setErro] = useState<string>();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const texto = narracao.trim();
    if (!texto && !link.trim()) return setErro("Cole o link do vídeo ou a narração.");
    const qs = new URLSearchParams();
    if (link.trim()) qs.set("link", link.trim());
    if (de.trim()) qs.set("de", de.trim());
    if (texto) {
      sessionStorage.setItem(NARRACAO_KEY, texto);
      qs.set("narracao", "1");
    }
    router.push(`/marketing/metodo-rec/roteiros/novo?${qs}`);
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      {erro && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>}
      <Field label="Link do vídeo do Instagram" htmlFor="mod-link">
        <Input id="mod-link" name="link" type="url" maxLength={500} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.instagram.com/reel/..." autoComplete="off" />
      </Field>
      <Field label="Perfil do vídeo (só se o link não mostrar o @)" htmlFor="mod-de">
        <Input id="mod-de" name="de" maxLength={60} value={de} onChange={(e) => setDe(e.target.value)} placeholder="@perfil" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </Field>
      <Field label="Narração do vídeo (se já tiver transcrito)" htmlFor="mod-narracao">
        <Textarea id="mod-narracao" name="narracao" rows={6} maxLength={8000} value={narracao} onChange={(e) => setNarracao(e.target.value)} placeholder="Cole aqui o texto falado no vídeo. Com a narração colada, o link é opcional e o sistema não precisa transcrever." />
      </Field>
      <p className="-mt-2 text-xs text-zinc-500">Só com o link: o Instagram libera vídeos recentes de perfis públicos comerciais ou de criador. Se não der para transcrever, o roteiro abre com o link e você envia o vídeo ou cola a fala.</p>
      <Button type="submit">Modelar</Button>
    </form>
  );
}
