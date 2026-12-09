import type { Metadata } from "next";
import { Readex_Pro } from "next/font/google";
import "./globals.css";

const readex = Readex_Pro({ subsets: ["latin"], variable: "--font-readex" });

export const metadata: Metadata = {
  title: { default: "REC Producer", template: "%s · REC Producer" },
  description: "Gestão da produtora REC Producer",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${readex.variable} font-sans`}>{children}</body>
    </html>
  );
}
