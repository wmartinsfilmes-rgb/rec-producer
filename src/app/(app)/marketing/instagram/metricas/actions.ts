"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/session";
import { esquecerMetricas } from "@/lib/zernio-metricas";

/** Botão Atualizar: lê de novo no Zernio, sem esperar os 15 minutos guardados. */
export async function atualizarMetricas(formData: FormData) {
  await assertPermission("marketing", "ver");
  esquecerMetricas(String(formData.get("accountId") ?? ""));
  revalidatePath("/marketing/instagram/metricas");
}
