import type { ReviewItem } from "@asobeast/shared";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import storeAnalysis from "../../../messages/zh-CN/storeAnalysis.json";
import { ENGLISH } from "@/i18n/english";
import { overEnglish } from "@/i18n/messages";
import workspace from "../../../messages/zh-CN/workspace.json";
import { ReviewCard } from "./ReviewCard";
import { useReviewTranslation } from "./use-review-translation";

vi.mock("./use-review-translation", () => ({ useReviewTranslation: vi.fn() }));
vi.mock("@/lib/use-viewer-zone", () => ({
  useViewerZone: () => "America/Los_Angeles",
  useClockFormat: () => "auto",
}));

const review: ReviewItem = {
  id: "review",
  reviewId: "store-review",
  userName: null,
  score: 2,
  title: null,
  text: "Stürzt ab",
  version: null,
  reviewedAt: "2026-10-03T02:00:00.000Z",
};

const translation = {
  language: "zh",
  sourceLanguage: "de",
  title: null,
  text: "应用崩溃",
  translatedAt: "2026-10-03T00:00:00.000Z",
};

const subject = "匿名用户于2026年10月2日发布的2星评论（第2条，共3条）";

function card() {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale="zh-CN"
      timeZone="UTC"
      messages={{
        workspace: overEnglish(ENGLISH.workspace, workspace),
        storeAnalysis: overEnglish(ENGLISH.storeAnalysis, storeAnalysis),
      }}
    >
      <ReviewCard
        appId="app"
        store="APP_STORE"
        fallbackLanguage="de"
        review={review}
        twin={{ rank: 2, of: 3 }}
      />
    </NextIntlClientProvider>,
  );
}

describe("Chinese review card labels", () => {
  it.each([
    { shown: null, kept: false, action: "翻译", body: review.text },
    { shown: null, kept: true, action: "显示译文", body: review.text },
    {
      shown: translation,
      kept: true,
      action: "显示原文",
      body: translation.text,
    },
  ])(
    "names the article and $action button in the viewer's language",
    ({ shown, kept, action, body }) => {
      vi.mocked(useReviewTranslation).mockReturnValue({
        offered: true,
        pending: false,
        disabled: false,
        translation: shown,
        kept,
        toggle: vi.fn(),
      });
      const html = card();
      expect(html).toContain(`<article aria-label="${subject}"`);
      expect(html).toContain(`aria-label="${action}：${subject}"`);
      expect(html).toContain(`<span>${action}</span>`);
      expect(html).toContain("待回复");
      expect(html).toContain(body);
      if (shown) expect(html).toContain("由 AI 从德语翻译");
    },
  );
});
