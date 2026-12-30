import { PRODUCT_NAME } from "@asobeast/shared";
import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("manifest", () => {
  it("does not describe ASO Sage as self-hosted", () => {
    expect(manifest().description).not.toMatch(/self[ -]hosted/i);
  });

  it("names the installed app after the product", () => {
    const { name, short_name } = manifest();

    expect({ name, short_name }).toEqual({
      name: PRODUCT_NAME,
      short_name: PRODUCT_NAME,
    });
  });
});
