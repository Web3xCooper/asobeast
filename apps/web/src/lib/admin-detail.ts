import { SOURCE_LOCALE } from "@asobeast/shared";
import admin from "../../messages/en/admin.json";
import type { AdminText } from "./admin-text";

const details = new Map<string, keyof typeof admin.detail>(
  (Object.keys(admin.detail) as (keyof typeof admin.detail)[]).map((key) => [
    admin.detail[key],
    key,
  ]),
);

export function jobLabel(name: string, { t }: AdminText) {
  if (!Object.hasOwn(admin.job, name)) return name;
  return t(`job.${name as keyof typeof admin.job}`);
}

export function supportDetail(
  message: string,
  { t, n, locale }: AdminText,
): string {
  if (locale === SOURCE_LOCALE) return message;
  const key = details.get(message);
  if (key) return t(`detail.${key}`);
  const queued =
    /^queued (\d+) apps, (\d+) keywords, (\d+) categories, (\d+) reviews$/.exec(
      message,
    );
  if (queued) {
    const [, apps, keywords, categories, reviews] = queued;
    return t("result.queued", {
      apps: n(Number(apps)),
      keywords: n(Number(keywords)),
      categories: n(Number(categories)),
      reviews: n(Number(reviews)),
    });
  }
  const checked = /^checked (\d+), corrected (\d+)$/.exec(message);
  if (checked)
    return t("result.checked", {
      checked: n(Number(checked[1])),
      corrected: n(Number(checked[2])),
    });
  const event = /^event (\S+) queued again$/.exec(message);
  if (event) return t("result.event", { id: event[1] });
  const status = /^The API responded with (\d{3})\.$/.exec(message);
  if (status) return t("result.http", { status: status[1] });
  const length =
    /^reason must be longer than or equal to (\d+) and shorter than or equal to (\d+) characters$/.exec(
      message,
    );
  if (length) return t("result.length", { min: length[1], max: length[2] });
  return message;
}
