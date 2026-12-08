import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "TripSplit", template: "%s · TripSplit" },
  description: "Plan group trips, split expenses and settle up.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FBF8F1" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

// Runs before the first paint so the page never flashes the other theme.
// A choice made with the toggle wins; otherwise the device setting does.
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme"),d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches,e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(_){}`;

// Two families only. next/font serves them from this site and sizes a
// fallback to match, so text shows at once without jumping.
const sans = Inter({ subsets: ["latin"], display: "swap" });
const display = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${sans.className} ${display.variable} antialiased`}>{children}</body>
    </html>
  );
}
