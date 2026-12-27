import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { ENGLISH } from "@/i18n/english";
import { describe, expect, it } from "vitest";
import { RevealCell } from "./keyword-cells";

const renderEnglish = (children: ReactNode) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={ENGLISH}>
      {children}
    </NextIntlClientProvider>,
  );

describe("RevealCell", () => {
  it("exposes the unavailable state as text, not as an aria-label on a generic span", () => {
    const html = renderEnglish(<RevealCell label={null} />);

    expect(html).toContain("Reveal: not available");
    expect(html).not.toContain('aria-label="Reveal: not available"');
  });

  it("renders a real label as visible text", () => {
    const html = renderEnglish(<RevealCell label="3 letters · #2" />);

    expect(html).toContain(">3 letters · #2</span>");
    expect(html).not.toContain("Reveal: not available");
  });
});
