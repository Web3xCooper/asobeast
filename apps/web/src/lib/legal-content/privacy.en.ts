export default {
  title: "Privacy Policy",
  sections: [
    {
      heading: "Scope and key commitments",
      paragraphs: [
        "Effective date: 【待 Jett 确认：隐私政策生效日期】",
        "This policy covers asosage.com, docs.asosage.com, the hosted ASO Sage app, its REST API and MCP server, service emails, and messages you send us. It does not cover self-hosted installations. We do not sell or rent personal data, use it for advertising or use one customer’s keywords to serve another. We do not use advertising SDKs, tracking pixels or advertising cookies. No solely automated decision has legal or similarly significant effects.",
      ],
    },
    {
      heading: "1. Controller and contact",
      paragraphs: [
        "ASO Sage operates the service and acts as controller. Controller’s legal name: 【待 Jett 确认：数据控制者法定名称】. Place of establishment: 【待 Jett 确认：数据控制者设立地】. Use the email at the end for personal-data requests. We have not appointed a data protection officer because GDPR Article 37 does not require one.",
      ],
    },
    {
      heading: "2. What we collect",
      paragraphs: [
        "Website and docs: With consent, Google Analytics receives viewed pages, trial-link clicks, referral and campaign details, approximate location derived from IP, device, browser and language. The hosted app does not use Google Analytics. Mintlify collects documentation page views and searches. IP address, browser and requested page are used for hosting, delivery and security. Free tools send relevant app IDs, keywords and countries directly from the browser to Apple’s iTunes Search API; the keyword field checker sends nothing. Our servers do not receive those inputs, and consented analytics get only aggregate completion and scoring counts, not the inputs.",
        "Accounts: We collect email and a password hash, not the password itself; optional display name, signup language, time zone and clock format; and invited teammates’ names and emails. Email and password are required, with payment and billing information needed for trial or paid plans.",
        "Workspaces: We hold store URLs and app identifiers, competitors, groups, folders, followed charts, tracked keywords and markets, imported keyword files, notes, alert settings and destination details (email recipients, webhook URLs and chat destinations), pasted or imported iOS keyword fields, review-reply drafts and final replies, reply guidelines, and personal API tokens as hashes only.",
        "Console connections: When enabled by the workspace owner, we store key identifiers and fingerprints and encrypted private keys or Google sign-in tokens. We fetch aggregate metrics such as impressions, downloads and conversion, import keyword fields if enabled, read featuring nominations, in-app events and promotional text for audits, and publish confirmed review replies. Aggregate reports do not identify individuals. Disconnecting deletes the key.",
        "Derived and public data: We produce rankings, search results, listing snapshots, category ranks, chart positions, You Might Also Like lists, public reviews, audits, keyword inspections, scores and recommendations. Most come from public Apple and Google store pages; funnel data and other console reads are exceptions. Public information about others may include reviewers’ public nicknames, ratings, text, dates and storefronts and developers’ public names, websites and support addresses. It is held for workspaces tracking the app, not displayed to unrelated parties. People concerned may object or request removal.",
        "Billing: We hold plan and subscription status, billing name, email, address, optional tax ID and order details. Card details are entered in Link/Stripe hosted payment surfaces and never reach our servers. Stripe supplies a non-reversible card fingerprint for trial eligibility.",
        "Logs, AI and support: Server logs record IP, request URL and query, workspace and correlation IDs, timing and sometimes email; secrets are removed first. Sentry receives sanitized errors. We record AI feature, app, time, model and token count, not the prompt or response in that record. Trial records contain keyed hashes of email and card fingerprint rather than originals and are not linked to an account. Staff access records identify the operator, action and reason. Support messages and responses are held as needed.",
      ],
    },
    {
      heading: "3. Legal bases",
      paragraphs: [
        "Contract: Sign-up, account security, daily tracking, alerts, console linking and reporting, confirmed reply publishing, subscription management, service emails, AI allowance counts and messages needed to provide the service.",
        "Legal obligation: Tax, accounting and lawful requests. Consent: Website analytics and product news; you can withdraw consent.",
        "Legitimate interests: Error monitoring, logs, abuse and trial-abuse prevention, workspace access logs, public reviews and listings for customer market and feedback work, accountability, security and responding to messages. Legal claims may be handled under a legal obligation or legitimate interests.",
      ],
    },
    {
      heading: "4. Cookies and browser storage",
      paragraphs: [
        "The asobeast_session cookie is strictly necessary for sign-in and lasts seven days. Preference storage includes sidebar state, collapsed sections, seen alerts, time zone and clock; cookies last up to a year and browser entries remain until cleared.",
        "The asobeast-cookie-consent entry remembers the consent choice for 180 days. Google Analytics cookies _ga and _ga_* are set only after consent and last up to two years. Stripe and Link may set cookies on payment pages and link.com for security, fraud prevention and optional faster payment.",
        "Strictly necessary and preference storage does not require consent under 【待 Jett 确认：Cookie 同意豁免的适用法律及条文】. The banner reappears after 180 days. Rejecting removes Google Analytics cookies.",
      ],
    },
    {
      heading: "5. Who receives data",
      paragraphs: [
        "Cloudflare hosts the website, application, database and queue, sends email and stores encrypted offsite backups. It can receive service data, request and IP data, recipients and email bodies, and encrypted archives. Mintlify hosts the docs and sees technical request and usage data.",
        "Google Analytics receives consented marketing-site pages, events, device and browser details and approximate location; GA4 does not log or store IP addresses. Sentry (Functional Software, Inc.) receives error type, message, stack, workspace and correlation IDs and masked path, not account details, cookies, headers, query or body.",
        "Webshare proxies Apple and Google store requests and sees requests, keyword phrases and storefronts but not account data. OpenAI receives selected listing metadata, icons, screenshots, keywords, competitor information, review text and ratings, guidelines or previous replies only when optional AI functions are invoked. Console keys are never sent. OpenAI API terms exclude these requests from model training.",
        "Apple and Google receive console API calls under their own terms; published replies appear publicly under the developer’s name. Customer-configured webhook destinations such as Slack, Discord, Microsoft Teams, Telegram and Google Chat receive alert reports with app names, icons, keywords and review text.",
        "Sold through Link, LLC, a Stripe affiliate, acts as merchant of record. Link and Stripe independently control payment, tax, receipts, invoices, the billing portal, payment support, refunds and disputes. They receive name, email, billing address, tax ID, payment and order details. We pass email and workspace ID and receive order details and card fingerprint.",
        "We may also disclose data when legally required, to protect rights or safety, or to a buyer in a business sale subject to continued application of this policy.",
      ],
    },
    {
      heading: "6. International transfers",
      paragraphs: [
        "Our transfer origin is 【待 Jett 确认：国际数据传输的运营方所在地区】. Cloudflare, Google, Mintlify, Sentry, Webshare and OpenAI may process data in the US or elsewhere outside the EEA. Where the GDPR applies, transfers rely on the EU–US Data Privacy Framework for certified participants, European Commission Standard Contractual Clauses or other GDPR Chapter V safeguards. Copies are available on request. Stripe and Link may process payments in the EU and US using their own safeguards.",
      ],
    },
    {
      heading: "7. Retention",
      paragraphs: [
        "Accounts and workspaces, including funnel figures: while the account exists, then through deletion; raw store report files: 35 days.",
        "Keyword and category ranks, chart positions and You Might Also Like lists: 365 days. Keyword inspections, including their search results and suggestions: 180 days. Other search results: 90 days for the top 10 and 30 days below.",
        "Listing snapshots and closed Action Center items: 180 days, except the latest snapshot per app and market is always kept. Reviews, listing changes and audit scores: while the app is tracked.",
        "Alert and server logs: 30 days. App billing events and error reports: up to 90 days. AI usage records: 400 days, always including the current month for allowances. Google Analytics: up to 14 months. Encrypted backups: 56 days.",
        "Trial hashes, staff access logs and departure records without name, email or workspace ID: indefinitely. Receipts, invoices and accounting records: ordinarily five years after the year concerned under 【待 Jett 确认：税务与会计记录适用法域】 tax law. Link also retains merchant-of-record records. Support correspondence is kept as long as needed to resolve and follow up on the request.",
      ],
    },
    {
      heading: "8. Export and deletion",
      paragraphs: [
        "Export workspace data as CSV, JSON or API archive, even after paid access ends or during pending deletion. Export excludes credentials, account recovery state, raw store files, stored billing events, staff logs and shared searches, charts or You Might Also Like data. You can request those personal data separately.",
        "The owner requests deletion in Settings. After a seven-day cancellation window we delete the workspace and contents, delete the Stripe customer and cancel subscriptions. Encrypted backups can contain deleted data for up to 56 days. Stripe and Link keep payment records as legally required; request receipts and invoices from Link where appropriate.",
        "Shared keyword phrases are not deleted, and chart captures and related lists can remain for up to 365 days. Unlinked billing events remain up to 90 days. Trial records, staff access logs and anonymous departure records remain. The latter include creation, request and erasure dates, stage, plan, size, payment status and selected departure reason.",
      ],
    },
    {
      heading: "9. Your rights",
      paragraphs: [
        "Under GDPR and comparable laws, you may request access, correction, deletion, restriction and portability, object or withdraw consent. Use the controls in the app or contact us. We respond within one month, extendable by two months for complex requests, and may verify identity.",
        "Our lead supervisory authority is 【待 Jett 确认：数据保护主管机关名称】, 【待 Jett 确认：数据保护主管机关地址和官网】. You may also complain to the competent authority where you live or work. For US residents, we do not sell or share personal information as defined by CCPA or similar laws, engage in cross-context behavioral advertising or infer characteristics about you.",
      ],
    },
    {
      heading: "10. Security",
      paragraphs: [
        "We hash passwords with Argon2 and store only API token hashes. Store-console keys are encrypted with AES-256-GCM, connections are encrypted in transit, and backups are encrypted before leaving the server environment. Production access is limited and staff support access through admin tools is logged. When a breach risks your rights, we notify the supervisory authority within 72 hours and notify affected people without undue delay where required. Report vulnerabilities under the repository security policy.",
      ],
    },
    {
      heading: "11. Children",
      paragraphs: [
        "The service is intended for professionals aged 18 or older. We do not knowingly collect children’s data. Contact us if you believe a child has provided data so we can delete it.",
      ],
    },
    {
      heading: "12. Self-hosting and policy changes",
      paragraphs: [
        "Self-hosted AGPL-3.0 copies send no telemetry and do not contact our service. Outbound integrations are off until configured. If you self-host you control your data; this policy applies only to ASO Sage-operated services. We post changes here and update the date; we notify you by email or in-app before material changes take effect.",
      ],
    },
  ],
};
