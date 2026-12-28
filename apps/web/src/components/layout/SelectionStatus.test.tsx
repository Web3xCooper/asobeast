import { renderToStaticMarkup as renderWithoutIntl } from "react-dom/server";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { ENGLISH } from "@/i18n/english";
import { describe, expect, it } from "vitest";
import { SelectionStatus } from "./SelectionStatus";

const renderToStaticMarkup = (children: ReactNode) =>
  renderWithoutIntl(
    <NextIntlClientProvider locale="en" messages={ENGLISH}>
      {children}
    </NextIntlClientProvider>,
  );

describe("SelectionStatus", () => {
  it.each([
    [0, ""],
    [2, "2 selected"],
    [1200, "1,200 selected"],
  ])("says %i as %j", (count, words) => {
    expect(renderToStaticMarkup(<SelectionStatus count={count} />)).toBe(
      `<p role="status" class="sr-only">${words}</p>`,
    );
  });
});
