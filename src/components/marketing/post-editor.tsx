"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Heart, ImagePlus, MessageCircle, Play, Send, Trash2, X } from "lucide-react";
import { deleteMedia, moveMedia, savePost } from "@/app/(app)/marketing/actions";
import type { FormState } from "@/lib/form";
import { MEDIA_LIMIT, MEDIA_TYPES, POST_FORMAT_LABELS, POST_STATUS_LABELS, RECORDING_TEXT_MAX, hashtags, mediaError } from "@/lib/marketing";
import { cn } from "@/lib/utils";
import { Alert, Field, Input, Select, Textarea } from "../ui";
import { ActionForm, FormMessage, SubmitButton } from "../form-bits";

type Opt = { id: string; name: string; handle?: string };
export type PostValues = {
  id?: string; title: string; format: string; status: string; scheduledAt: string; caption: string; recordingText: string; clientId: string;
  link: string; likes: string; comments: string; reach: string; notes: string;
};
export type SavedMedia = { id: string; kind: string; fileName: string; url: string };
type Pending = { key: string; file: File; url: string; kind: "IMAGEM" | "VIDEO" };
type Item = { key: string; kind: string; url: string; name: string; saved?: SavedMedia; pending?: Pending };
type Format = keyof typeof MEDIA_LIMIT;
const TEXT_TABS = [{ key: "legenda", label: "Legenda" }, { key: "gravacao", label: "Texto da gravação" }] as const;

/** Envia um arquivo cru para /api/marketing/midia, com progresso. */
function upload(postId: string, file: File, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/marketing/midia?post=${encodeURIComponent(postId)}&nome=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = "Falha no envio.";
      try { msg = JSON.parse(xhr.responseText).error ?? msg; } catch {}
      reject(new Error(`${file.name}: ${msg}`));
    };
    xhr.onerror = () => reject(new Error(`${file.name}: conexão interrompida.`));
    xhr.send(file);
  });
}

export function PostEditor({ values, clients, back, disabled, media = [], profileName }: {
  values: PostValues; clients: Opt[]; back: string; disabled?: boolean; media?: SavedMedia[]; profileName?: string;
}) {
  const router = useRouter();
  const [format, setFormat] = useState<Format>(values.format as Format);
  const [caption, setCaption] = useState(values.caption);
  const [recordingText, setRecordingText] = useState(values.recordingText);
  const [textTab, setTextTab] = useState<(typeof TEXT_TABS)[number]["key"]>("legenda");
  const [clientId, setClientId] = useState(values.clientId);
  const [pending, setPending] = useState<Pending[]>([]);
  const [pickError, setPickError] = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => pending.forEach((p) => URL.revokeObjectURL(p.url)), [pending]);

  const items: Item[] = [
    ...media.map((m) => ({ key: m.id, kind: m.kind, url: m.url, name: m.fileName, saved: m })),
    ...pending.map((p) => ({ key: p.key, kind: p.kind, url: p.url, name: p.file.name, pending: p })),
  ];
  const limit = MEDIA_LIMIT[format];
  const current = Math.min(slide, Math.max(items.length - 1, 0));
  const tags = hashtags(caption);
  const chosen = clients.find((c) => c.id === clientId);
  const profile = chosen?.handle ?? chosen?.name.replace(/ \(sem perfil do Zernio\)$/, "") ?? profileName ?? "Perfil da produtora";

  function addFiles(list: FileList | File[]) {
    setPickError("");
    const next = [...pending];
    for (const file of Array.from(list)) {
      if (media.length + next.length >= limit) { setPickError(`${POST_FORMAT_LABELS[format]} aceita no máximo ${limit} arquivo${limit > 1 ? "s" : ""}.`); break; }
      const err = mediaError(file.type, file.size);
      if (err) { setPickError(`${file.name}: ${err}`); continue; }
      next.push({ key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`, file, url: URL.createObjectURL(file), kind: MEDIA_TYPES[file.type].kind });
    }
    setPending(next);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function removeItem(it: Item) {
    if (it.pending) { setPending(pending.filter((p) => p.key !== it.key)); return; }
    if (!confirm(`Remover ${it.name} do post?`)) return;
    const fd = new FormData(); fd.set("id", it.key);
    await deleteMedia(undefined, fd);
    router.refresh();
  }
  async function moveItem(it: Item, dir: -1 | 1) {
    const fd = new FormData(); fd.set("id", it.key); fd.set("dir", String(dir));
    await moveMedia(undefined, fd);
    router.refresh();
  }

  const [state, action, isPending] = useActionState(async (prev: FormState, fd: FormData): Promise<FormState> => {
    const r = await savePost(prev, fd);
    if (!r?.ok || !r.link) return r;
    for (const [i, p] of pending.entries()) {
      setProgress(`Enviando ${i + 1} de ${pending.length}: ${p.file.name} (0%)`);
      try {
        await upload(r.link, p.file, (x) => setProgress(`Enviando ${i + 1} de ${pending.length}: ${p.file.name} (${Math.round(x * 100)}%)`));
      } catch (e) {
        setProgress(null);
        setPending(pending.slice(i));
        // O post já foi salvo: na próxima tentativa ele é atualizado, e só os arquivos que faltam são enviados.
        router.replace(`/marketing/instagram/${r.link}?voltar=${encodeURIComponent(back)}`);
        return { message: `Post salvo, mas um arquivo não foi enviado. ${(e as Error).message}` };
      }
    }
    setProgress(null);
    setPending([]);
    router.push(r.message ?? back);
    router.refresh();
    return { ok: true };
  }, undefined);
  const e = state?.errors ?? {};
  const aspect = format === "REELS" || format === "STORY" ? "aspect-[9/16] max-h-[560px]" : "aspect-[4/5]";

  return (
    <ActionForm action={action} pending={isPending} className="grid gap-6 lg:grid-cols-[380px_1fr]">
      {/* Prévia no padrão Instagram */}
      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="eyebrow mb-2">Prévia</p>
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800" data-testid="previa-instagram">
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <span aria-hidden className="grid size-8 place-items-center rounded-full bg-gradient-to-tr from-accent-500 to-brand-600 p-[2px]">
              <span className="grid size-full place-items-center rounded-full bg-white text-[10px] font-semibold">{profile.slice(0, 2).toUpperCase()}</span>
            </span>
            <span className="truncate text-sm font-semibold">{profile}</span>
            <span className="ml-auto rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">{POST_FORMAT_LABELS[format]}</span>
          </div>
          <div className={cn("relative mx-auto w-full bg-zinc-100", aspect)}>
            {items.length ? (
              <>
                {items[current].kind === "VIDEO" ? (
                  <video key={items[current].key} src={items[current].url} className="size-full object-cover" controls playsInline preload="metadata" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={items[current].key} src={items[current].url} alt={items[current].name} className="size-full object-cover" />
                )}
                {items.length > 1 && (
                  <>
                    <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{current + 1}/{items.length}</span>
                    {current > 0 && <button type="button" aria-label="Anterior" onClick={() => setSlide(current - 1)} className="absolute left-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronLeft className="size-4" /></button>}
                    {current < items.length - 1 && <button type="button" aria-label="Próxima" onClick={() => setSlide(current + 1)} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow"><ChevronRight className="size-4" /></button>}
                  </>
                )}
              </>
            ) : (
              <div className="grid size-full place-items-center p-6 text-center text-sm text-zinc-400">
                <div><ImagePlus className="mx-auto mb-2 size-8" />Anexe a foto ou o vídeo para ver a prévia</div>
              </div>
            )}
          </div>
          <div className="space-y-1.5 px-3 py-2.5 text-sm">
            <div className="flex items-center gap-3.5">
              <Heart className="size-5" /><MessageCircle className="size-5" /><Send className="size-5" />
              {items.length > 1 && (
                <span className="mx-auto flex gap-1">{items.map((it, i) => <span key={it.key} className={cn("size-1.5 rounded-full", i === current ? "bg-brand-600" : "bg-zinc-300")} />)}</span>
              )}
              <Bookmark className="ml-auto size-5" />
            </div>
            {values.likes && <p className="font-semibold">{Number(values.likes).toLocaleString("pt-BR")} curtidas</p>}
            <p className="whitespace-pre-line break-words">
              <span className="mr-1 font-semibold">{profile}</span>
              {caption ? caption.split(/(#[\p{L}\p{N}_]+)/u).map((part, i) => (part.startsWith("#") ? <span key={i} className="text-brand-700">{part}</span> : part)) : <span className="text-zinc-400">Sua legenda aparece aqui.</span>}
            </p>
          </div>
        </div>
      </div>

      {/* Campos */}
      <div className="space-y-5">
        <FormMessage state={state} />
        {values.id && <input type="hidden" name="id" value={values.id} />}
        <input type="hidden" name="back" value={back} />
        <fieldset disabled={disabled || isPending} className="space-y-5">
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="font-medium">Foto ou vídeo</h3>
              <span className="text-xs text-zinc-500">{items.length} de {limit} · {format === "CARROSSEL" ? "até 10 fotos/vídeos" : "1 arquivo"}</span>
            </div>
            {items.length > 0 && (
              <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Arquivos do post">
                {items.map((it, i) => (
                  <li key={it.key} className={cn("group relative overflow-hidden rounded-lg border bg-zinc-100", i === current ? "border-brand-500 ring-2 ring-brand-500/30" : "border-zinc-200")}>
                    <button type="button" onClick={() => setSlide(i)} className="block aspect-square w-full" aria-label={`Ver ${it.name}`}>
                      {it.kind === "VIDEO" ? (
                        <span className="grid size-full place-items-center bg-zinc-800 text-white"><Play className="size-6" /></span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.url} alt="" className="size-full object-cover" />
                      )}
                    </button>
                    {it.pending && <span className="absolute left-1 top-1 rounded bg-accent-500 px-1 text-[10px] font-medium text-white">novo</span>}
                    {!disabled && (
                      <div className="absolute inset-x-1 bottom-1 flex justify-between opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        {it.saved && items.length > 1 ? (
                          <span className="flex gap-1">
                            {i > 0 && <button type="button" onClick={() => moveItem(it, -1)} aria-label="Mover para a esquerda" className="grid size-6 place-items-center rounded bg-white/90"><ChevronLeft className="size-3.5" /></button>}
                            {i < media.length - 1 && <button type="button" onClick={() => moveItem(it, 1)} aria-label="Mover para a direita" className="grid size-6 place-items-center rounded bg-white/90"><ChevronRight className="size-3.5" /></button>}
                          </span>
                        ) : <span />}
                        <button type="button" onClick={() => removeItem(it)} aria-label={`Remover ${it.name}`} className="grid size-6 place-items-center rounded bg-white/90 text-red-600">
                          {it.pending ? <X className="size-3.5" /> : <Trash2 className="size-3.5" />}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!disabled && items.length < limit && (
              <label
                onDragOver={(ev) => ev.preventDefault()}
                onDrop={(ev) => { ev.preventDefault(); addFiles(ev.dataTransfer.files); }}
                className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500 transition-colors hover:border-brand-500 hover:text-brand-700 dark:border-zinc-700"
              >
                <ImagePlus className="size-6" />
                <span className="font-medium">Anexar foto ou vídeo</span>
                <span className="text-xs">Clique ou arraste aqui. JPG, PNG, WEBP, HEIC (até 30 MB) ou MP4, MOV (até 1 GB).</span>
                <input ref={fileInput} type="file" className="sr-only" aria-label="Anexar foto ou vídeo" accept={Object.keys(MEDIA_TYPES).join(",")} multiple={limit > 1} onChange={(ev) => ev.target.files && addFiles(ev.target.files)} />
              </label>
            )}
            {pickError && <p className="mt-2 text-xs text-red-600">{pickError}</p>}
            {pending.length > 0 && !progress && <p className="mt-2 text-xs text-zinc-500">{pending.length} arquivo(s) novo(s) serão enviados ao salvar.</p>}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Título do post" htmlFor="title" error={e.title} hint="Uso interno, não vai para o Instagram"><Input id="title" name="title" defaultValue={values.title} required maxLength={160} placeholder="Ex.: Bastidores da gravação" /></Field></div>
            <Field label="Formato" htmlFor="format" error={e.format}>
              <Select id="format" name="format" value={format} onChange={(ev) => { setFormat(ev.target.value as Format); setPickError(""); }}>
                {Object.entries(POST_FORMAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Etapa" htmlFor="status" error={e.status}>
              <Select id="status" name="status" defaultValue={values.status}>{Object.entries(POST_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </Field>
            <Field label="Data e hora da postagem" htmlFor="scheduledAt" error={e.scheduledAt} hint="Horário de Brasília. Obrigatório para agendado ou publicado.">
              <Input id="scheduledAt" name="scheduledAt" type="datetime-local" defaultValue={values.scheduledAt} />
            </Field>
            <Field label="Perfil / cliente" htmlFor="clientId" error={e.clientId} hint={<>Perfis cadastrados em <Link href="/marketing/instagram/perfis" className="text-brand-700 hover:underline">Perfis do Instagram</Link></>}>
              <Select id="clientId" name="clientId" value={clientId} onChange={(ev) => setClientId(ev.target.value)}>
                {clients.length === 0 && <option value="">Nenhum perfil do Zernio cadastrado</option>}
                {clients.map((c) => <option key={c.id || "produtora"} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          </section>

          <section>
            <div role="tablist" aria-label="Textos do post" className="mb-3 flex gap-5 border-b border-zinc-200 text-sm dark:border-zinc-800">
              {TEXT_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  id={`aba-${t.key}`}
                  aria-selected={textTab === t.key}
                  aria-controls={`painel-${t.key}`}
                  onClick={() => setTextTab(t.key)}
                  className={cn("-mb-px border-b-2 pb-2 font-medium", textTab === t.key ? "border-brand-600 text-brand-700 dark:text-brand-100" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100")}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {/* As duas abas ficam no formulário: a que está escondida também é salva. */}
            <div role="tabpanel" id="painel-legenda" hidden={textTab !== "legenda"}>
              <Textarea id="caption" name="caption" aria-label="Legenda" value={caption} onChange={(ev) => setCaption(ev.target.value)} rows={7} maxLength={2200} placeholder={"Escreva a legenda como vai no Instagram.\n\n#hashtags no final"} />
              <p className="mt-1 flex justify-between text-xs text-zinc-500">
                <span className={tags.length > 30 ? "text-red-600" : undefined}>{tags.length} de 30 hashtags</span>
                <span>{caption.length.toLocaleString("pt-BR")} de 2.200 caracteres</span>
              </p>
            </div>
            <div role="tabpanel" id="painel-gravacao" hidden={textTab !== "gravacao"}>
              <Textarea id="recordingText" name="recordingText" aria-label="Texto da gravação" value={recordingText} onChange={(ev) => setRecordingText(ev.target.value)} rows={14} maxLength={RECORDING_TEXT_MAX} placeholder="Escreva ou cole aqui o que vai ser falado no vídeo." />
              <p className="mt-1 flex justify-between gap-3 text-xs text-zinc-500">
                <span>Uso interno, não vai para o Instagram</span>
                <span>{recordingText.length.toLocaleString("pt-BR")} de {RECORDING_TEXT_MAX.toLocaleString("pt-BR")} caracteres</span>
              </p>
            </div>
            {(e.caption ?? e.recordingText) && <p className="mt-1 text-xs text-red-600">{e.caption ?? e.recordingText}</p>}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <Field label="Observações internas" htmlFor="notes" error={e.notes} hint="Referências, música, quem grava…"><Textarea id="notes" name="notes" defaultValue={values.notes} rows={3} maxLength={2000} /></Field>
            <div className="space-y-4">
              <Field label="Link do post publicado" htmlFor="link" error={e.link}><Input id="link" name="link" type="url" defaultValue={values.link} placeholder="https://www.instagram.com/p/…" /></Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Curtidas" htmlFor="likes" error={e.likes}><Input id="likes" name="likes" type="number" min={0} defaultValue={values.likes} /></Field>
                <Field label="Comentários" htmlFor="comments" error={e.comments}><Input id="comments" name="comments" type="number" min={0} defaultValue={values.comments} /></Field>
                <Field label="Alcance" htmlFor="reach" error={e.reach}><Input id="reach" name="reach" type="number" min={0} defaultValue={values.reach} /></Field>
              </div>
            </div>
          </section>
        </fieldset>
        {progress && <Alert tone="info">{progress}</Alert>}
        {!disabled && (
          <div className="flex gap-2">
            <SubmitButton pendingText={progress ? "Enviando arquivos…" : "Salvando…"}>Salvar post</SubmitButton>
            <Link href={back} className="inline-flex h-9 items-center px-3 text-sm text-zinc-600 hover:underline">Voltar</Link>
          </div>
        )}
      </div>
    </ActionForm>
  );
}
