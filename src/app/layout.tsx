import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "PayWindow — What’s actually in your pocket",
  description:
    "Paste a Content Rewards pool. See real take-home pay, how crowded it is, and when cash hits your bank.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${jakarta.variable} antialiased`}>
        {/*
THESIS: Money in your pocket is the product — not analytics chrome.
OWN-WORLD: Near-black ground, electric lime money, oversized tabular payouts, plain verdict badges.
STORY: Clipper lands, pastes or picks a pool, sees take-home pay update live, scrolls live pools.
FIRST VIEWPORT: Compact bar, paste field, then giant payout hero with verdict + 3 stats + views picker.
FORM: Consumer payout-first mobile shell — seed: brief-pinned-redesign-652c
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
*/}
        {children}
      </body>
    </html>
  );
}