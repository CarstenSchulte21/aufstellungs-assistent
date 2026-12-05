import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import SeitenTracker from "./SeitenTracker";

// One variable family; its width axis gives the narrow scoreboard numerals.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Aufstellungs-Assistent",
  description: "Spieltag-Planung für die Tischtennis-Mannschaften",
  // iOS ignores the manifest for these; needed for a proper home-screen app.
  appleWebApp: { capable: true, title: "Aufstellung", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#123c73",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="de" className={archivo.variable}>
      <body>
        {children}
        <SeitenTracker />
      </body>
    </html>
  );
}
