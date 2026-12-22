import type {Metadata, Viewport} from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Aryans.AgenTs — AI Solutions & Freelance Studio | Author: Aryan.AgenTs',
  description:
    'Aryans.AgenTs by Aryan.AgenTs (balocharyanjan@gmail.com). Mobile-first autonomous multi-agent AI workspace & trending freelance AI services studio with 10 specialist agents and live demos.',
  authors: [{name: 'Aryan.AgenTs', url: 'mailto:balocharyanjan@gmail.com'}],
  openGraph: {
    title: 'Aryans.AgenTs — AI Solutions & Freelance Studio | Author: Aryan.AgenTs',
    description:
      'Explore trending freelance AI automation, web MVP, UI/UX, SEO, video script, and security services built by Aryan.AgenTs (balocharyanjan@gmail.com).',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Aryans.AgenTs — AI Solutions & Freelance Studio | Author: Aryan.AgenTs',
    description:
      'Explore trending freelance AI automation, web MVP, UI/UX, SEO, video script, and security services built by Aryan.AgenTs (balocharyanjan@gmail.com).',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#04070E',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" data-theme="navy-cobalt" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-dvh bg-nova-bg text-[#F1F5F9] font-sans antialiased selection:bg-nova-accent/30 selection:text-white transition-colors duration-200"
      >
        {children}
      </body>
    </html>
  );
}
