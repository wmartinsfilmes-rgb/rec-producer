-- Instagram pelo Zernio: uma chave de API do Zernio por perfil (guardada criptografada em tokenEnc).
ALTER TABLE "instagram_accounts" ADD COLUMN "fonte" TEXT NOT NULL DEFAULT 'meta';
ALTER TABLE "instagram_accounts" ADD COLUMN "zernioAccountId" TEXT;
