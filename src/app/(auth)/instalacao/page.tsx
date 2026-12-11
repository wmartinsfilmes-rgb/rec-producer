import { notFound } from "next/navigation";
import { setupAvailable } from "@/lib/bootstrap";
import { Card } from "@/components/ui";
import { SetupForm } from "./setup-form";

export const metadata = { title: "Instalação" };
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (!(await setupAvailable())) notFound();
  return (
    <Card className="p-6">
      <h1 className="mb-1 text-2xl font-medium tracking-tight">Instalação</h1>
      <p className="mb-6 text-sm text-zinc-500">Crie o primeiro administrador. Esta página some depois disso.</p>
      <SetupForm />
    </Card>
  );
}
