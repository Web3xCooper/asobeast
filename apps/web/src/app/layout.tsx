import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { clientMessagesOf } from "@/i18n/client-messages";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "./providers";
import "@fontsource-variable/geist/wght.css";
import "./globals.css";
import { CheckoutReturn } from "@/components/billing/CheckoutReturn";
import { ViewerZoneCookie } from "@/components/layout/ViewerZoneCookie";
import { MessageErrorReporter } from "@/components/i18n/MessageErrorReporter";
import { STREAMING_SEGMENT_GUARD } from "@/lib/streaming-segment-guard";
import { PRODUCT_NAME } from "@/lib/brand";
import { MAIN_CONTENT_ID } from "@/lib/main-content";
import { StoredTimeProvider, ViewerZoneProvider } from "@/lib/use-viewer-zone";
import {
  cookieZone,
  trustedClock,
  VIEWER_CLOCK_COOKIE,
  VIEWER_ZONE_COOKIE,
} from "@/lib/viewer-zone";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  applicationName: PRODUCT_NAME,
  title: {
    default: PRODUCT_NAME,
    template: `%s · ${PRODUCT_NAME}`,
  },
  description: "Open-source App Store Optimization toolkit",
  openGraph: {
    type: "website",
    siteName: PRODUCT_NAME,
    title: PRODUCT_NAME,
    description: "Open-source App Store Optimization toolkit",
    images: [
      {
        url: "/brand/og-image.png",
        width: 1200,
        height: 630,
        alt: PRODUCT_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PRODUCT_NAME,
    description: "Open-source App Store Optimization toolkit",
    images: ["/brand/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    title: PRODUCT_NAME,
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0b0a" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const t = await getTranslations("navigation");
  const messages = await getMessages();
  const cookieStore = await cookies();
  const zone = cookieZone(cookieStore.get(VIEWER_ZONE_COOKIE)?.value);
  const clock = trustedClock(cookieStore.get(VIEWER_CLOCK_COOKIE)?.value);

  return (
    <html lang={locale} suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: STREAMING_SEGMENT_GUARD }} />
      </head>
      <body className="min-h-full font-sans">
        <a
          href={`#${MAIN_CONTENT_ID}`}
          className="sr-only rounded-md bg-background px-4 py-2 text-dense font-medium focus-visible:not-sr-only focus-visible:absolute focus-visible:top-4 focus-visible:left-4 focus-visible:z-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none print:hidden"
        >
          {t("skipContent")}
        </a>
        <NextIntlClientProvider messages={clientMessagesOf(messages)}>
          <MessageErrorReporter>
            <ViewerZoneProvider
              zone={zone ?? "UTC"}
              zoneKnown={zone !== null}
              clock={clock}
            >
              <Providers>
                <StoredTimeProvider>
                  <CheckoutReturn />
                  <ViewerZoneCookie />
                  {children}
                  <Toaster />
                </StoredTimeProvider>
              </Providers>
            </ViewerZoneProvider>
          </MessageErrorReporter>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
