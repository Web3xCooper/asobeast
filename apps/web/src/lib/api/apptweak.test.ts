import { QueryClient, QueryObserver } from "@tanstack/react-query";
import type { AppTweakFetchResponse } from "@asobeast/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appTweakRefreshOptions } from "@/lib/queries";
import { appTweakApi } from "./apptweak";

const queued: AppTweakFetchResponse = {
  refreshId: "refresh / 1",
  status: "queued",
  estimatedCredits: "1",
  reservedCredits: "1",
  actualCredits: null,
  cacheHitCount: 0,
  snapshotIds: [],
  errorCode: null,
};
const done: AppTweakFetchResponse = {
  ...queued,
  status: "completed",
  reservedCredits: "0",
  actualCredits: "1",
  snapshotIds: ["snapshot"],
};

function mockFetch(response: unknown) {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => Response.json(response));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

afterEach(() => vi.unstubAllGlobals());

describe("AppTweak API", () => {
  it("separates the free quote from the one explicit execution and encodes its local status path", async () => {
    const fetcher = mockFetch(done);
    await appTweakApi.estimate({
      targets: [
        {
          appId: "app",
          market: {
            country: "us",
            language: "en",
            store: "APP_STORE",
            device: "iphone",
          },
        },
      ],
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toMatch(
      /\/integrations\/apptweak\/fetch\/estimate$/,
    );
    await appTweakApi.fetch({
      estimateId: "quote",
      confirmCredits: true,
      confirmedCredits: "1",
    });
    expect(fetcher.mock.calls[1]?.[0]).toMatch(
      /\/integrations\/apptweak\/fetch$/,
    );
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
      estimateId: "quote",
      confirmCredits: true,
      confirmedCredits: "1",
    });
    await appTweakApi.refresh(queued.refreshId);
    expect(fetcher.mock.calls[2]?.[0]).toMatch(/\/fetch\/refresh%20%2F%201$/);
    expect(fetcher.mock.calls[2]?.[1]?.method).toBe("GET");
  });

  it("rechecks a refresh by encoded ID without submitting a new paid request", async () => {
    const fetcher = mockFetch(done);
    await expect(appTweakApi.recheck(queued.refreshId)).resolves.toEqual(done);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toMatch(
      /\/fetch\/refresh%20%2F%201\/recheck$/,
    );
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      body: undefined,
    });
  });

  it("does not read a synchronous terminal task or refresh a completed query on mount", async () => {
    const fetcher = mockFetch(done);
    const client = new QueryClient();
    const terminal = new QueryObserver(client, appTweakRefreshOptions(done));
    const detach = terminal.subscribe(() => {});
    expect(terminal.getCurrentResult().data?.status).toBe("completed");
    expect(fetcher).not.toHaveBeenCalled();
    detach();
    client.clear();
  });

  it("reads a queued task locally and disables automatic status reads once the task settles", async () => {
    const fetcher = mockFetch(done);
    const client = new QueryClient();
    const options = appTweakRefreshOptions(queued);
    const observer = new QueryObserver(client, options);
    const detach = observer.subscribe(() => {});
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data?.status).toBe("completed"),
    );
    const query = observer.getCurrentQuery();
    expect(
      typeof options.refetchInterval === "function"
        ? options.refetchInterval(query)
        : options.refetchInterval,
    ).toBe(false);
    expect(
      typeof options.enabled === "function"
        ? options.enabled(query)
        : options.enabled,
    ).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    detach();
    client.clear();
  });
});
