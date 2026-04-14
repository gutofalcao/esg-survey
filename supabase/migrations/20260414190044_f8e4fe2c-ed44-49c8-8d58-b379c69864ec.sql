
-- Drop all permissive public policies
DROP POLICY IF EXISTS "Anyone can manage company_info" ON public.company_info;
DROP POLICY IF EXISTS "Anyone can manage emission_sources" ON public.emission_sources;
DROP POLICY IF EXISTS "Anyone can manage production_data" ON public.production_data;
DROP POLICY IF EXISTS "Anyone can manage reduction_actions" ON public.reduction_actions;
DROP POLICY IF EXISTS "Anyone can manage reduction_targets" ON public.reduction_targets;

-- Create authenticated-only policies for company_info
CREATE POLICY "Authenticated users can manage company_info"
ON public.company_info FOR ALL TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Create authenticated-only policies for emission_sources
CREATE POLICY "Authenticated users can manage emission_sources"
ON public.emission_sources FOR ALL TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Create authenticated-only policies for production_data
CREATE POLICY "Authenticated users can manage production_data"
ON public.production_data FOR ALL TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Create authenticated-only policies for reduction_actions
CREATE POLICY "Authenticated users can manage reduction_actions"
ON public.reduction_actions FOR ALL TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Create authenticated-only policies for reduction_targets
CREATE POLICY "Authenticated users can manage reduction_targets"
ON public.reduction_targets FOR ALL TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);
