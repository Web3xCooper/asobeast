"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { downloadBlob } from "@/lib/download-blob";
import { browserPngWriter, copyOrDownload } from "@/lib/chart-image/clipboard";
import {
  renderChartPng,
  type ChartImageRequest,
} from "@/lib/chart-image/rasterize";
import { useSharedFlight } from "@/lib/single-flight";

export interface ChartImageJob extends ChartImageRequest {
  filename: string;
}

export type RenderImage = () => Promise<Blob>;

async function copyImage(
  filename: string,
  render: RenderImage,
  copied: string,
  fallback: string,
) {
  const outcome = await copyOrDownload(render(), browserPngWriter(), (blob) =>
    downloadBlob(filename, blob),
  );
  if (outcome === "copied") toast.success(copied);
  else toast.info(fallback);
}

async function downloadImage(
  filename: string,
  render: RenderImage,
  downloaded: string,
) {
  downloadBlob(filename, await render());
  toast.success(downloaded);
}

export function useImageJob() {
  const workspaceText = useTranslations("workspace");
  const [pending, setPending] = useState(false);
  const run = useSharedFlight(
    useCallback(
      async (task: () => Promise<void>) => {
        setPending(true);
        try {
          await task();
        } catch {
          toast.error(
            workspaceText("use-chart-imageCouldNotDrawTheChartImage"),
          );
        } finally {
          setPending(false);
        }
      },
      [workspaceText],
    ),
  );
  return {
    pending,
    copy: (filename: string, render: RenderImage) =>
      void run(() =>
        copyImage(
          filename,
          render,
          workspaceText("chartImageChartCopied"),
          workspaceText("chartImageClipboardUnavailableDownloadedInstead"),
        ),
      ),
    download: (filename: string, render: RenderImage) =>
      void run(() =>
        downloadImage(
          filename,
          render,
          workspaceText("chartImageChartDownloaded"),
        ),
      ),
  };
}

export function useChartImage() {
  const image = useImageJob();
  return {
    pending: image.pending,
    copy: (job: ChartImageJob) =>
      image.copy(job.filename, () => renderChartPng(job)),
    download: (job: ChartImageJob) =>
      image.download(job.filename, () => renderChartPng(job)),
  };
}
