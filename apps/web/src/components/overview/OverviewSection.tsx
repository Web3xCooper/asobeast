"use client";

import { Suspense, type ReactNode } from "react";
import { useRequestedMarket } from "@/components/app-detail/use-market";
import type { ErrorLayout } from "@/components/layout/ErrorState";
import { SectionBoundary } from "@/components/layout/SectionBoundary";

interface MarketBoundaryProps {
  title?: string;
  layout?: ErrorLayout;
  children: ReactNode;
}

function MarketBoundary({ title, layout, children }: MarketBoundaryProps) {
  const [market] = useRequestedMarket();
  return (
    <SectionBoundary
      title={title}
      layout={layout}
      subject={market ?? undefined}
    >
      {children}
    </SectionBoundary>
  );
}

export function OverviewSection({
  title,
  layout,
  skeleton,
  children,
}: MarketBoundaryProps & { skeleton: ReactNode }) {
  return (
    <MarketBoundary title={title} layout={layout}>
      <Suspense fallback={skeleton}>{children}</Suspense>
    </MarketBoundary>
  );
}
