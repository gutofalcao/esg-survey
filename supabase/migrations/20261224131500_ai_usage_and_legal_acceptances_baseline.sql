-- Registro (baseline) de objetos que JÁ EXISTEM no banco: controle de uso de IA e aceite legal.
-- Reconstruído em 24/12/2026 a partir do catálogo do banco em produção. Os corpos das funções são
-- a saída literal de pg_get_functiondef; tabelas, índices, gatilhos, políticas e permissões
-- reproduzem o estado atual. O arquivo é idempotente e NÃO foi executado ao ser criado.

-- 1. Tabelas -----------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL,
  function_name text NOT NULL,
  model text,
  status text NOT NULL DEFAULT 'pending'::text,
  input_chars integer,
  tokens_in integer,
  tokens_out integer,
  estimated_cost_usd numeric(10,6),
  error_code text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  completed_at timestamp with time zone,
  CONSTRAINT ai_usage_logs_pkey PRIMARY KEY (id),
  CONSTRAINT ai_usage_logs_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT ai_usage_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT ai_usage_logs_function_name_check CHECK (((char_length(btrim(function_name)) >= 2) AND (char_length(btrim(function_name)) <= 80))),
  CONSTRAINT ai_usage_logs_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'succeeded'::text, 'failed'::text]))),
  CONSTRAINT ai_usage_logs_input_chars_check CHECK (((input_chars IS NULL) OR (input_chars >= 0))),
  CONSTRAINT ai_usage_logs_tokens_in_check CHECK (((tokens_in IS NULL) OR (tokens_in >= 0))),
  CONSTRAINT ai_usage_logs_tokens_out_check CHECK (((tokens_out IS NULL) OR (tokens_out >= 0))),
  CONSTRAINT ai_usage_logs_estimated_cost_usd_check CHECK (((estimated_cost_usd IS NULL) OR (estimated_cost_usd >= (0)::numeric))),
  CONSTRAINT ai_usage_logs_error_code_check CHECK (((error_code IS NULL) OR (char_length(error_code) <= 80)))
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_org_fn_created ON public.ai_usage_logs USING btree (organization_id, function_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_created ON public.ai_usage_logs USING btree (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.legal_acceptances (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  document_type text NOT NULL,
  legal_version text NOT NULL,
  source text NOT NULL DEFAULT 'web'::text,
  user_agent text,
  accepted_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT legal_acceptances_pkey PRIMARY KEY (id),
  CONSTRAINT legal_acceptances_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT,
  CONSTRAINT legal_acceptances_user_doc_version_key UNIQUE (user_id, document_type, legal_version),
  CONSTRAINT legal_acceptances_document_type_check CHECK ((document_type = ANY (ARRAY['terms_of_use'::text, 'privacy_policy'::text]))),
  CONSTRAINT legal_acceptances_legal_version_check CHECK (((char_length(btrim(legal_version)) >= 3) AND (char_length(btrim(legal_version)) <= 64))),
  CONSTRAINT legal_acceptances_source_check CHECK ((source = ANY (ARRAY['signup_email'::text, 'oauth_google'::text, 'reconsent_modal'::text, 'web'::text]))),
  CONSTRAINT legal_acceptances_user_agent_check CHECK (((user_agent IS NULL) OR (char_length(user_agent) <= 512)))
);

CREATE INDEX IF NOT EXISTS idx_legal_acceptances_user_accepted ON public.legal_acceptances USING btree (user_id, accepted_at DESC);

-- 2. Permissões das tabelas --------------------------------------------------------------------------
-- Estado atual: anon e authenticated sem INSERT/UPDATE/DELETE (escrita só pelas funções abaixo);
-- service_role com acesso total. A leitura é limitada pelas políticas da seção 5.
REVOKE INSERT, UPDATE, DELETE ON public.ai_usage_logs FROM anon, authenticated;
GRANT SELECT ON public.ai_usage_logs TO authenticated;
GRANT ALL ON public.ai_usage_logs TO service_role;

REVOKE INSERT, UPDATE, DELETE ON public.legal_acceptances FROM anon, authenticated;
GRANT SELECT ON public.legal_acceptances TO authenticated;
GRANT ALL ON public.legal_acceptances TO service_role;

-- 3. Funções -----------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_ai_usage_log_immutability()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Exclusão de registros em ai_usage_logs não é permitida.';
  END IF;

  IF OLD.status <> 'pending' THEN
    RAISE EXCEPTION 'Registro finalizado em ai_usage_logs é imutável.';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_append_only_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'Tabela % é somente inserção (append-only): operação % bloqueada.',
    TG_TABLE_NAME, TG_OP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_organization_active(_org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.organizations o
    WHERE o.id = _org_id
      AND o.deleted_at IS NULL
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_organization_active_or_super_admin(_org_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    public.is_organization_active(_org_id)
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role::text = 'super_admin'
    );
$function$;

CREATE OR REPLACE FUNCTION public.reserve_ai_usage(_org_id uuid, _function_name text, _model text DEFAULT NULL::text, _input_chars integer DEFAULT NULL::integer, _cooldown_seconds integer DEFAULT 30, _hourly_limit integer DEFAULT 5, _monthly_limit integer DEFAULT 30)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _is_allowed boolean;
  _org_active boolean;
  _last_call timestamptz;
  _hourly_count integer;
  _monthly_count integer;
  _log_id uuid;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'AI_AUTH_REQUIRED';
  END IF;

  -- Lock transacional por (org + função) evita race condition com cliques simultâneos
  PERFORM pg_advisory_xact_lock(
    hashtextextended(_org_id::text || ':' || _function_name, 0)
  );

  SELECT (o.deleted_at IS NULL)
    INTO _org_active
  FROM public.organizations o
  WHERE o.id = _org_id;

  IF coalesce(_org_active, false) = false THEN
    RAISE EXCEPTION 'AI_ORG_INACTIVE';
  END IF;

  SELECT (
    EXISTS (
      SELECT 1
      FROM public.organization_members m
      WHERE m.organization_id = _org_id
        AND m.user_id = _uid
        AND m.role::text IN ('owner', 'admin', 'editor')
    )
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = _uid
        AND ur.role::text = 'super_admin'
    )
  ) INTO _is_allowed;

  IF NOT _is_allowed THEN
    RAISE EXCEPTION 'AI_FORBIDDEN';
  END IF;

  -- Cooldown entre disparos (considera qualquer tentativa recente, evitando spam de erro)
  SELECT max(created_at)
    INTO _last_call
  FROM public.ai_usage_logs
  WHERE organization_id = _org_id
    AND function_name = _function_name
    AND created_at > now() - make_interval(secs => greatest(_cooldown_seconds, 1));

  IF _last_call IS NOT NULL THEN
    RAISE EXCEPTION 'AI_RATE_LIMIT:COOLDOWN';
  END IF;

  -- Limite por hora (inclui falhas para frear loops; ignora pending órfão > 5 min)
  SELECT count(*)
    INTO _hourly_count
  FROM public.ai_usage_logs
  WHERE organization_id = _org_id
    AND function_name = _function_name
    AND created_at > now() - interval '1 hour'
    AND (
      status IN ('succeeded', 'failed')
      OR (status = 'pending' AND created_at > now() - interval '5 minutes')
    );

  IF _hourly_count >= _hourly_limit THEN
    RAISE EXCEPTION 'AI_RATE_LIMIT:HOURLY';
  END IF;

  -- Limite mensal (conta apenas chamadas bem-sucedidas ou em andamento; não penaliza erro 502)
  SELECT count(*)
    INTO _monthly_count
  FROM public.ai_usage_logs
  WHERE organization_id = _org_id
    AND function_name = _function_name
    AND created_at >= date_trunc('month', now())
    AND (
      status = 'succeeded'
      OR (status = 'pending' AND created_at > now() - interval '5 minutes')
    );

  IF _monthly_count >= _monthly_limit THEN
    RAISE EXCEPTION 'AI_RATE_LIMIT:MONTHLY';
  END IF;

  INSERT INTO public.ai_usage_logs (
    organization_id,
    user_id,
    function_name,
    model,
    status,
    input_chars
  )
  VALUES (
    _org_id,
    _uid,
    btrim(_function_name),
    _model,
    'pending',
    _input_chars
  )
  RETURNING id INTO _log_id;

  RETURN _log_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.finalize_ai_usage(_log_id uuid, _status text, _tokens_in integer DEFAULT NULL::integer, _tokens_out integer DEFAULT NULL::integer, _estimated_cost_usd numeric DEFAULT NULL::numeric, _error_code text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'AI_AUTH_REQUIRED';
  END IF;

  IF _status NOT IN ('succeeded', 'failed') THEN
    RAISE EXCEPTION 'Status final inválido para ai_usage_logs: %', _status;
  END IF;

  UPDATE public.ai_usage_logs
  SET
    status = _status,
    tokens_in = _tokens_in,
    tokens_out = _tokens_out,
    estimated_cost_usd = _estimated_cost_usd,
    error_code = left(_error_code, 80),
    completed_at = now()
  WHERE id = _log_id
    AND user_id = _uid
    AND status = 'pending';
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_legal_acceptance(_legal_version text, _documents text[] DEFAULT ARRAY['terms_of_use'::text, 'privacy_policy'::text], _source text DEFAULT 'web'::text, _user_agent text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _doc text;
  _clean_version text := btrim(coalesce(_legal_version, ''));
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória para registrar aceite legal.';
  END IF;

  IF char_length(_clean_version) < 3 OR char_length(_clean_version) > 64 THEN
    RAISE EXCEPTION 'Versão do documento legal inválida.';
  END IF;

  IF _documents IS NULL OR coalesce(array_length(_documents, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Informe ao menos um documento aceito.';
  END IF;

  FOREACH _doc IN ARRAY _documents LOOP
    IF _doc NOT IN ('terms_of_use', 'privacy_policy') THEN
      RAISE EXCEPTION 'Tipo de documento inválido: %', _doc;
    END IF;

    INSERT INTO public.legal_acceptances (
      user_id,
      document_type,
      legal_version,
      source,
      user_agent
    )
    VALUES (
      _uid,
      _doc,
      _clean_version,
      coalesce(nullif(btrim(_source), ''), 'web'),
      left(_user_agent, 512)
    )
    ON CONFLICT (user_id, document_type, legal_version) DO NOTHING;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.has_accepted_legal_version(_legal_version text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (
    SELECT count(DISTINCT la.document_type)
    FROM public.legal_acceptances la
    WHERE la.user_id = auth.uid()
      AND la.legal_version = btrim(_legal_version)
      AND la.document_type IN ('terms_of_use', 'privacy_policy')
  ) = 2;
$function$;

-- 4. Permissões das funções e gatilhos de imutabilidade ----------------------------------------------
REVOKE EXECUTE ON FUNCTION public.guard_ai_usage_log_immutability() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_ai_usage_log_immutability() TO service_role;
REVOKE EXECUTE ON FUNCTION public.prevent_append_only_mutation() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_append_only_mutation() TO service_role;

REVOKE EXECUTE ON FUNCTION public.is_organization_active(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_organization_active(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_organization_active_or_super_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_organization_active_or_super_admin(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, text, text, integer, integer, integer, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, text, text, integer, integer, integer, integer) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.finalize_ai_usage(uuid, text, integer, integer, numeric, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.finalize_ai_usage(uuid, text, integer, integer, numeric, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.record_legal_acceptance(text, text[], text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_legal_acceptance(text, text[], text, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.has_accepted_legal_version(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_accepted_legal_version(text) TO authenticated, service_role;

DROP TRIGGER IF EXISTS trg_ai_usage_logs_immutability ON public.ai_usage_logs;
CREATE TRIGGER trg_ai_usage_logs_immutability BEFORE DELETE OR UPDATE ON public.ai_usage_logs
  FOR EACH ROW EXECUTE FUNCTION public.guard_ai_usage_log_immutability();

DROP TRIGGER IF EXISTS trg_legal_acceptances_immutable ON public.legal_acceptances;
CREATE TRIGGER trg_legal_acceptances_immutable BEFORE DELETE OR UPDATE ON public.legal_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.prevent_append_only_mutation();

-- 5. Políticas de acesso -----------------------------------------------------------------------------
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;

-- Uso de IA: leitura por proprietários e administradores de empresa ativa, ou super admin.
DROP POLICY IF EXISTS ai_usage_logs_select_managers_or_super_admin ON public.ai_usage_logs;
CREATE POLICY ai_usage_logs_select_managers_or_super_admin ON public.ai_usage_logs
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    (EXISTS ( SELECT 1
       FROM public.user_roles ur
      WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = 'super_admin'::text))))
    OR (EXISTS ( SELECT 1
       FROM (public.organization_members m
         JOIN public.organizations o ON ((o.id = m.organization_id)))
      WHERE ((m.organization_id = ai_usage_logs.organization_id) AND (m.user_id = ( SELECT auth.uid() AS uid))
        AND ((m.role)::text = ANY (ARRAY['owner'::text, 'admin'::text])) AND (o.deleted_at IS NULL))))
  );

-- Aceites legais: cada pessoa lê os próprios; super admin lê todos.
DROP POLICY IF EXISTS legal_acceptances_select_own_or_super_admin ON public.legal_acceptances;
CREATE POLICY legal_acceptances_select_own_or_super_admin ON public.legal_acceptances
  AS PERMISSIVE FOR SELECT TO authenticated
  USING (
    (user_id = ( SELECT auth.uid() AS uid))
    OR (EXISTS ( SELECT 1
       FROM public.user_roles ur
      WHERE ((ur.user_id = ( SELECT auth.uid() AS uid)) AND ((ur.role)::text = 'super_admin'::text))))
  );

-- 6. Políticas restritivas de empresa ativa (24 políticas, 8 tabelas) --------------------------------
-- Reproduzem o estado atual do banco: leitura só de empresa ativa (ou super admin); inclusão e
-- alteração só em empresa ativa. São RESTRICTIVE: somam-se às políticas permissivas de cada tabela.
-- RLS já está habilitado nessas tabelas pelas migrações anteriores.

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.emission_sources;
CREATE POLICY rls_restrict_active_org_select ON public.emission_sources
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.emission_sources;
CREATE POLICY rls_restrict_active_org_insert ON public.emission_sources
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.emission_sources;
CREATE POLICY rls_restrict_active_org_update ON public.emission_sources
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.monthly_targets;
CREATE POLICY rls_restrict_active_org_select ON public.monthly_targets
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.monthly_targets;
CREATE POLICY rls_restrict_active_org_insert ON public.monthly_targets
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.monthly_targets;
CREATE POLICY rls_restrict_active_org_update ON public.monthly_targets
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.organization_invitations;
CREATE POLICY rls_restrict_active_org_select ON public.organization_invitations
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.organization_invitations;
CREATE POLICY rls_restrict_active_org_insert ON public.organization_invitations
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.organization_invitations;
CREATE POLICY rls_restrict_active_org_update ON public.organization_invitations
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.period_entries;
CREATE POLICY rls_restrict_active_org_select ON public.period_entries
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.period_entries;
CREATE POLICY rls_restrict_active_org_insert ON public.period_entries
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.period_entries;
CREATE POLICY rls_restrict_active_org_update ON public.period_entries
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.production_data;
CREATE POLICY rls_restrict_active_org_select ON public.production_data
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.production_data;
CREATE POLICY rls_restrict_active_org_insert ON public.production_data
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.production_data;
CREATE POLICY rls_restrict_active_org_update ON public.production_data
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.reduction_actions;
CREATE POLICY rls_restrict_active_org_select ON public.reduction_actions
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.reduction_actions;
CREATE POLICY rls_restrict_active_org_insert ON public.reduction_actions
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.reduction_actions;
CREATE POLICY rls_restrict_active_org_update ON public.reduction_actions
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.reduction_targets;
CREATE POLICY rls_restrict_active_org_select ON public.reduction_targets
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.reduction_targets;
CREATE POLICY rls_restrict_active_org_insert ON public.reduction_targets
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.reduction_targets;
CREATE POLICY rls_restrict_active_org_update ON public.reduction_targets
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));

DROP POLICY IF EXISTS rls_restrict_active_org_select ON public.verification_certificates;
CREATE POLICY rls_restrict_active_org_select ON public.verification_certificates
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_organization_active_or_super_admin(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_insert ON public.verification_certificates;
CREATE POLICY rls_restrict_active_org_insert ON public.verification_certificates
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_organization_active(organization_id));
DROP POLICY IF EXISTS rls_restrict_active_org_update ON public.verification_certificates;
CREATE POLICY rls_restrict_active_org_update ON public.verification_certificates
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.is_organization_active(organization_id))
  WITH CHECK (public.is_organization_active(organization_id));
