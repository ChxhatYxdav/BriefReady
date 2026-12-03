import type { Metadata } from "next";
import { EB_Garamond, Manrope } from "next/font/google";
import { AppHeader } from "@/components/AppHeader";
import { BriefReadyProvider } from "@/components/BriefReadyProvider";
import "./globals.css";

const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-eb-garamond",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "BriefReady — Turn messy requests into clear briefs",
  description:
    "Separate confirmed client requirements from unclear wording and missing decisions before work begins.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ebGaramond.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-surface text-on-surface font-body">
        <BriefReadyProvider>
          <AppHeader />
          <div className="flex-1 flex flex-col">{children}</div>
        </BriefReadyProvider>
      </body>
    </html>
  );
}
