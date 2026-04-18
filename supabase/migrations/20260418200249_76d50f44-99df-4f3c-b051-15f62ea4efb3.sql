-- Trigger: log organization creation
CREATE OR REPLACE FUNCTION public.log_organization_create()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, details)
  VALUES (
    'create_organization',
    'organization',
    NEW.id::text,
    NEW.name,
    auth.uid(),
    lower(coalesce((auth.jwt() ->> 'email'), '')),
    jsonb_build_object('cnpj', NEW.cnpj, 'sector', NEW.sector)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_organization_create ON public.organizations;
CREATE TRIGGER trg_log_organization_create
AFTER INSERT ON public.organizations
FOR EACH ROW
EXECUTE FUNCTION public.log_organization_create();

-- Trigger: log member added
CREATE OR REPLACE FUNCTION public.log_member_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  org_name text;
BEGIN
  SELECT name INTO org_name FROM public.organizations WHERE id = NEW.organization_id;
  INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, details)
  VALUES (
    'add_member',
    'organization',
    NEW.organization_id::text,
    org_name,
    auth.uid(),
    lower(coalesce((auth.jwt() ->> 'email'), '')),
    jsonb_build_object('member_user_id', NEW.user_id, 'role', NEW.role)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_member_insert ON public.organization_members;
CREATE TRIGGER trg_log_member_insert
AFTER INSERT ON public.organization_members
FOR EACH ROW
EXECUTE FUNCTION public.log_member_insert();

-- Trigger: log role change
CREATE OR REPLACE FUNCTION public.log_member_role_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  org_name text;
BEGIN
  IF OLD.role IS DISTINCT FROM NEW.role THEN
    SELECT name INTO org_name FROM public.organizations WHERE id = NEW.organization_id;
    INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, details)
    VALUES (
      'change_member_role',
      'organization',
      NEW.organization_id::text,
      org_name,
      auth.uid(),
      lower(coalesce((auth.jwt() ->> 'email'), '')),
      jsonb_build_object('member_user_id', NEW.user_id, 'old_role', OLD.role, 'new_role', NEW.role)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_member_role_update ON public.organization_members;
CREATE TRIGGER trg_log_member_role_update
AFTER UPDATE ON public.organization_members
FOR EACH ROW
EXECUTE FUNCTION public.log_member_role_update();

-- Trigger: log member removed
CREATE OR REPLACE FUNCTION public.log_member_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  org_name text;
BEGIN
  SELECT name INTO org_name FROM public.organizations WHERE id = OLD.organization_id;
  INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, details)
  VALUES (
    'remove_member',
    'organization',
    OLD.organization_id::text,
    org_name,
    auth.uid(),
    lower(coalesce((auth.jwt() ->> 'email'), '')),
    jsonb_build_object('member_user_id', OLD.user_id, 'role', OLD.role)
  );
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_member_delete ON public.organization_members;
CREATE TRIGGER trg_log_member_delete
BEFORE DELETE ON public.organization_members
FOR EACH ROW
EXECUTE FUNCTION public.log_member_delete();