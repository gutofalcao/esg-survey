import LegalDocument from "@/components/LegalDocument";
import { termsSections } from "@/data/legalDocuments";

export default function Terms() {
  return <LegalDocument title="Termos de Uso" sections={termsSections} other={{ to: "/privacidade", label: "Política de Privacidade" }} />;
}
