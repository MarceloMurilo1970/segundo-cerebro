import type { Metadata } from "next";
import "./globals.css";
import { Rodape } from "./Rodape";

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
      <body
        style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}
      >
        <div style={{ flex: 1 }}>{children}</div>
        <Rodape />
      </body>
    </html>
  );
}
