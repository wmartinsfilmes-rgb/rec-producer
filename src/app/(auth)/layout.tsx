import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Painel de marca: degradê azul com linhas finas (sem fotos) */}
      <section className="panel-cobalt relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="grid-lines absolute inset-0" />
        <svg aria-hidden className="absolute -right-40 top-1/2 size-[640px] -translate-y-1/2 text-white/15" viewBox="0 0 640 640" fill="none">
          <circle cx="320" cy="320" r="319" stroke="currentColor" />
          <circle cx="320" cy="320" r="220" stroke="currentColor" />
          <path d="M0 320h640M320 0v640" stroke="currentColor" />
          <circle cx="320" cy="100" r="4" fill="currentColor" />
          <circle cx="540" cy="320" r="4" fill="currentColor" />
        </svg>
        <Image src="/brand/logo-horizontal-branco.png" alt="REC Producer" width={900} height={131} priority className="relative h-7 w-auto self-start" />
        <div className="relative max-w-md">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/70">[sistema de gestão]</p>
          <h1 className="mt-4 text-5xl font-medium leading-[1.05] tracking-tight">
            Toda a produtora.
            <br />
            <span className="text-white/50">Num só lugar.</span>
          </h1>
          <p className="mt-6 text-sm leading-relaxed text-white/75">
            Clientes, orçamentos, financeiro e produção da REC Producer, organizados do primeiro contato à entrega.
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2">
          {["Clientes", "Comercial", "Financeiro", "Produção"].map((m) => (
            <span key={m} className="rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-white/80 ring-1 ring-white/15">
              {m}
            </span>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={900} height={131} priority className="h-8 w-auto" />
          </div>
          {process.env.DEMO_SEED === "1" && (
            <p className="mb-6 rounded-xl border border-accent-600/25 bg-accent-50 px-3 py-2 text-sm text-accent-700">
              Versão de demonstração com dados fictícios. Entre com <strong>demo@exemplo.local</strong> e a senha <strong>Demonstracao#2026</strong>.
            </p>
          )}
          {children}
        </div>
      </section>
    </main>
  );
}
