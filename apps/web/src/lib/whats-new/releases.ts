import { FIRST_RELEASES } from "./first-releases";
import { LATER_RELEASES } from "./later-releases";
import type { Release } from "./release-notes";

export const UPSTREAM_RELEASES: readonly Release[] = [
  ...LATER_RELEASES,
  ...FIRST_RELEASES,
];

export const OPEN_SOURCE_RELEASES: readonly Release[] = [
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
