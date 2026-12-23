import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import ConfirmDelete from "@/components/ConfirmDelete";
import { formatDateOnly, isExpiredOn } from "@/lib/dates";
import { Shield, Upload, FileText, ExternalLink, Plus } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { cancelStamp } from "@/lib/softDelete";

interface Certificate {
  id: string;
  file_name: string;
  file_path: string;
  certificate_type: string;
  issuing_body: string;
  issue_date: string | null;
  expiry_date: string | null;
  notes: string;
}

const CERT_TYPES: Record<string, string> = {
  iso_14064: "ISO 14064",
  third_party: "Verificação de Terceira Parte",
  carbon_trust: "Carbon Trust",
  sbti: "SBTi Validation",
  other: "Outro",
};

const ALLOWED_TYPES: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const MAX_BYTES = 20 * 1024 * 1024;

export default function CertificateUpload({ onChange }: { onChange?: () => void }) {
  const { currentOrgId, canWrite } = useOrganization();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [form, setForm] = useState({
    certificate_type: "iso_14064",
    issuing_body: "",
    issue_date: "",
    expiry_date: "",
    notes: "",
  });
  const [file, setFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    if (!currentOrgId) { setCertificates([]); return; }
    const { data, error } = await supabase
      .from("verification_certificates")
      .select("*")
      .eq("organization_id", currentOrgId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    setLoadError(!!error);
    setCertificates(data ?? []);
  }, [currentOrgId]);

  useEffect(() => { load(); }, [load]);

  const handleUpload = async () => {
    if (!file) { toast({ title: "Selecione um arquivo", variant: "destructive" }); return; }
    if (!currentOrgId) { toast({ title: "Selecione uma empresa", variant: "destructive" }); return; }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const problem = !ALLOWED_TYPES[ext] ? "Use um arquivo PDF, JPG, PNG ou WebP."
      : file.size > MAX_BYTES ? "O arquivo passa de 20 MB."
      : form.issue_date && form.expiry_date && form.expiry_date < form.issue_date ? "A validade não pode ser anterior à emissão." : null;
    if (problem) { toast({ title: "Certificado não enviado", description: problem, variant: "destructive" }); return; }
    setUploading(true);
    try {
      const path = `${currentOrgId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage.from("certificates").upload(path, file, { contentType: ALLOWED_TYPES[ext] });
      if (uploadErr) throw uploadErr;

      const { error: dbErr } = await supabase.from("verification_certificates").insert({
        organization_id: currentOrgId,
        file_name: file.name,
        file_path: path,
        certificate_type: form.certificate_type,
        issuing_body: form.issuing_body,
        issue_date: form.issue_date || null,
        expiry_date: form.expiry_date || null,
        notes: form.notes,
      });
      if (dbErr) throw dbErr;

      toast({ title: "Certificado enviado com sucesso" });
      setShowForm(false);
      setFile(null);
      setForm({ certificate_type: "iso_14064", issuing_body: "", issue_date: "", expiry_date: "", notes: "" });
      load();
      onChange?.();
    } catch (err) {
      console.error("Certificate upload:", err);
      toast({ title: "Não foi possível enviar o certificado", description: "Confira sua permissão e sua conexão e tente novamente.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (cert: Certificate) => {
    // Cancelamento lógico: o arquivo e o registro são preservados para auditoria.
    const { data, error } = await supabase.from("verification_certificates").update(await cancelStamp()).eq("id", cert.id).select("id");
    if (error || !data.length) { toast({ title: "Erro ao cancelar certificado", variant: "destructive" }); return; }
    toast({ title: "Certificado cancelado", description: "O registro permanece no histórico de auditoria." });
    load();
    onChange?.();
  };

  const handleDownload = async (cert: Certificate) => {
    // A aba precisa ser aberta no clique; depois da espera o navegador a bloquearia.
    const tab = window.open("", "_blank");
    const { data, error } = await supabase.storage.from("certificates").createSignedUrl(cert.file_path, 300);
    if (error || !data?.signedUrl) {
      tab?.close();
      toast({ title: "Não foi possível abrir o arquivo", variant: "destructive" });
      return;
    }
    if (tab) { tab.opener = null; tab.location.href = data.signedUrl; }
    else window.location.assign(data.signedUrl);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-emerald-600" />
            <div>
              <CardTitle className="text-sm">Certificados de Verificação Externa</CardTitle>
              <CardDescription className="text-xs">ISO 14064, verificação de terceira parte e outros</CardDescription>
            </div>
          </div>
          {canWrite && <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowForm(!showForm)}>
            <Plus className="h-3.5 w-3.5" />Adicionar
          </Button>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {showForm && (
          <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cert-type" className="text-xs">Tipo de Certificado</Label>
                <Select value={form.certificate_type} onValueChange={v => setForm(f => ({ ...f, certificate_type: v }))}>
                  <SelectTrigger id="cert-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(CERT_TYPES).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cert-body" className="text-xs">Órgão Emissor</Label>
                <Input id="cert-body"
                  placeholder="Ex: Bureau Veritas, SGS..."
                  value={form.issuing_body}
                  onChange={e => setForm(f => ({ ...f, issuing_body: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cert-issue" className="text-xs">Data de Emissão</Label>
                <Input id="cert-issue" type="date" value={form.issue_date} onChange={e => setForm(f => ({ ...f, issue_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cert-expiry" className="text-xs">Data de Validade</Label>
                <Input id="cert-expiry" type="date" value={form.expiry_date} onChange={e => setForm(f => ({ ...f, expiry_date: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cert-notes" className="text-xs">Observações</Label>
              <Textarea id="cert-notes"
                placeholder="Notas adicionais sobre o certificado..."
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cert-file" className="text-xs">Arquivo (PDF, imagem)</Label>
              <Input id="cert-file"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={e => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button size="sm" onClick={handleUpload} disabled={uploading} className="gap-1">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? "Enviando..." : "Enviar"}
              </Button>
            </div>
          </div>
        )}

        {loadError && <p role="alert" className="text-xs text-destructive text-center py-4">Não foi possível carregar os certificados. Recarregue a página.</p>}
        {certificates.length === 0 && !showForm && !loadError && (
          <p className="text-xs text-muted-foreground text-center py-4">
            Nenhum certificado cadastrado. Adicione certificados de verificação externa para fortalecer sua submissão EcoVadis.
          </p>
        )}

        {certificates.map(cert => (
          <div key={cert.id} className="flex items-start gap-3 p-3 border rounded-lg">
            <FileText className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium truncate">{cert.file_name}</span>
                <Badge variant="secondary" className="text-[10px]">
                  {CERT_TYPES[cert.certificate_type] || cert.certificate_type}
                </Badge>
                {isExpiredOn(cert.expiry_date) && (
                  <Badge variant="destructive" className="text-[10px]">Expirado</Badge>
                )}
              </div>
              {cert.issuing_body && (
                <p className="text-xs text-muted-foreground">Emissor: {cert.issuing_body}</p>
              )}
              <div className="flex gap-3 text-[10px] text-muted-foreground">
                {cert.issue_date && <span>Emissão: {formatDateOnly(cert.issue_date)}</span>}
                {cert.expiry_date && <span>Validade: {formatDateOnly(cert.expiry_date)}</span>}
              </div>
              {cert.notes && <p className="text-xs text-muted-foreground italic">{cert.notes}</p>}
            </div>
            <div className="flex gap-1 shrink-0">
              <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Abrir ${cert.file_name}`} onClick={() => handleDownload(cert)}>
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
              {canWrite && <ConfirmDelete name={cert.file_name} onConfirm={() => handleDelete(cert)} />}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
