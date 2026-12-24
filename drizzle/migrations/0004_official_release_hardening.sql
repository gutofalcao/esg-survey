-- MIGRAÇÃO NEUTRALIZADA — NÃO EXECUTAR NOVAMENTE
-- Neutralizada em 24/12/2026 após conferência de que seu conteúdo já está no banco.
-- O SQL original permanece preservado no histórico do Git, inclusive no commit 29ef16c.
-- Todos os comandos abaixo foram comentados para impedir sua reexecução.
-- A próxima migração poderá registrar esta entrada sem reaplicar estas alterações.
-- Não descomente este arquivo sem uma nova revisão do estado do banco.

-- 1. Papel de proprietário ---------------------------------------------------------------------------
-- Antes, um administrador podia promover a si mesmo a proprietário ou remover o último proprietário.
-- CREATE OR REPLACE FUNCTION public.guard_member_change()
-- RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
-- DECLARE
--   v_actor uuid := auth.uid();
--   v_org uuid := CASE WHEN TG_OP = 'INSERT' THEN NEW.organization_id ELSE OLD.organization_id END;
--   v_touches_owner boolean;
--   v_loses_owner boolean;
-- BEGIN
  -- Operações do servidor (exclusão de conta, manutenção) não têm usuário autenticado.
--   IF v_actor IS NULL THEN RETURN coalesce(NEW, OLD); END IF;

--   IF TG_OP = 'UPDATE' AND (NEW.organization_id <> OLD.organization_id OR NEW.user_id <> OLD.user_id) THEN
--     RAISE EXCEPTION 'A empresa e a pessoa de um vínculo não podem ser trocadas.';
--   END IF;
--   IF TG_OP = 'UPDATE' AND NEW.role = OLD.role THEN RETURN NEW; END IF;

--   v_touches_owner := (TG_OP <> 'INSERT' AND OLD.role = 'owner') OR (TG_OP <> 'DELETE' AND NEW.role = 'owner');
--   IF NOT v_touches_owner THEN RETURN coalesce(NEW, OLD); END IF;

  -- Primeiro vínculo de uma empresa nova: quem cadastrou vira proprietário.
--   IF TG_OP = 'INSERT' AND NOT EXISTS (SELECT 1 FROM organization_members WHERE organization_id = v_org)
--      AND EXISTS (SELECT 1 FROM organizations WHERE id = v_org AND created_by = NEW.user_id) THEN
--     RETURN NEW;
--   END IF;

--   IF org_role_of(v_org, v_actor) IS DISTINCT FROM 'owner' THEN
--     RAISE EXCEPTION 'Somente um proprietário pode alterar o papel de proprietário.';
--   END IF;

--   v_loses_owner := TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND NEW.role <> 'owner');
--   IF v_loses_owner AND EXISTS (SELECT 1 FROM organizations WHERE id = v_org) THEN
    -- Trava a empresa para que dois proprietários não saiam ao mesmo tempo.
--     PERFORM 1 FROM organizations WHERE id = v_org FOR UPDATE;
--     IF NOT EXISTS (SELECT 1 FROM organization_members WHERE organization_id = v_org AND role = 'owner' AND id <> OLD.id) THEN
--       RAISE EXCEPTION 'A empresa precisa ter pelo menos um proprietário.';
--     END IF;
--   END IF;
--   RETURN coalesce(NEW, OLD);
-- END;
-- $$;
-- REVOKE EXECUTE ON FUNCTION public.guard_member_change() FROM public, anon, authenticated;
-- DROP TRIGGER IF EXISTS trg_guard_member_change ON public.organization_members;
-- CREATE TRIGGER trg_guard_member_change BEFORE INSERT OR UPDATE OR DELETE ON public.organization_members
-- FOR EACH ROW EXECUTE FUNCTION public.guard_member_change();

-- DROP POLICY IF EXISTS "Admins can create invitations" ON public.organization_invitations;
-- CREATE POLICY "Admins can create invitations"
--   ON public.organization_invitations FOR INSERT TO authenticated
--   WITH CHECK (role <> 'owner' AND public.can_manage_org(organization_id, (select auth.uid())));
-- DROP POLICY IF EXISTS "Admins can update invitations" ON public.organization_invitations;
-- CREATE POLICY "Admins can update invitations"
--   ON public.organization_invitations FOR UPDATE TO authenticated
--   USING (public.can_manage_org(organization_id, (select auth.uid())))
--   WITH CHECK (role <> 'owner' AND public.can_manage_org(organization_id, (select auth.uid())));

-- 2. Cancelamento lógico de empresas -----------------------------------------------------------------
-- A exclusão física apagava em cascata todo o inventário, inclusive registros que devem ser retidos.
-- ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
-- DROP POLICY IF EXISTS "Owners and super_admin can delete organizations" ON public.organizations;
-- REVOKE DELETE ON public.organizations FROM authenticated, anon;

-- ALTER POLICY "Members can view their organizations" ON public.organizations
--   USING ((select public.is_super_admin((select auth.uid())))
--     OR (deleted_at IS NULL AND id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid()))));

-- Empresa cancelada deixa de aceitar gravações de quem não é super administrador.
-- CREATE OR REPLACE FUNCTION public.org_role_of(_org_id uuid, _user_id uuid)
-- RETURNS public.org_role
-- LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
-- AS $$
--   SELECT CASE
--     WHEN public.is_super_admin(_user_id) THEN 'owner'::public.org_role
--     ELSE (
--       SELECT m.role FROM public.organization_members m
--       JOIN public.organizations o ON o.id = m.organization_id AND o.deleted_at IS NULL
--       WHERE m.organization_id = _org_id AND m.user_id = _user_id
--       LIMIT 1
--     )
--   END
-- $$;

-- O cancelamento passa somente pela função abaixo; managers não alteram estas colunas diretamente.
-- CREATE OR REPLACE FUNCTION public.guard_organization_cancel()
-- RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
-- BEGIN
--   IF auth.uid() IS NOT NULL AND (NEW.deleted_at IS DISTINCT FROM OLD.deleted_at OR NEW.deleted_by IS DISTINCT FROM OLD.deleted_by)
--      AND org_role_of(OLD.id, auth.uid()) IS DISTINCT FROM 'owner' THEN
--     RAISE EXCEPTION 'Somente um proprietário pode cancelar a empresa.';
--   END IF;
--   RETURN NEW;
-- END;
-- $$;
-- DROP TRIGGER IF EXISTS trg_guard_organization_cancel ON public.organizations;
-- CREATE TRIGGER trg_guard_organization_cancel BEFORE UPDATE ON public.organizations
-- FOR EACH ROW EXECUTE FUNCTION public.guard_organization_cancel();

-- CREATE OR REPLACE FUNCTION public.cancel_organization(_org_id uuid)
-- RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
-- BEGIN
--   IF auth.uid() IS NULL OR org_role_of(_org_id, auth.uid()) IS DISTINCT FROM 'owner' THEN
--     RAISE EXCEPTION 'Somente um proprietário pode cancelar a empresa.';
--   END IF;
--   UPDATE organizations SET deleted_at = now(), deleted_by = auth.uid() WHERE id = _org_id AND deleted_at IS NULL;
--   IF NOT FOUND THEN RAISE EXCEPTION 'Empresa não encontrada ou já cancelada.'; END IF;
--   UPDATE organization_invitations SET revoked_at = now() WHERE organization_id = _org_id AND accepted_at IS NULL AND revoked_at IS NULL;
-- END;
-- $$;
-- REVOKE EXECUTE ON FUNCTION public.cancel_organization(uuid) FROM public, anon;
-- GRANT EXECUTE ON FUNCTION public.cancel_organization(uuid) TO authenticated;

-- 3. Convites ----------------------------------------------------------------------------------------
-- CREATE OR REPLACE FUNCTION public.accept_invitation(_token text)
-- RETURNS uuid
-- LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
-- AS $$
-- DECLARE
--   inv public.organization_invitations%ROWTYPE;
--   user_email text;
-- BEGIN
--   SELECT * INTO inv FROM public.organization_invitations WHERE token = _token FOR UPDATE;

--   IF NOT FOUND THEN RAISE EXCEPTION 'Convite inválido'; END IF;
--   IF inv.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'Convite revogado'; END IF;
--   IF inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Convite já utilizado'; END IF;
--   IF inv.expires_at < now() THEN RAISE EXCEPTION 'Convite expirado'; END IF;
--   IF inv.role = 'owner' THEN RAISE EXCEPTION 'Convite inválido'; END IF;
--   IF NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = inv.organization_id AND deleted_at IS NULL) THEN
--     RAISE EXCEPTION 'Convite inválido';
--   END IF;

--   user_email := lower(coalesce((auth.jwt() ->> 'email'), ''));
--   IF user_email = '' OR user_email <> lower(inv.email) THEN
--     RAISE EXCEPTION 'O e-mail logado não corresponde ao convite';
--   END IF;

  -- O convite só amplia o acesso: quem já é proprietário ou administrador não é rebaixado.
--   INSERT INTO public.organization_members AS m (organization_id, user_id, role)
--   VALUES (inv.organization_id, auth.uid(), inv.role)
--   ON CONFLICT (organization_id, user_id) DO UPDATE SET role = EXCLUDED.role WHERE EXCLUDED.role < m.role;

--   UPDATE public.organization_invitations SET accepted_at = now() WHERE id = inv.id;

--   RETURN inv.organization_id;
-- END;
-- $$;
-- REVOKE EXECUTE ON FUNCTION public.accept_invitation(text) FROM public, anon;
-- GRANT EXECUTE ON FUNCTION public.accept_invitation(text) TO authenticated;

-- A pessoa convidada ainda não é membro e por isso não enxerga a empresa; aqui recebe só o nome.
-- CREATE OR REPLACE FUNCTION public.invitation_company_name(_token text)
-- RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
--   SELECT o.name FROM organization_invitations i JOIN organizations o ON o.id = i.organization_id
--   WHERE i.token = _token AND lower(i.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
-- $$;
-- REVOKE EXECUTE ON FUNCTION public.invitation_company_name(text) FROM public, anon;
-- GRANT EXECUTE ON FUNCTION public.invitation_company_name(text) TO authenticated;

-- E-mails dos membros, somente para quem administra a empresa.
-- CREATE OR REPLACE FUNCTION public.organization_member_emails(_org_id uuid)
-- RETURNS TABLE (user_id uuid, email text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
--   SELECT m.user_id, u.email::text FROM organization_members m JOIN auth.users u ON u.id = m.user_id
--   WHERE m.organization_id = _org_id AND can_manage_org(_org_id, auth.uid())
-- $$;
-- REVOKE EXECUTE ON FUNCTION public.organization_member_emails(uuid) FROM public, anon;
-- GRANT EXECUTE ON FUNCTION public.organization_member_emails(uuid) TO authenticated;

-- 4. Metas mensais -----------------------------------------------------------------------------------
-- NULL (meta total) nunca conflita em UNIQUE, então cada gravação criava uma linha repetida.
-- DELETE FROM public.monthly_targets a USING public.monthly_targets b
-- WHERE a.organization_id = b.organization_id AND a.year = b.year AND a.month = b.month
--   AND a.scope IS NOT DISTINCT FROM b.scope AND (a.updated_at, a.id) < (b.updated_at, b.id);
-- CREATE UNIQUE INDEX IF NOT EXISTS monthly_targets_unique_scope
--   ON public.monthly_targets (organization_id, year, month, coalesce(scope, 0));
-- NOT VALID: vale para toda gravação nova sem falhar se houver registro antigo fora da regra.
-- ALTER TABLE public.monthly_targets
--   ADD CONSTRAINT monthly_targets_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE NOT VALID,
--   ADD CONSTRAINT monthly_targets_scope_check CHECK (scope IS NULL OR scope BETWEEN 1 AND 3) NOT VALID,
--   ADD CONSTRAINT monthly_targets_value_check CHECK (target_tco2e >= 0) NOT VALID;
-- DROP TRIGGER IF EXISTS trg_monthly_targets_audit ON public.monthly_targets;
-- CREATE TRIGGER trg_monthly_targets_audit AFTER INSERT OR UPDATE OR DELETE ON public.monthly_targets
-- FOR EACH ROW EXECUTE FUNCTION public.log_inventory_change();

-- 5. Lançamentos periódicos --------------------------------------------------------------------------
-- ALTER TABLE public.period_entries
--   ADD CONSTRAINT period_entries_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE NOT VALID,
--   ADD CONSTRAINT period_entries_status_check CHECK (status IN ('draft', 'review', 'closed')) NOT VALID,
--   ADD CONSTRAINT period_entries_period_check CHECK (
--     (period_type = 'monthly' AND period_index BETWEEN 1 AND 12)
--     OR (period_type = 'quarterly' AND period_index BETWEEN 1 AND 4)
--     OR (period_type = 'annual' AND period_index = 1)) NOT VALID,
--   ADD CONSTRAINT period_entries_value_check CHECK (activity_value >= 0 AND emission_kgco2e >= 0) NOT VALID;

-- CREATE OR REPLACE FUNCTION public.guard_period_entry()
-- RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
-- BEGIN
--   IF NOT EXISTS (SELECT 1 FROM emission_sources WHERE id = NEW.source_id AND organization_id = NEW.organization_id) THEN
--     RAISE EXCEPTION 'A fonte de emissão não pertence a esta empresa.';
--   END IF;
--   IF TG_OP = 'UPDATE' AND OLD.status = 'closed' THEN
--     IF NEW.status = 'closed' OR (NEW.activity_value, NEW.emission_kgco2e, NEW.notes, NEW.deleted_at, NEW.source_id, NEW.year, NEW.period_type, NEW.period_index)
--        IS DISTINCT FROM (OLD.activity_value, OLD.emission_kgco2e, OLD.notes, OLD.deleted_at, OLD.source_id, OLD.year, OLD.period_type, OLD.period_index) THEN
--       RAISE EXCEPTION 'O período está fechado. Reabra-o antes de alterar.';
--     END IF;
--     IF auth.uid() IS NOT NULL AND NOT coalesce(can_manage_org(OLD.organization_id, auth.uid()), false) THEN
--       RAISE EXCEPTION 'Somente proprietários e administradores reabrem um período fechado.';
--     END IF;
--   END IF;
--   RETURN NEW;
-- END;
-- $$;
-- REVOKE EXECUTE ON FUNCTION public.guard_period_entry() FROM public, anon, authenticated;
-- DROP TRIGGER IF EXISTS trg_guard_period_entry ON public.period_entries;
-- CREATE TRIGGER trg_guard_period_entry BEFORE INSERT OR UPDATE ON public.period_entries
-- FOR EACH ROW EXECUTE FUNCTION public.guard_period_entry();

-- 6. Arquivos ----------------------------------------------------------------------------------------
-- Certificados são evidência de auditoria: não podem ser apagados nem substituídos pelo aplicativo.
-- DROP POLICY IF EXISTS "Editors can delete certificate files" ON storage.objects;
-- DROP POLICY IF EXISTS "Editors can update certificate files" ON storage.objects;
-- DO $$
-- BEGIN
--   INSERT INTO storage.buckets (id, name, public) VALUES ('org-logos', 'org-logos', false) ON CONFLICT (id) DO NOTHING;
--   UPDATE storage.buckets SET file_size_limit = 20971520,
--     allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] WHERE id = 'certificates';
-- EXCEPTION WHEN insufficient_privilege OR undefined_column THEN
--   RAISE NOTICE 'Buckets não ajustados; confira org-logos e o limite de certificates no painel.';
-- END $$;

-- 7. Bases de cálculo --------------------------------------------------------------------------------
-- Corrige somente linhas que ainda têm o valor padrão antigo; o que foi revisado no painel é mantido.
-- UPDATE public.ref_grid_factors r SET factor_tco2_mwh = v.new, source = 'MCTI — média anual do SIN', notes = 'Corrigido na revisão de 2027'
-- FROM (VALUES (2021, 0.0740, 0.1264), (2023, 0.0568, 0.0385), (2024, 0.0817, 0.0545), (2025, 0.0750, 0.0461)) AS v(year, old, new)
-- WHERE r.year = v.year AND abs(r.factor_tco2_mwh - v.old) < 1e-9;
-- 2026 ainda não tem média anual publicada: o valor padrão antigo era uma suposição.
-- UPDATE public.ref_grid_factors SET is_active = false, notes = 'Média anual de 2026 ainda não publicada pelo MCTI'
-- WHERE year = 2026 AND abs(factor_tco2_mwh - 0.0700) < 1e-9;

-- UPDATE public.ref_gwp_values r SET gwp = v.new, notes = 'Corrigido para o AR5 (100 anos) na revisão de 2027'
-- FROM (VALUES ('HFCs', 1430, 1300), ('PFCs', 7390, 6630)) AS v(gas, old, new)
-- WHERE r.gas = v.gas AND r.reference_set = 'AR5' AND r.gwp = v.old;
-- UPDATE public.ref_gwp_values r SET gwp = v.new, notes = 'Corrigido para o AR5 (100 anos) na revisão de 2027'
-- FROM (VALUES ('%134a%', 1430, 1300), ('%32%', 675, 677), ('%125%', 3500, 3170), ('%143a%', 4470, 4800), ('%152a%', 124, 138),
--   ('%227ea%', 3220, 3350), ('%404A%', 3922, 3943), ('%407C%', 1774, 1624), ('%410A%', 2088, 1924)) AS v(gas, old, new)
-- WHERE r.gas ILIKE v.gas AND r.reference_set = 'AR5' AND r.gwp = v.old;

-- UPDATE public.ref_emission_factors r SET ch4_ef = v.new_ch4, n2o_ef = v.new_n2o, notes = 'CH₄ e N₂O corrigidos (IPCC 2006) na revisão de 2027'
-- FROM (VALUES
--   ('gnv', 0.000092, 0.000003, 0.00337, 0.00011),
--   ('carvao_mineral', 0.01, 0.0015, 0.240, 0.0360), ('coque_petroleo', 0.01, 0.0015, 0.0981, 0.0196), ('coque_carvao', 0.01, 0.0015, 0.264, 0.0396),
--   ('lenha', 0.30, 0.004, 0.431, 0.0574), ('bagaco_cana', 0.30, 0.004, 0.344, 0.0459), ('licor_negro', 0.30, 0.004, 0.0374, 0.0249),
--   ('carvao_vegetal', 0.20, 0.001, 5.12, 0.1024)) AS v(key, old_ch4, old_n2o, new_ch4, new_n2o)
-- WHERE r.key = v.key AND abs(r.ch4_ef - v.old_ch4) < 1e-9 AND abs(r.n2o_ef - v.old_n2o) < 1e-9;

-- UPDATE public.ref_emission_factors r SET co2_biogenic = v.new, notes = 'CO₂ biogênico corrigido na revisão de 2027'
-- FROM (VALUES ('etanol', 1.4560, 1.457), ('etanol_anidro', 1.5310, 1.526)) AS v(key, old, new)
-- WHERE r.key = v.key AND abs(r.co2_biogenic - v.old) < 1e-9;
-- UPDATE public.ref_emission_factors SET co2_ef = 2.2120, notes = 'CO₂ corrigido na revisão de 2027' WHERE key = 'gasolina_a' AND abs(co2_ef - 2.2117) < 1e-9;
