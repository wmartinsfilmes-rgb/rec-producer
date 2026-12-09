import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Image src="/brand/logo-horizontal.png" alt="REC Producer" width={900} height={131} priority className="mx-auto h-9 w-auto" />
        </div>
        {process.env.DEMO_SEED === "1" && (
          <p className="mb-4 rounded-lg border border-brand-600/30 bg-brand-50 px-3 py-2 text-center text-sm text-brand-700">
            Versão de demonstração com dados fictícios. Entre com <strong>demo@exemplo.local</strong> e a senha <strong>Demonstracao#2026</strong>.
          </p>
        )}
        {children}
      </div>
    </main>
  );
}
