import "./globals.css";
import type { ReactNode } from "react";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";

const sans = Schibsted_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap", variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "600"], display: "swap", variable: "--font-mono" });

export const metadata = {
  title: "Holdover: audited isn't fixed",
  description: "Checks every audit finding against the code actually deployed onchain, in one SubQ Savant request, with every quote verified.",
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#14212E" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="band">
          <div className="wrap band-in">
            <a href="/" className="wordmark" aria-label="Holdover home">HOLDOVER</a>
            <nav aria-label="Main">
              <a href="/#scores">Scores</a>
              <a href="/#protocols">Gallery</a>
              <a href="/try" className="nav-cta">Check a protocol</a>
            </nav>
          </div>
          <div className="wrap caseline meta">Docket · 5 protocols · 15 labelled findings · SubQ Savant 1.4 · 4M-token context</div>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <div className="wrap foot-grid">
            <div>
              <div className="wordmark sm">HOLDOVER</div>
              <p>Every audit finding, checked against the code that is deployed today. Built for the Subquadratic Contextmaxxing Competition. #BuiltWithSavant</p>
            </div>
            <div>
              <div className="meta">Read</div>
              <a href="/#scores">Scores against hand-checked labels</a>
              <a href="/#protocols">Gallery of saved runs</a>
              <a href="/try">Check your own protocol</a>
            </div>
            <div>
              <div className="meta">Sources</div>
              <a href="https://sourcify.dev">Deployed code from Sourcify</a>
              <a href="https://subq.ai">Reasoning by SubQ Savant</a>
              <span>MIT licence · CryptoZephyr 2026</span>
            </div>
          </div>
          <div className="wrap foot-note meta">Verdicts are model output with every quote checked by code. A verified quote proves the text exists, not that the verdict is right. Not financial or security advice.</div>
        </footer>
      </body>
    </html>
  );
}
