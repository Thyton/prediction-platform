import Link from "next/link";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/react";
import "@fontsource-variable/inter";
import "./globals.css";
import "./game.css";
import { CatNav, SearchBox, BottomNav, Attribution } from "./ui/client";
import Pixels from "./ui/pixels";
import { Mark } from "./ui/kit";
import TopAuth from "./ui/topauth";
import { RefBanner } from "./ui/invite";

export const metadata = {
  metadataBase: new URL("https://tiplab.io"),
  title: "TipLab: AI forecasts for sports, esports and world events",
  description:
    "See what the AI thinks will happen, next to what the market thinks. Every forecast is locked with a timestamp and graded in public, wins and losses.",
  openGraph: {
    title: "TipLab: AI forecasts for everything, graded in public",
    description:
      "Sports, esports, politics, crypto and the economy on one page. Locked before the event, scored in the open afterwards.",
    url: "https://tiplab.io",
    siteName: "TipLab",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TipLab: AI forecasts for everything, graded in public",
    description: "Locked before the event. Scored in the open afterwards.",
  },
};

export const viewport = { themeColor: "#0f1013", colorScheme: "dark", width: "device-width", initialScale: 1 };

// The frame stays static on purpose: it never reads the session, so pages
// that can be cached (method, pricing, legal) stay cached. "Account" opens the
// member area, which sends a signed-out visitor to sign-in by itself.
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <RefBanner />
        <header className="top">
          <div className="shell top-in">
            <Link className="brand" href="/" aria-label="TipLab home"><Mark /><span>TipLab</span></Link>
            <SearchBox />
            <div className="top-actions">
              <Link className="top-search" href="/search" aria-label="Search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></Link>
              <Link className="top-link hide-sm" href="/method">How it works</Link>
              <TopAuth />
            </div>
          </div>
          <div className="shell">
            <Suspense fallback={<nav className="catnav" />}>
              <CatNav />
            </Suspense>
          </div>
        </header>
        <main className="shell" id="main">
          {children}
        </main>
        <footer className="foot">
          <div className="shell">
            <div className="foot-grid">
              <div>
                <Link className="brand" href="/"><Mark size={22} /><span>TipLab</span></Link>
                <p style={{ marginTop: 10, maxWidth: "34ch" }}>
                  AI forecasts for sports, esports and world events. Locked before, graded in public after.
                </p>
              </div>
              <div>
                <h3>Forecasts</h3>
                <ul>
                  <li><Link href="/">Today</Link></li>
                  <li><Link href="/games">All games</Link></li>
                  <li><Link href="/markets">World events</Link></li>
                  <li><Link href="/record">Track record</Link></li>
                </ul>
              </div>
              <div>
                <h3>TipLab</h3>
                <ul>
                  <li><Link href="/method">How it works</Link></li>
                  <li><Link href="/pricing">Pricing</Link></li>
                  <li><Link href="/start">Start free</Link></li>
                  <li><Link href="/login">Sign in</Link></li>
                </ul>
              </div>
              <div>
                <h3>Small print</h3>
                <ul>
                  <li><Link href="/terms">Terms</Link></li>
                  <li><Link href="/privacy">Privacy</Link></li>
                  <li><Link href="/responsible">Use it responsibly</Link></li>
                  <li><a href="mailto:support@pinzak.com">Contact</a></li>
                </ul>
              </div>
            </div>
            <div className="foot-legal">
              <p style={{ margin: 0 }}>
                <span className="age">18+</span>
                TipLab is a research service. It does not take bets, hold money, or place anything on your behalf.
                A forecast is a probability, never a promise: the AI is wrong often, and the public record shows how often.
              </p>
              <p style={{ margin: 0 }}>
                If you bet, only do it where it is legal for you and only with money you can afford to lose.{" "}
                <Link href="/responsible">Help and limits</Link>. © TipLab, operated by Pinzak Network.
              </p>
            </div>
          </div>
        </footer>
        <BottomNav />
        <Attribution />
        <Pixels />
        <Analytics />
      </body>
    </html>
  );
}
