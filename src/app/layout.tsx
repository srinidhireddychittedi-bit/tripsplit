import type { Metadata, Viewport } from "next";
import { TravelBackdrop } from "@/components/travel/backdrop";
import { Fraunces, Geist } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TripSplit", template: "%s · TripSplit" },
  description: "Plan group trips, split expenses and settle up.",
};

export const viewport: Viewport = { themeColor: "#faf5ec" };

const geistSans = Geist({
  variable: "--font-geist-sans",
  display: "swap",
  subsets: ["latin"],
});

const display = Fraunces({
  variable: "--font-display",
  display: "swap",
  subsets: ["latin"],
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.className} ${display.variable} antialiased`}>
        <TravelBackdrop />
        {children}
      </body>
    </html>
  );
}
