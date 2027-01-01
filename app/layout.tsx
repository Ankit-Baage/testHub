import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { OfflineBanner } from "./offline-banner";
import { ServiceWorkerRegistrar } from "../components/shell/ServiceWorkerRegistrar";
import { ToastProvider } from "../components/ui/ToastProvider";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "DevCrew",
    template: "%s",
  },
  description: "A shared workspace for assigning and tracking work across technical teams.",
  applicationName: "DevCrew",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "DevCrew",
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/logo__login.png", type: "image/png", sizes: "44x44" }],
    apple: [{ url: "/logo__login.png", type: "image/png", sizes: "44x44" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        <ToastProvider>
          <ServiceWorkerRegistrar />
          <OfflineBanner />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}


