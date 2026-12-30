import { LegalDocument, legalMetadata } from "@/components/legal/LegalDocument";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return legalMetadata("privacy");
}

export default function PrivacyPage() {
  return <LegalDocument kind="privacy" />;
}
