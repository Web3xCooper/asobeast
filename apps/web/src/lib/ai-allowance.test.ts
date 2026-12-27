import { describe, expect, it } from "vitest";
import type { AiAllowanceDetail, AiCallUsage } from "@asobeast/shared";
import { ENGLISH } from "@/i18n/english";
import {
  aiAllowanceRefusal,
  aiAllowanceSpent,
  aiCallsLeftCopy,
  aiUsageNote,
} from "./ai-allowance";
import { formatMoment } from "./format";

const messages = ENGLISH.workspace.ai;
const RESETS = "2026-11-01T00:00:00.000Z";

const renewalAt = (resetsAt: string, zone = "UTC", trial = false): string =>
  (trial ? messages.renewalTrial : messages.renewal).replace(
    "<when></when>",
    formatMoment(resetsAt, zone, "12h"),
  );

function callsLeftEnglish(usage: AiCallUsage): string | null {
  const copy = aiCallsLeftCopy(usage);
  if (!copy) return null;
  if (copy.kind === "none") return messages.noCalls;
  if (copy.kind === "spent") {
    return messages.callsUsed.replace(
      "<when></when>",
      formatMoment(copy.resetsAt, "UTC", "12h"),
    );
  }
  return messages.callsLeft
    .replace("{remaining}", String(copy.remaining))
    .replace("{limit}", String(copy.limit));
}

function refusalEnglish(detail: AiAllowanceDetail): string {
  const copy = aiAllowanceRefusal(detail);
  if (copy.kind === "none") return messages.refusalNoCalls;
  return messages.refusal
    .replace("{limit}", String(copy.limit))
    .replace("{when}", formatMoment(copy.resetsAt, "UTC", "12h"));
}

function usageEnglish(usage: AiCallUsage, trialing = false) {
  const note = aiUsageNote(usage, trialing);
  return note ? renewalAt(note.resetsAt, "UTC", note.trial) : undefined;
}

describe("aiCallsLeftCopy", () => {
  it("counts the calls left this month", () => {
    expect(callsLeftEnglish({ used: 37, limit: 200, resetsAt: RESETS })).toBe(
      "163 of 200 AI calls left this month",
    );
  });

  it("says when spent calls renew", () => {
    expect(callsLeftEnglish({ used: 200, limit: 200, resetsAt: RESETS })).toBe(
      "AI calls used up. Renews Nov 1, 2026, 12:00 AM UTC",
    );
  });

  it("says a workspace includes none", () => {
    expect(callsLeftEnglish({ used: 0, limit: 0, resetsAt: RESETS })).toBe(
      "This workspace includes no AI calls",
    );
  });

  it("says nothing when unlimited", () => {
    expect(
      callsLeftEnglish({ used: 9_000, limit: null, resetsAt: RESETS }),
    ).toBeNull();
  });
});

describe("aiAllowanceSpent", () => {
  it.each([
    [{ used: 200, limit: 200, resetsAt: RESETS }, true],
    [{ used: 250, limit: 200, resetsAt: RESETS }, true],
    [{ used: 199, limit: 200, resetsAt: RESETS }, false],
    [{ used: 9_000, limit: null, resetsAt: RESETS }, false],
    [undefined, false],
  ])("reads %j as spent %s", (usage, spent) => {
    expect(aiAllowanceSpent(usage)).toBe(spent);
  });
});

describe("renewal copy", () => {
  it.each([
    ["UTC", "Renews Dec 1, 2026, 12:00 AM UTC"],
    ["America/Los_Angeles", "Renews Nov 30, 2026, 4:00 PM UTC-8"],
  ])("names the renewal moment in %s", (zone, text) => {
    expect(renewalAt("2026-12-01T00:00:00.000Z", zone)).toBe(text);
  });
});

describe("aiAllowanceRefusal", () => {
  it("explains a refusal from its allowance object", () => {
    expect(
      refusalEnglish({
        plan: "indie",
        limit: 200,
        used: 200,
        resetsAt: RESETS,
        upgradeTo: "ultimate",
      }),
    ).toBe(
      "This workspace has used the 200 AI calls its plan includes this month. Renews Nov 1, 2026, 12:00 AM UTC.",
    );
  });

  it("says AI is off for a zero allowance instead of a renewal", () => {
    expect(
      refusalEnglish({
        plan: "free",
        limit: 0,
        used: 4,
        resetsAt: RESETS,
        upgradeTo: null,
      }),
    ).toBe("This workspace includes no AI calls.");
  });
});

describe("aiUsageNote", () => {
  it("says when a limited allowance renews", () => {
    expect(usageEnglish({ used: 37, limit: 200, resetsAt: RESETS })).toBe(
      "Renews Nov 1, 2026, 12:00 AM UTC",
    );
  });

  it("says when an unlimited allowance's month ends", () => {
    expect(usageEnglish({ used: 37, limit: null, resetsAt: RESETS })).toBe(
      "Renews Nov 1, 2026, 12:00 AM UTC",
    );
  });

  it("promises no renewal when no ai calls are included", () => {
    expect(
      usageEnglish({ used: 4, limit: 0, resetsAt: RESETS }),
    ).toBeUndefined();
  });
});

describe("aiUsageNote on a trial", () => {
  it("says the trial allowance lasts until the first charge", () => {
    expect(
      usageEnglish(
        { used: 3, limit: 25, resetsAt: "2026-11-01T00:00:00.000Z" },
        true,
      ),
    ).toBe(
      "Renews Nov 1, 2026, 12:00 AM UTC. The trial allowance applies until the first charge.",
    );
  });
});
