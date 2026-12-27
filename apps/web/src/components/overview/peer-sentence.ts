import type { PeerComparison } from "@asobeast/shared";
import type { useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";

const pointsFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

type Translate = ReturnType<typeof useTranslations<"appManagement.overview">>;

const pointValue = (value: number) =>
  pointsFormatter.format(value).replace("-", "−");

export function formatPoints(value: number, t: Translate): string {
  return t("peerPoints", { value: pointValue(value) });
}

export function peerSentence(
  data: PeerComparison,
  t: Translate,
  locale: string,
): string {
  const { pool, fellLikeYou } = data;
  if (pool === null) return t("peerNoPool");
  const values = {
    own: pointValue(data.own.change ?? 0),
    peers: pointValue(pool.change ?? 0),
    count: formatNumber(pool.peers, locale),
  };
  if (fellLikeYou === null) return t("peerMoved", values);
  if (fellLikeYou === 0) return t("peerNoneFell", values);
  return t(fellLikeYou * 2 <= pool.peers ? "peerSomeFell" : "peerMarketFell", {
    ...values,
    fell: formatNumber(fellLikeYou, locale),
  });
}

export function placesMoved(
  gained: number,
  lost: number,
  t: Translate,
  locale: string,
): string | null {
  if (gained > 0 && lost > 0) {
    return t("peerPlacesBoth", {
      count: gained,
      lost: formatNumber(lost, locale),
      gained: formatNumber(gained, locale),
    });
  }
  if (lost > 0)
    return t("peerPlacesLost", {
      count: lost,
      value: formatNumber(lost, locale),
    });
  if (gained > 0)
    return t("peerPlacesGained", {
      count: gained,
      value: formatNumber(gained, locale),
    });
  return null;
}
