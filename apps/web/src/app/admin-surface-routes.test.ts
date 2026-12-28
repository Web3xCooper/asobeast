import {
  LOCALE_COOKIE,
  SIMPLIFIED_CHINESE_LOCALE,
  SOURCE_LOCALE,
} from "@asobeast/shared";
import type { ApiErrorEnvelope } from "@asobeast/shared";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as docs from "@/app/docs/[[...path]]/route";
import * as docsJson from "@/app/docs-json/route";
import * as docsYaml from "@/app/docs-yaml/route";
import * as metrics from "@/app/metrics/route";
import * as queues from "@/app/admin/queues/[[...path]]/route";

type Handler = (
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) => Response | Promise<Response>;

const ANSWERED_LOCALLY = ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as const;
const FORWARDED_BY_QUEUES = ["POST", "PUT", "PATCH", "DELETE"] as const;

const READ_ONLY_SURFACES: [string, Record<string, unknown>][] = [
  ["/docs", docs],
  ["/docs/swagger-ui.css", docs],
  ["/docs-json", docsJson],
  ["/docs-yaml", docsYaml],
  ["/metrics", metrics],
];

function call(module: Record<string, unknown>, method: string, path: string) {
  const handler = module[method] as Handler;
  return handler(
    new NextRequest(`http://web.local${path}?token=asob_x`, { method }),
    { params: Promise.resolve({}) },
  );
}

describe("the read only admin surfaces", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({})),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe.each(READ_ONLY_SURFACES)("%s", (path, module) => {
    it.each(ANSWERED_LOCALLY)(
      "answers %s with the not found envelope",
      async (method) => {
        const response = await call(module, method, path);

        expect(response.status).toBe(404);
        expect(response.headers.get("allow")).toBeNull();
        const envelope = (await response.json()) as ApiErrorEnvelope;
        expect(envelope.message).toBe(`Cannot ${method} ${path}`);
        expect(envelope.path).toBe(path);
        expect(fetch).not.toHaveBeenCalled();
      },
    );

    it("still forwards GET to the api", async () => {
      await call(module, "GET", path);

      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });
});

describe("the queue dashboard", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({})),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const page =
    '<html lang="en"><title>Bull Dashboard</title><script id="__UI_CONFIG__" type="application/json">{"boardTitle":"Bull Dashboard","hasHistoryProvider":false}</script><div>Loading</div></html>';

  async function dashboard(
    locale: string,
    status = 200,
    path: string[] = [],
    authorization?: string,
  ) {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(page, {
            status,
            headers: {
              "content-type": "text/html; charset=utf-8",
              "x-robots-tag": "noindex",
              "cache-control": "no-store",
            },
          }),
      ),
    );
    const headers = new Headers({ cookie: `${LOCALE_COOKIE}=${locale}` });
    if (authorization) headers.set("authorization", authorization);
    return queues.GET(
      new NextRequest("http://web.local/admin/queues", { headers }),
      { params: Promise.resolve({ path }) },
    );
  }

  it("uses Bull Board's own Chinese catalog for authorized HTML and preserves its configuration", async () => {
    const response = await dashboard(SIMPLIFIED_CHINESE_LOCALE);
    const html = await response.text();
    expect(html).toContain(`lang="${SIMPLIFIED_CHINESE_LOCALE}"`);
    expect(html).toContain("Bull 队列面板");
    expect(html).toContain("正在加载");
    expect(
      JSON.parse(
        html.split('type="application/json">')[1].split("</script>")[0],
      ),
    ).toEqual({
      boardTitle: "Bull 队列面板",
      locale: { lng: SIMPLIFIED_CHINESE_LOCALE },
      hasHistoryProvider: false,
    });
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("leaves the English board, gate refusals, tokens, API and assets alone", async () => {
    const refused = await dashboard(SIMPLIFIED_CHINESE_LOCALE, 404);
    expect(refused.status).toBe(404);
    expect(await refused.text()).toBe(page);
    for (const response of [
      await dashboard(SOURCE_LOCALE),
      await dashboard(SIMPLIFIED_CHINESE_LOCALE, 200, [], "Bearer asob_x"),
      await dashboard(SIMPLIFIED_CHINESE_LOCALE, 200, ["api"]),
      await dashboard(SIMPLIFIED_CHINESE_LOCALE, 200, ["static"]),
    ]) {
      expect(await response.text()).toBe(page);
    }
  });

  it.each(FORWARDED_BY_QUEUES)(
    "forwards %s to the api gate",
    async (method) => {
      await call(queues, method, "/admin/queues/api/queues/pause");

      expect(fetch).toHaveBeenCalledTimes(1);
    },
  );

  it("answers OPTIONS locally with not found", async () => {
    const response = await call(queues, "OPTIONS", "/admin/queues");

    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});
