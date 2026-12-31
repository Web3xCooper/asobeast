import { FIRST_RELEASES } from "./first-releases";
import { LATER_RELEASES } from "./later-releases";
import type { Release } from "./release-notes";

export const UPSTREAM_RELEASES: readonly Release[] = [
  ...LATER_RELEASES,
  ...FIRST_RELEASES,
];

export const OPEN_SOURCE_RELEASES: readonly Release[] = [
  {
    version: "0.0.3",
    date: "2026-12-31",
    title: "Clearer refreshes and faster keyword reads",
    summary:
      "AppTweak refreshes explain every result and charge, sign-in links lead to legal documents, and keyword pages use fewer database queries.",
    changes: [
      {
        kind: "new",
        title: "Legal links on the sign-in page",
        text: "Open the Terms of Service and Privacy Policy from the sign-in page in English or Simplified Chinese.",
      },
      {
        kind: "fixed",
        title: "Know what each AppTweak refresh changed",
        text: "Each attempt shows its result, failure reason and reported charge. Usable data is kept, and an uncertain charge stays recorded for reconciliation.",
      },
      {
        kind: "improved",
        title: "Faster keyword comparisons and rankings",
        text: "Keyword comparison, discovery and ranking screens now read the database more efficiently, and scheduled performance checks stay within their budgets.",
      },
      {
        kind: "improved",
        title: "More secure and reliable dependencies",
        text: "Production packages, Stripe's API version, email delivery and grid layout components are up to date, including better handling of older email addresses with hidden characters.",
      },
    ],
  },
  {
    version: "0.0.2",
    date: "2026-12-30",
    title: "More reliable loading and downloads",
    summary:
      "ASO Sage loads more reliably in Safari, fits more comfortably on narrow screens and gives exports consistent names.",
    changes: [
      {
        kind: "fixed",
        title: "Steadier first loads and market switches",
        text: "In Safari, the sidebar stays consistent as the page loads. Switching markets keeps the previous overview visible until the new numbers arrive.",
      },
      {
        kind: "fixed",
        title: "AppTweak controls fit on narrow screens",
        text: "AppTweak controls wrap at the top of the page so you can use them without scrolling sideways.",
      },
      {
        kind: "fixed",
        title: "Consistent filenames for downloads",
        text: "Ranking image and share card filenames begin with asosage- across browsers.",
      },
      {
        kind: "fixed",
        title: "Clearer dates and menu text",
        text: "Snooze options and queue dates have the correct spacing, and the audit shows when the analysis ran in your language and time zone.",
      },
      {
        kind: "fixed",
        title: "Automated checks run again",
        text: "GitHub checks for the API, browsers and documentation now reflect current ASO Sage behavior.",
      },
    ],
  },
  {
    version: "0.0.1",
    date: "2026-12-30",
    title: "ASO Sage starts its open-source release line",
    summary:
      "ASO Sage is now an independent AGPL-3.0-only fork of AsoBeast, with its own documentation, Chinese operations guide and visible source-code link.",
    changes: [
      {
        kind: "new",
        title: "Open-source first release",
        text: "The 0.0.1 source tree is published under AGPL-3.0-only, with upstream attribution, modification notes and matching source links.",
      },
      {
        kind: "new",
        title: "Chinese operations manual",
        text: "The bilingual documentation now includes the Chinese operations manual and deployment guidance for self-hosted teams.",
      },
      {
        kind: "improved",
        title: "A complete ASO Sage brand system",
        text: "New vector logos, application icons, social images and email branding replace the upstream visual identity.",
      },
      {
        kind: "improved",
        title: "Reporting, imports and workspace administration",
        text: "This release includes Reporting Studio, AppTweak and CSV imports, ZIP report export, workspace branding and bulk admin actions developed after the upstream baseline.",
      },
    ],
  },
];

export const RELEASES: readonly Release[] = [
  ...OPEN_SOURCE_RELEASES,
  ...UPSTREAM_RELEASES,
];
