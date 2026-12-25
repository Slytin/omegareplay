import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: "OmegaReplay — Bar-by-Bar Market Replay & Behavioral Trading Journal",
  description:
    "Cut historical price action, execute MT5-style one-click orders with draggable SL/TP lines, and journal your edge across Forex, Gold, Indices, and Deriv Synthetic Indices.",
  metadataBase: new URL("https://omegareplay.com"),
  openGraph: {
    title: "OmegaReplay — Replay the Tape. Master Your Edge.",
    description:
      "Institutional bar-by-bar backtesting studio and behavioral trading journal for CFDs & Synthetic Indices.",
    url: "https://omegareplay.com",
    siteName: "OmegaReplay",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark h-full antialiased bg-[#0B0E14] text-[#D1D4DC]">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} min-h-full flex flex-col bg-[#0B0E14]`}
        style={
          {
            "--font-plex-sans":
              "'IBM Plex Sans', var(--font-geist-sans), -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            "--font-plex-mono":
              "'IBM Plex Mono', var(--font-geist-mono), 'Cascadia Mono', 'Consolas', ui-monospace, monospace",
            fontFamily: "var(--font-plex-sans)",
            fontVariantNumeric: "tabular-nums",
          } as React.CSSProperties
        }
      >
        {children}
      </body>
    </html>
  );
}
