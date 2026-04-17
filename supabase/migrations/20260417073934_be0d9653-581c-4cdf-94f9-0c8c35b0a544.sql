-- Audit logs table
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,                -- e.g. 'promote_super_admin', 'demote_super_admin', 'delete_organization'
  target_type TEXT NOT NULL,           -- 'user' | 'organization'
  target_id TEXT,                      -- uuid as text (org id or user id)
  target_label TEXT,                   -- human readable (org name, email)
  actor_id UUID,                       -- auth.uid() of who performed
  actor_email TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_created_at ON public.audit_logs (created_at DESC);
CREATE INDEX idx_audit_logs_action ON public.audit_logs (action);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Only super_admins can read
CREATE POLICY "Super admins can read audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- Inserts happen only via SECURITY DEFINER triggers/functions or service role; no user insert/update/delete policy needed.

-- Trigger to log organization deletions
CREATE OR REPLACE FUNCTION public.log_organization_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, details)
  VALUES (
    'delete_organization',
    'organization',
    OLD.id::text,
    OLD.name,
    auth.uid(),
    lower(coalesce((auth.jwt() ->> 'email'), '')),
    jsonb_build_object('cnpj', OLD.cnpj, 'sector', OLD.sector)
  );
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_log_organization_delete
BEFORE DELETE ON public.organizations
FOR EACH ROW
EXECUTE FUNCTION public.log_organization_delete();