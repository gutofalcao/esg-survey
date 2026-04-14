
-- Create verification certificates table
CREATE TABLE public.verification_certificates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  certificate_type TEXT NOT NULL DEFAULT 'iso_14064',
  issuing_body TEXT NOT NULL DEFAULT '',
  issue_date DATE,
  expiry_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.verification_certificates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage verification_certificates"
ON public.verification_certificates
FOR ALL
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

CREATE TRIGGER update_verification_certificates_updated_at
BEFORE UPDATE ON public.verification_certificates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for certificates
INSERT INTO storage.buckets (id, name, public) VALUES ('certificates', 'certificates', false);

CREATE POLICY "Authenticated users can upload certificates"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'certificates' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can view certificates"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'certificates' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete certificates"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'certificates' AND auth.uid() IS NOT NULL);
