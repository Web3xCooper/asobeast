#!/usr/bin/env node
import assert from "node:assert/strict";
import { composeConfig } from "./compose-config.mjs";

const compose = "docker-compose.pull.yml";
// The pull stack deliberately runs published upstream images, not ASO Sage builds.
const upstreamTag = "2.3.0";
const images = { api: "asobeast-api", web: "asobeast-web" };

for (const [owner, tag] of [
  ["", ""],
  ["example-owner", "1.2.3"],
]) {
  const { services } = composeConfig([compose], {
    ASOBEAST_IMAGE_OWNER: owner,
    ASOBEAST_IMAGE_TAG: tag,
  });
  for (const [service, image] of Object.entries(images)) {
    const expected = `ghcr.io/${owner || "asobeast"}/${image}:${tag || upstreamTag}`;
    assert.equal(
      services[service]?.image,
      expected,
      `${compose}: ${service} image`,
    );
  }
}

console.log(
  `${compose} uses upstream AsoBeast ${upstreamTag} and honors image overrides.`,
);
