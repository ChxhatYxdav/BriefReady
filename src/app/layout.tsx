import type { Metadata } from "next";
import { Noto_Sans_Devanagari, Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { BriefReadyProvider } from "@/components/BriefReadyProvider";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-outfit",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
});

export const metadata: Metadata = {
  title: "BriefReady — Turn messy requests into clear briefs",
  description:
    "Separate confirmed client requirements from partially specified wording and missing decisions before work begins.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${plusJakartaSans.variable} ${notoSansDevanagari.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col lg:flex-row bg-background text-on-surface font-body">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary focus:outline-none"
        >
          Skip to main content
        </a>
        <BriefReadyProvider>
          <AppHeader />
          <div
            id="main-content"
            tabIndex={-1}
            className="flex-1 min-w-0 flex flex-col focus:outline-none"
          >
            {children}
          </div>
        </BriefReadyProvider>
      </body>
    </html>
  );
}
