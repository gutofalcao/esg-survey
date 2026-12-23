import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrganization } from "@/contexts/OrganizationContext";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { ImageIcon, Upload } from "lucide-react";
import { ORG_LOGO_BUCKET } from "@/lib/orgLogo";

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

export default function OrgLogoUpload() {
  const { currentOrg, currentOrgId, canManage, refreshOrgs } = useOrganization();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const qc = useQueryClient();
  const logoPath = currentOrg?.logo_path ?? null;

  const { data: previewUrl } = useQuery({
    queryKey: ["org-logo-preview", logoPath],
    enabled: !!logoPath,
    queryFn: async () => {
      const { data } = await supabase.storage.from(ORG_LOGO_BUCKET).createSignedUrl(logoPath!, 3600);
      return data?.signedUrl ?? null;
    },
  });

  const handleFile = async (file: File) => {
    if (!currentOrgId) return;
    if (!ALLOWED.includes(file.type)) {
      toast({ title: "Formato não aceito", description: "Use PNG, JPG ou WEBP.", variant: "destructive" });
      return;
    }
    if (file.size > MAX_BYTES) {
      toast({ title: "Arquivo muito grande", description: "O logotipo deve ter no máximo 2 MB.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const ext = file.type.split("/")[1].replace("jpeg", "jpg");
      // Cada envio gera um novo arquivo: versões anteriores ficam preservadas.
      const path = `${currentOrgId}/logo-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(ORG_LOGO_BUCKET).upload(path, file, { contentType: file.type });
      if (upErr) throw upErr;
      const { data: saved, error: dbErr } = await supabase.from("organizations").update({ logo_path: path }).eq("id", currentOrgId).select("id");
      if (dbErr || !saved.length) throw dbErr ?? new Error("logo not saved");
      await refreshOrgs();
      qc.invalidateQueries({ queryKey: ["org-logo-preview"] });
      toast({ title: "Logotipo atualizado", description: "Ele aparecerá na capa e nas páginas do relatório PDF." });
    } catch {
      toast({ title: "Não foi possível enviar o logotipo", variant: "destructive" });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-4 pb-4 border-b border-border">
      <div className="h-16 w-24 rounded-md border border-border bg-muted/40 flex items-center justify-center overflow-hidden">
        {previewUrl ? (
          <img src={previewUrl} alt="Logotipo da organização" className="max-h-full max-w-full object-contain" />
        ) : (
          <ImageIcon className="h-6 w-6 text-muted-foreground" />
        )}
      </div>
      <div className="space-y-1">
        <Label>Logotipo da organização</Label>
        <p className="text-xs text-muted-foreground">PNG, JPG ou WEBP até 2 MB. Usado na capa e no cabeçalho do relatório PDF.</p>
        {canManage && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={ALLOWED.join(",")}
              className="hidden"
              aria-label="Arquivo do logotipo"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
            <Button type="button" size="sm" variant="outline" className="gap-2" disabled={uploading} onClick={() => inputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Enviando..." : logoPath ? "Trocar logotipo" : "Enviar logotipo"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
