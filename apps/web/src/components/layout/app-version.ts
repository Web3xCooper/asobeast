import { version as packagedVersion } from "../../../package.json";

export const RELEASES_URL = "https://github.com/Web3xCooper/ASOSage/releases";
const SOURCE_TREE_URL = "https://github.com/Web3xCooper/ASOSage/tree";

export function appVersion(): string | null {
  return process.env.NEXT_PUBLIC_APP_VERSION || null;
}

export function appVersionLabel(): string | null {
  const version = appVersion();
  return version ? `v${version}` : null;
}

export function releaseNotesUrl(label: string): string {
  return `${RELEASES_URL}/tag/${label}`;
}

export function sourceCodeUrl(version: string | null): string {
  return `${SOURCE_TREE_URL}/v${version?.replace(/^v/, "") ?? packagedVersion}`;
}
