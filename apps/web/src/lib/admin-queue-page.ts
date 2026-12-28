import { LOCALE_COOKIE, SIMPLIFIED_CHINESE_LOCALE } from "@asobeast/shared";
import type { NextRequest } from "next/server";
import { interfaceLocale } from "@/i18n/interface-locale";
import chinese from "../../messages/zh-CN/admin.json";

const BOARD_CONFIG =
  /(<script id="__UI_CONFIG__" type="application\/json">)([^<]+)<\/script>/;
const PAGE_PATHS = new Set(["", "queue", "metrics-history", "job-schedulers"]);

export async function queuePageResponse(
  request: NextRequest,
  response: Response,
  path: string[] = [],
) {
  if (
    request.method !== "GET" ||
    !PAGE_PATHS.has(path[0] ?? "") ||
    response.status !== 200 ||
    request.headers.has("authorization") ||
    !response.headers.get("content-type")?.startsWith("text/html") ||
    interfaceLocale(request.cookies.get(LOCALE_COOKIE)?.value) !==
      SIMPLIFIED_CHINESE_LOCALE
  )
    return response;

  const page = await response.text();
  return new Response(localizedBoard(page), response);
}

function localizedBoard(page: string) {
  const match = BOARD_CONFIG.exec(page);
  if (!match) return page;
  let config: unknown;
  try {
    config = JSON.parse(match[2]);
  } catch {
    return page;
  }
  if (
    !config ||
    typeof config !== "object" ||
    !("boardTitle" in config) ||
    config.boardTitle !== "Bull Dashboard"
  )
    return page;
  const { title, loading } = chinese.queue;
  const options = JSON.stringify({
    ...config,
    boardTitle: title,
    locale: { lng: SIMPLIFIED_CHINESE_LOCALE },
  }).replaceAll("<", "\\u003c");
  return page
    .replace(match[0], () => `${match[1]}${options}</script>`)
    .replace('<html lang="en"', `<html lang="${SIMPLIFIED_CHINESE_LOCALE}"`)
    .replace(
      "<title>Bull Dashboard</title>",
      () => `<title>${title.replaceAll("<", "&lt;")}</title>`,
    )
    .replace(
      />\s*Loading\s*<\/div>/,
      () => `>${loading.replaceAll("<", "&lt;")}</div>`,
    );
}
