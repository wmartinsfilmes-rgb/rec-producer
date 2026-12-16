"use server";

import { revalidatePath } from "next/cache";
import { guard } from "@/lib/action-guard";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { planejamentoSchema } from "@/lib/planejamento";
import { assertPermission } from "@/lib/session";

/** Salva o planejamento do ano inteiro (cria o ano na primeira vez). Nada é apagado de outros anos. */
export async function salvarPlanejamento(ano: number, dados: unknown): Promise<{ ok?: boolean; message?: string }> {
  return guard(async () => {
    if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) return { message: "Ano inválido." };
    const parsed = planejamentoSchema.safeParse(dados);
    if (!parsed.success) return { message: "Algum campo passou do tamanho permitido. Confira e tente de novo." };
    const antes = await db.planejamento.findUnique({ where: { ano } });
    const me = await assertPermission("planejamento", antes ? "editar" : "criar");
    const salvo = await db.planejamento.upsert({
      where: { ano },
      create: { ano, dados: parsed.data, updatedById: me.id },
      update: { dados: parsed.data, updatedById: me.id },
    });
    await audit({
      userId: me.id,
      action: antes ? "update" : "create",
      entity: "planejamento",
      entityId: salvo.id,
      summary: `Planejamento estratégico ${ano} ${antes ? "atualizado" : "criado"}`,
      before: antes?.dados,
      after: parsed.data,
    });
    revalidatePath("/planejamento");
    return { ok: true };
  }) as Promise<{ ok?: boolean; message?: string }>;
}
