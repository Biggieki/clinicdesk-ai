import type { Metadata } from "next";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { THEME_INIT_SCRIPT } from "@/components/theme/theme";
import { Geist, Geist_Mono } from "next/font/google";
import "./theme.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "ClinicDesk AI",
    template: "%s · ClinicDesk AI",
  },
  description: "Clinic management software for modern healthcare teams.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme="light" is the default. The inline script below swaps in a
    // saved choice before the first paint (no flash), which is why React is
    // told not to complain that <html> changed before it loaded.
    <html
      lang="en"
      data-theme="light"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <DemoDataProvider>{children}</DemoDataProvider>
      </body>
    </html>
  );
}
