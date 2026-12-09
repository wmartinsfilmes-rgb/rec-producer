import "server-only";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

type AuditInput = {
  userId: string | null;
  action: "create" | "update" | "delete" | "invite" | "login" | "password";
  entity: string;
  entityId?: string;
  summary: string;
  before?: unknown;
  after?: unknown;
};

const toJson = (v: unknown) =>
  v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue);

export async function audit(input: AuditInput, tx: Prisma.TransactionClient = db) {
  await tx.activityLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      summary: input.summary,
      before: toJson(input.before),
      after: toJson(input.after),
    },
  });
}
