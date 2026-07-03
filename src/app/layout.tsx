import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";

import { JotaiProvider } from "@/components/providers/jotai-provider";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Impacting Dashboard",
  description: "Vector-borne disease monitoring and forecast dashboard.",
  icons: {
    icon: [{ url: "/impacting-logo.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <JotaiProvider>{children}</JotaiProvider>
      </body>
    </html>
  );
}
