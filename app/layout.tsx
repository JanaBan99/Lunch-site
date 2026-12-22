import type { Metadata } from 'next';
import { Afacad_Flux, Instrument_Sans, Spline_Sans_Mono } from 'next/font/google';
import './globals.css';

const afacad = Afacad_Flux({ subsets: ['latin'], variable: '--font-afacad', display: 'swap' });
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument', display: 'swap' });
const mono = Spline_Sans_Mono({ subsets: ['latin'], variable: '--font-spline-mono', display: 'swap' });

export const metadata: Metadata = { title: 'Lunch Together', description: "Let's decide what's for lunch." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${afacad.variable} ${instrument.variable} ${mono.variable}`}>
      <body className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen">{children}</body>
    </html>
  );
}
