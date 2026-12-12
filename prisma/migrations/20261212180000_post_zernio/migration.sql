-- Publicar e agendar posts no Instagram pelo Zernio.
ALTER TABLE "social_posts" ADD COLUMN "zernioPostId" TEXT;
ALTER TABLE "social_posts" ADD COLUMN "zernioStatus" TEXT;
ALTER TABLE "social_posts" ADD COLUMN "zernioError" TEXT;
