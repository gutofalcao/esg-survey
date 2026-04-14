
CREATE TABLE public.production_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  year INTEGER NOT NULL,
  volume DOUBLE PRECISION NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'toneladas',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(year)
);

ALTER TABLE public.production_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can manage production_data"
ON public.production_data
FOR ALL
USING (true)
WITH CHECK (true);

CREATE TRIGGER update_production_data_updated_at
BEFORE UPDATE ON public.production_data
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
