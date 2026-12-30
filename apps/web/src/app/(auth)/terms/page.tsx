import { LegalDocument, legalMetadata } from "@/components/legal/LegalDocument";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return legalMetadata("terms");
}

export default function TermsPage() {
  return <LegalDocument kind="terms" />;
}
