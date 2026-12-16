import type { Metadata, Viewport } from "next";
import { Cookie, Inter_Tight } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
});

// secondary font: secondary buttons, the add-expense button, sheet headings
const cookie = Cookie({
  variable: "--font-cookie",
  weight: "400",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Split Finance",
  description: "Speak your expenses. We'll do the bookkeeping.",
  appleWebApp: {
    capable: true,
    title: "Split Finance",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  // the top of every screen is the black hero, in both themes
  themeColor: "#0b0b0b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${interTight.variable} ${cookie.variable} antialiased`}
    >
      <body>
        <Providers>
          {/* mobile-only UI: on wide screens the app sits in a phone-width column */}
          <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-clip bg-background shadow-2xl">
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
