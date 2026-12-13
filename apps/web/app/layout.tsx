import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  // Every page sets its own short title; this adds the brand after it.
  title: {
    default: 'BITS Carpool',
    template: '%s | BITS Carpool',
  },
  description:
    'Carpool and smart travel matchmaking for BITS Pilani, Goa and Hyderabad: flexible time windows, live seat locks, instant matching.',
  applicationName: 'BITS Carpool',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
  },
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#070A12',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-ink font-sans text-cloud antialiased">
        {children}
      </body>
    </html>
  );
}
