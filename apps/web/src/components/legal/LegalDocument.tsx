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
  const docs = `https://docs.asosage.com${chinese ? "/zh-Hans" : ""}`;
  const resources = [
    [
      `${docs}/legal/data-retention`,
      chinese ? "数据导出、删除和保留" : "Data export, deletion and retention",
    ],
    [
      "https://github.com/Web3xCooper/ASOSage/blob/main/SECURITY.md",
      chinese ? "安全政策" : "Security policy",
    ],
    ["https://link.com/terms", chinese ? "Link 条款" : "Link terms"],
    [
      "https://link.com/privacy",
      chinese ? "Link 隐私政策" : "Link privacy policy",
    ],
    ...(kind === "terms"
      ? [
          [
            `${docs}/legal/pricing`,
            chinese ? "定价与限额" : "Pricing and limits",
          ],
          [
            `${docs}/api-reference/rate-limits`,
            chinese ? "速率限制" : "Rate limits",
          ],
          [
            `${docs}/security/store-credentials`,
            chinese ? "商店后台凭据" : "Store credentials",
          ],
          [
            `${docs}/legal/data-collection`,
            chinese ? "数据采集" : "Data collection",
          ],
          ["https://link.com", chinese ? "Link 账户" : "Link account"],
          [
            "https://support.link.com/topics/sold-through-link",
            chinese ? "Link 支持" : "Link support",
          ],
          [
            "https://support.link.com/questions/sold-through-link-refunds",
            chinese ? "Link 退款政策" : "Link refund policy",
          ],
          [
            "https://github.com/Web3xCooper/ASOSage/blob/main/LICENSE",
            chinese ? "开源许可证" : "Open-source licence",
          ],
        ]
      : []),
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
            : "Draft for review; not yet in effect."}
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
        <a href={`mailto:${SUPPORT_EMAIL}`} className={LINK_STYLE}>
          {SUPPORT_EMAIL}
        </a>
        <ul className="list-disc space-y-1 pl-6">
          {resources.map(([href, label]) => (
            <li key={href}>
              <a href={href} className={LINK_STYLE}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </article>
  );
}
