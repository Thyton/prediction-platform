"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Ad measurement, off by default. Nothing loads unless (1) a pixel id is set
// in the site's environment and (2) the visitor says yes on the bar below.
//   NEXT_PUBLIC_META_PIXEL_ID      Meta (Facebook / Instagram)
//   NEXT_PUBLIC_TIKTOK_PIXEL_ID    TikTok
//   NEXT_PUBLIC_GOOGLE_TAG_ID      Google tag (G-… or AW-…)
const META = process.env.NEXT_PUBLIC_META_PIXEL_ID || "";
const TIKTOK = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID || "";
const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID || "";
export const PIXELS_ON = Boolean(META || TIKTOK || GOOGLE);

function script(src) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function load() {
  if (window.__tlPixels) return;
  window.__tlPixels = true;
  if (META) {
    const fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
    fbq.push = fbq; fbq.loaded = true; fbq.version = "2.0"; fbq.queue = [];
    window.fbq = window._fbq = fbq;
    script("https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", META);
    fbq("track", "PageView");
  }
  if (TIKTOK) {
    const ttq = (window.ttq = window.ttq || []);
    window.TiktokAnalyticsObject = "ttq";
    ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"];
    ttq.setAndDefer = (t, e) => { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
    for (const m of ttq.methods) ttq.setAndDefer(ttq, m);
    ttq._i = { [TIKTOK]: [] };
    ttq._i[TIKTOK]._u = "https://analytics.tiktok.com/i18n/pixel/events.js";
    ttq._t = { [TIKTOK]: +new Date() };
    ttq._o = { [TIKTOK]: {} };
    script(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(TIKTOK)}&lib=ttq`);
    ttq.page();
  }
  if (GOOGLE) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GOOGLE);
    script(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE)}`);
  }
}

// One call for the moments that matter to a campaign. Safe when pixels are off.
export function trackEvent(name) {
  try {
    const map = {
      signup: ["CompleteRegistration", "CompleteRegistration", "sign_up"],
      track_pick: ["AddToWishlist", "AddToWishlist", "select_content"],
      start_checkout: ["InitiateCheckout", "InitiateCheckout", "begin_checkout"],
    }[name];
    if (!map) return;
    if (window.fbq) window.fbq("track", map[0]);
    if (window.ttq && window.ttq.track) window.ttq.track(map[1]);
    if (window.gtag) window.gtag("event", map[2]);
  } catch {
    /* never let measurement break an action */
  }
}

export default function Pixels() {
  const [choice, setChoice] = useState("unknown");
  const path = usePathname();

  useEffect(() => {
    if (!PIXELS_ON) return;
    let c = "ask";
    try { c = window.localStorage.getItem("tl_consent") || "ask"; } catch { c = "ask"; }
    setChoice(c);
    if (c === "yes") load();
  }, []);

  // client-side navigations are page views too
  useEffect(() => {
    if (!PIXELS_ON || !window.__tlPixels || !path) return;
    if (window.fbq) window.fbq("track", "PageView");
    if (window.ttq && window.ttq.page) window.ttq.page();
    if (window.gtag && GOOGLE) window.gtag("config", GOOGLE, { page_path: path });
  }, [path]);

  function decide(v) {
    try { window.localStorage.setItem("tl_consent", v); } catch { /* private mode */ }
    setChoice(v);
    if (v === "yes") load();
  }

  if (!PIXELS_ON || choice !== "ask") return null;
  return (
    <div className="consent" role="dialog" aria-label="Cookie choice">
      <p>
        We would like to use advertising cookies to measure which ads bring people here.
        The site works the same either way. <a href="/privacy">Privacy</a>
      </p>
      <button className="btn btn-sm btn-on-dark" onClick={() => decide("no")}>No thanks</button>
      <button className="btn btn-sm btn-hi" onClick={() => decide("yes")}>Allow</button>
    </div>
  );
}
