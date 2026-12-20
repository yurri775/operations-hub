import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "Business Operations Hub",
  description: "Plateforme d'opérations B2B — données synthétiques",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className="text-sm">{children}</body>
    </html>
  );
}
