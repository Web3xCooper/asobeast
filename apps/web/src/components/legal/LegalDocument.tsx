import { SIMPLIFIED_CHINESE_LOCALE, SUPPORT_EMAIL } from "@asobeast/shared";
import Link from "next/link";
import { getLocale } from "next-intl/server";
import privacyEnglish from "@/lib/legal-content/privacy.en";
import privacyChinese from "@/lib/legal-content/privacy.zh-Hans";
import termsEnglish from "@/lib/legal-content/terms.en";
import termsChinese from "@/lib/legal-content/terms.zh-Hans";
import { PRIVACY_POLICY_URL, TERMS_OF_SERVICE_URL } from "@/lib/legal";

const documents = {
  terms: { en: termsEnglish, zh: termsChinese },
  privacy: { en: privacyEnglish, zh: privacyChinese },
};

type DocumentKind = keyof typeof documents;

async function documentLocale() {
  return (await getLocale()) === SIMPLIFIED_CHINESE_LOCALE ? "zh" : "en";
}

export async function legalMetadata(kind: DocumentKind) {
  return {
    title: documents[kind][await documentLocale()].title,
    robots: { index: false, follow: false },
  };
}

const LINK_STYLE = "link-underline hover:text-foreground";

export async function LegalDocument({ kind }: { kind: DocumentKind }) {
  const locale = await documentLocale();
  const { title, sections } = documents[kind][locale];
  const other = kind === "terms" ? "privacy" : "terms";
  const chinese = locale === "zh";
  const operator =
    process.env.ASOBEAST_LEGAL_OPERATOR_NAME?.trim() ||
    (chinese ? "[运营者未配置]" : "[Operator not configured]");
  const contact =
    process.env.ASOBEAST_LEGAL_CONTACT_EMAIL?.trim() || SUPPORT_EMAIL;
  const effectiveDate =
    process.env.ASOBEAST_LEGAL_EFFECTIVE_DATE?.trim() ||
    (chinese ? "[生效日期未配置]" : "[Effective date not configured]");
  const details =
    kind === "terms"
      ? [
          [
            chinese ? "适用法律" : "Governing law",
            process.env.ASOBEAST_LEGAL_GOVERNING_LAW?.trim() ||
              (chinese ? "[适用法律未配置]" : "[Governing law not configured]"),
          ],
          [
            chinese ? "管辖法院" : "Jurisdiction",
            process.env.ASOBEAST_LEGAL_JURISDICTION?.trim() ||
              (chinese ? "[管辖法院未配置]" : "[Jurisdiction not configured]"),
          ],
        ]
      : [
          [
            chinese ? "数据保护监管机构" : "Data protection authority",
            process.env.ASOBEAST_LEGAL_DPA?.trim() ||
              (chinese
                ? "[数据保护监管机构未配置]"
                : "[Data protection authority not configured]"),
          ],
        ];

  return (
    <article
      lang={chinese ? SIMPLIFIED_CHINESE_LOCALE : "en"}
      className="w-full max-w-3xl space-y-8 self-start rounded-lg border bg-card p-6 text-card-foreground sm:p-8"
    >
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-muted-foreground">
          {chinese
            ? "审核草稿，尚未生效。"
            : "Draft for review. Not yet in effect."}
        </p>
        <Link
          href={other === "terms" ? TERMS_OF_SERVICE_URL : PRIVACY_POLICY_URL}
          className={LINK_STYLE}
        >
          {documents[other][locale].title}
        </Link>
      </header>
      {sections.map(({ heading, paragraphs }) => (
        <section key={heading} className="space-y-2">
          <h2 className="text-lg font-semibold">{heading}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className="leading-relaxed">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <footer className="space-y-3 border-t pt-4">
        <h2 className="text-lg font-semibold">
          {chinese ? "联系与参考" : "Contact and references"}
        </h2>
        <dl className="space-y-2">
          {[
            [chinese ? "运营者" : "Operator", operator],
            [chinese ? "生效日期" : "Effective date", effectiveDate],
            ...details,
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="font-medium">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt className="font-medium">
              {chinese ? "联系邮箱" : "Contact email"}
            </dt>
            <dd>
              <a href={`mailto:${contact}`} className={LINK_STYLE}>
                {contact}
              </a>
            </dd>
          </div>
        </dl>
        <a href="https://github.com/Web3xCooper/ASOSage" className={LINK_STYLE}>
          {chinese ? "ASO Sage 源代码" : "ASO Sage source code"}
        </a>
      </footer>
    </article>
  );
}
