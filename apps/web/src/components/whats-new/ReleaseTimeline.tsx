"use client";

import { useEffect, useRef, useState } from "react";
import type { Release } from "@/lib/whats-new/release-notes";
import { useSeenRelease } from "@/lib/whats-new/seen-release";
import { ReleaseEntry } from "./ReleaseEntry";
import { releaseAnchor, openOnArrival, unreadOnArrival } from "./release-view";

interface Arrival {
  seen: string | null;
  linked: string;
}

const NOTHING: ReadonlySet<string> = new Set();

function useArrival(newest: string | null): Arrival | null {
  const [seen, markSeen] = useSeenRelease();
  const [arrival, setArrival] = useState<Arrival | null>(null);
  if (arrival === null && seen !== undefined) {
    setArrival({ seen, linked: window.location.hash.slice(1) });
  }

  useEffect(() => {
    if (arrival !== null && newest !== null) markSeen(newest);
  }, [arrival, newest, markSeen]);

  useEffect(() => {
    if (arrival?.linked)
      document.getElementById(arrival.linked)?.scrollIntoView();
  }, [arrival?.linked]);

  return arrival;
}

export function ReleaseTimeline({
  releases,
  archivedReleases = [],
  archiveLabel,
}: {
  releases: readonly Release[];
  archivedReleases?: readonly Release[];
  archiveLabel?: string;
}) {
  const newest = releases[0]?.version ?? null;
  const arrival = useArrival(newest);
  const archiveRef = useRef<HTMLDetailsElement>(null);
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(
    () => new Map(),
  );
  useEffect(() => {
    if (
      arrival?.linked &&
      archivedReleases.some(
        (release) => releaseAnchor(release.version) === arrival.linked,
      )
    ) {
      if (archiveRef.current) archiveRef.current.open = true;
      requestAnimationFrame(() =>
        document.getElementById(arrival.linked)?.scrollIntoView(),
      );
    }
  }, [arrival?.linked, archivedReleases]);

  if (releases.length === 0) {
    return (
      <p className="text-body text-muted-foreground">No release notes yet.</p>
    );
  }
  const newestOnly = new Set(
    releases.slice(0, 1).map((release) => release.version),
  );
  const opened = arrival
    ? openOnArrival(releases, arrival.seen, arrival.linked)
    : newestOnly;
  const unread = arrival ? unreadOnArrival(releases, arrival.seen) : NOTHING;
  const isOpen = (release: Release, archived: boolean) =>
    toggled.get(release.version) ??
    (archived
      ? arrival?.linked === releaseAnchor(release.version)
      : opened.has(release.version));
  const entry = (release: Release, index: number, archived: boolean) => (
    <ReleaseEntry
      key={release.version}
      release={release}
      latest={!archived && index === 0}
      open={isOpen(release, archived)}
      unread={!archived && unread.has(release.version)}
      onToggle={() =>
        setToggled((current) =>
          new Map(current).set(release.version, !isOpen(release, archived)),
        )
      }
    />
  );

  return (
    <>
      <ol
        aria-label="Releases"
        className="flex flex-col border-t border-border"
      >
        {releases.map((release, index) => entry(release, index, false))}
      </ol>
      {archivedReleases.length > 0 ? (
        <details ref={archiveRef} className="border-b border-border">
          <summary className="py-4 text-dense text-muted-foreground hover:text-foreground">
            {archiveLabel}
          </summary>
          <ol
            aria-label="Upstream releases"
            className="flex flex-col border-t border-border"
          >
            {archivedReleases.map((release, index) =>
              entry(release, index, true),
            )}
          </ol>
        </details>
      ) : null}
    </>
  );
}
