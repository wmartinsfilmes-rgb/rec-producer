-- Marca os posts sugeridos pelo cliente no link do calendário (só adiciona coluna, nada é apagado)
ALTER TABLE "social_posts" ADD COLUMN "sugeridoPeloCliente" BOOLEAN NOT NULL DEFAULT false;
