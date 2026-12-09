-- DropIndex
DROP INDEX "departments_name_key";

-- DropIndex
DROP INDEX "employees_cpf_key";

-- Únicos só entre registros não excluídos (exclusão lógica)
CREATE UNIQUE INDEX "employees_cpf_active_key" ON "employees"("cpf") WHERE "deletedAt" IS NULL AND "cpf" IS NOT NULL;
CREATE UNIQUE INDEX "departments_name_active_key" ON "departments"(lower("name")) WHERE "deletedAt" IS NULL;
