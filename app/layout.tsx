import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "DigiFrançais", description: "French learning research app" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
