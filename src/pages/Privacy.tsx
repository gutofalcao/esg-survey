import LegalDocument from "@/components/LegalDocument";
import { privacySections } from "@/data/legalDocuments";

export default function Privacy() {
  return <LegalDocument title="Política de Privacidade" sections={privacySections} other={{ to: "/termos", label: "Termos de Uso" }} />;
}
