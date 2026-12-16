import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Holdover: audited isn't fixed",
  description: "Checks every past audit finding against the code actually deployed onchain, in one SubQ Savant request.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
