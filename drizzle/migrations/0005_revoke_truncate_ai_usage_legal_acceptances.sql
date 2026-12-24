-- Impede que usuários anônimos ou autenticados esvaziem estas tabelas.
-- Todas as demais permissões permanecem inalteradas.

REVOKE TRUNCATE ON TABLE public.ai_usage_logs
FROM anon, authenticated;

REVOKE TRUNCATE ON TABLE public.legal_acceptances
FROM anon, authenticated;