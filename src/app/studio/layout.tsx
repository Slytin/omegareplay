import React from 'react';

export default function Demo2Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap"
      />
      <div
        className="h-screen w-screen overflow-hidden antialiased"
        style={
          {
            '--font-plex-sans':
              "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            '--font-plex-mono':
              "'IBM Plex Mono', 'Cascadia Mono', 'Consolas', ui-monospace, monospace",
            fontFamily: 'var(--font-plex-sans)',
            fontVariantNumeric: 'tabular-nums',
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </>
  );
}
