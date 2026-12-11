-- Supabase expõe o schema public pela API REST (chave pública "anon").
-- O sistema acessa o banco só pelo servidor (usuário postgres, que ignora RLS),
-- então liga o RLS sem políticas em todas as tabelas: a API pública não lê nem grava nada.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
