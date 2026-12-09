import Link from "next/link";

export const metadata = { title: "Sem permissão" };

export default function NoPermission() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Você não tem permissão para acessar esta página.</h1>
      <p className="text-sm text-zinc-500">Peça ao administrador para liberar o acesso no seu perfil.</p>
      <Link href="/configuracoes/meu-perfil" className="text-sm text-brand-600 hover:underline">Ir para Meu perfil</Link>
    </main>
  );
}
