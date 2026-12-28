import { renderToStaticMarkup as renderWithoutIntl } from "react-dom/server";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { ENGLISH } from "@/i18n/english";
import { describe, expect, it } from "vitest";
import { HighlightedText } from "./HighlightedText";

const renderToStaticMarkup = (children: ReactNode) =>
  renderWithoutIntl(
    <NextIntlClientProvider locale="en" messages={ENGLISH}>
      {children}
    </NextIntlClientProvider>,
  );

describe("HighlightedText", () => {
  it("marks each run with a line under the tint, so it shows in both themes", () => {
    const markup = renderToStaticMarkup(
      <HighlightedText text="Plan a planner, plan." row="plan" />,
    );

    const marks = markup.match(/<mark class="([^"]+)">/g) ?? [];
    expect(marks).toHaveLength(2);
    for (const mark of marks) {
      expect(mark).toContain("bg-brand-subtle");
      expect(mark).toContain("decoration-brand-mark");
      expect(mark).toContain("decoration-2");
    }
  });
});
