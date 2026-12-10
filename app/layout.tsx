import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import "@/styles/globals.css";
import LayoutWrapper from "@/components/global/LayoutWrapper";
import { Toaster } from "@/components/ui/sonner";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Programmers' Den",
  description: "A community for programmers to share and learn.",
  icons: { icon: "/assets/pd-logo.png" },
  keywords: [
    "programming",
    "community",
    "coding",
    "developers",
    "TSU",
    "Tarlac State University",
    "Programmers' Den",
    "progden"
  ],
  authors: [
    {
      name: "John Andrei Tacujan",
      url: "https://dreidevs-portfolio.vercel.app",
    },
    {
      name: "Marc Jersey Castro",
    },
    {
      name: "King Paolo Franco",
      url: "https://github.com/sudo-paoo",
    },
    {
      name: "Gilbert Cura",
      url: "https://github.com/Gilbert-Dev17",
    },
    {
      name: "Eithan Matthew Malonzo",
      url: "https://github.com/mintyZer0",
    },
    {
      name: "Kharl Asuncion",
      url: "https://www.linkedin.com/in/kharl-asuncion-b7995b348/",
    },
    {
      name: "Mark Louis Cadiente",
      url: "https://github.com/RimeValkyris",
    }
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`antialiased ${jetbrainsMono.variable}`}>
        <LayoutWrapper>{children}</LayoutWrapper>
        <Toaster richColors />
      </body>
    </html>
  );
}
