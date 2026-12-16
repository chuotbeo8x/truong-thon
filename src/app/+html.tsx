import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const WEB_TITLE = 'Trưởng Thôn — Sổ tay của tổ';

// Web only: the page shell. Vietnamese by default; installable to the home screen.
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="vi">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#1E4E9E" />
        <title>{WEB_TITLE}</title>
        <meta name="description" content="Báo tin, thu quỹ và việc chung của tổ dân phố." />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Trưởng Thôn" />
        <meta property="og:title" content="Trưởng Thôn — Sổ tay của tổ" />
        <meta property="og:description" content="Báo tin, thu quỹ và việc chung của tổ dân phố." />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Trưởng Thôn" />
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
