export default {
  title: "Privacy Policy",
  sections: [
    {
      heading: "1. Scope",
      paragraphs: [
        "This policy covers the ASO Sage hosted application, its API and MCP access, the project website, documentation and support correspondence. If you self-host ASO Sage, you control the data in your installation and choose which integrations to enable.",
      ],
    },
    {
      heading: "2. Data we process and why",
      paragraphs: [
        "We process account emails, password hashes, profile and language preferences, and workspace membership to operate accounts and control access. Workspace data may include apps, markets, keywords, competitors, settings, notes, alerts, review drafts and public store results such as listings, rankings and reviews. We use this data to provide the features you request. Public reviews can include the name and text the reviewer published.",
        "We process request and operational logs for reliability and security. These may contain IP addresses, requested routes, timing and request or workspace identifiers. If you contact support, we process your email and message to respond. Personal API tokens are stored as hashes, and connected store credentials and AppTweak tokens are stored encrypted.",
      ],
    },
    {
      heading: "3. Always-used infrastructure and data sources",
      paragraphs: [
        "Railway hosts the application, PostgreSQL database and Redis queue and cache. It processes application traffic and operates the infrastructure holding application and job data. Cloudflare provides DNS and forwards incoming support mail through Email Routing. It processes DNS requests and the messages sent to the support address.",
        "Apple App Store and Google Play are core public data sources. Routine collection and requests such as import and tracking send the app identifiers, keywords and storefronts needed for those requests. When the documentation site is available, its hosting provider handles page requests and associated connection information. Its provider has yet to be selected.",
      ],
    },
    {
      heading: "4. Third parties used only when enabled",
      paragraphs: [
        "SMTP is used only when a relay and sender are configured and a feature sends mail. The relay receives recipients and message content. Cloudflare Email Routing handles incoming support mail separately.",
        "AppTweak receives your connected token and requested app, keyword or market data when you connect it and use its features or enable refreshes. App Store Connect and Google Play Console receive authorized requests when you connect a store account and use reports, supported imports or confirmed review replies. Google OAuth is used for the optional Play Console sign-in flow when the integration is configured and available to the workspace. It authorizes access to Play reports and is separate from signing in to ASO Sage.",
        "OpenAI, OpenRouter or another configured OpenAI-compatible provider receives the inputs needed for enabled AI features when they run. Depending on the feature, those inputs may include app metadata, screenshots, keywords, reviews, draft text or translation text.",
        "Sentry receives scrubbed diagnostics only when reporting is configured and enabled. For the web application this requires production mode and a configured DSN. API reporting also requires its own DSN and an additional server-side enablement condition, which is off for the free service.",
        "If Webshare is selected and configured, it can carry eligible store requests and receive store query data. If a store status feed is configured, its provider receives periodic requests for public status information. If you configure and enable alerts to a webhook, its destination receives the alert data. Destinations can include Slack, Discord, Microsoft Teams, Telegram, Google Chat or another endpoint you choose.",
      ],
    },
    {
      heading: "5. Cookies and browser storage",
      paragraphs: [
        "The asobeast_session cookie keeps you signed in. The asobeast_locale cookie remembers your language. The asobeast_tz and asobeast_clock cookies remember your time zone and clock format. The sidebar_state and asobeast_collapsed cookies keep layout preferences. The asobeast_alerts_seen cookie records which alerts you have seen.",
        "Local browser storage can retain theme and other interface preferences, as well as listing drafts saved in the browser. You can clear this storage through your browser. Clearing session or preference cookies can sign you out or reset preferences.",
      ],
    },
    {
      heading: "6. Retention, export and deletion",
      paragraphs: [
        "Retention varies by data type and the deployed retention settings. The service prunes supported historical records on a schedule. Workspace owners can request deletion in settings and can cancel the request during the configured waiting period. Available export tools cover workspace data, with credentials and internal operational records excluded. Shared public store data may remain after workspace deletion, and existing backups or provider records may expire on their own schedules.",
      ],
    },
    {
      heading: "7. Processing regions and privacy requests",
      paragraphs: [
        "Hosting and optional providers may process information in the regions where they operate, including outside your country. The exact regions depend on the deployed services and the integrations you use. You can contact the operator about your information or to exercise rights available under applicable law, including access, correction or deletion where applicable. This page will reflect changes to how the service processes data.",
      ],
    },
  ],
};
