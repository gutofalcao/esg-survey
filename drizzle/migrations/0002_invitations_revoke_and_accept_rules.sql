CREATE OR REPLACE FUNCTION public.accept_invitation(_token text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  user_email text;
BEGIN
  SELECT * INTO inv FROM public.organization_invitations WHERE token = _token LIMIT 1;

  IF NOT FOUND THEN RAISE EXCEPTION 'Convite inválido'; END IF;
  IF inv.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'Convite revogado'; END IF;
  IF inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Convite já utilizado'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'Convite expirado'; END IF;

  user_email := lower(coalesce((auth.jwt() ->> 'email'), ''));
  IF user_email = '' OR user_email <> lower(inv.email) THEN
    RAISE EXCEPTION 'O e-mail logado não corresponde ao convite';
  END IF;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (inv.organization_id, auth.uid(), inv.role)
  ON CONFLICT (organization_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  UPDATE public.organization_invitations SET accepted_at = now() WHERE id = inv.id;

  RETURN inv.organization_id;
END;
$$;

DROP POLICY IF EXISTS "Admins can update invitations; invitee can mark accepted" ON public.organization_invitations;
CREATE POLICY "Admins can update invitations"
  ON public.organization_invitations FOR UPDATE TO authenticated
  USING (public.can_manage_org(organization_id, (select auth.uid())))
  WITH CHECK (public.can_manage_org(organization_id, (select auth.uid())));