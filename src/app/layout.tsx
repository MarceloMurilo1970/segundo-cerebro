import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Segundo Cérebro",
  description: "Base de conhecimento pessoal em Markdown.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
