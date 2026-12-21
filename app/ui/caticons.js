// Category icons for the rail: one glyph per sport, drawn inline.
const S = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

export const CAT_ICONS = {
  foryou: () => <svg {...S}><path d="M12 3l2.1 5.6L20 11l-5.9 2.2L12 19l-2.1-5.8L4 11l5.9-2.4z" fill="currentColor" stroke="none" /></svg>,
  live: () => <svg {...S}><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" /><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9" /></svg>,
  parlays: () => <svg {...S}><rect x="4" y="7" width="13" height="13" rx="2.5" /><path d="M8 4h9.5A2.5 2.5 0 0 1 20 6.5V16" /><path d="M8 13.5l2 2 3.5-4" /></svg>,
  picks: () => <svg {...S}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></svg>,
  nfl: () => <svg {...S}><path d="M5 19c-1.6-4.6.4-10.4 5.2-13S19 5 19 5s1.6 4.2-1 9-8.4 6.6-13 5z" /><path d="M9.5 14.5l5-5M10.6 10.9l1.6 1.6M12.4 9.2l1.5 1.5M8.9 12.7l1.5 1.5" /></svg>,
  nba: () => <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3v18M5.8 5.6c2.8 3.2 2.8 9.6 0 12.8M18.2 5.6c-2.8 3.2-2.8 9.6 0 12.8" /></svg>,
  college: () => <svg {...S}><path d="M2.5 9.5L12 5l9.5 4.5L12 14z" /><path d="M6.5 11.5v4.3c3 2.4 8 2.4 11 0v-4.3M21.5 9.5v5" /></svg>,
  nhl: () => <svg {...S}><path d="M15 3l-5.5 13.5H5" /><path d="M5 16.5V20h5.4l1.4-3.3" /><ellipse cx="17.5" cy="18.3" rx="3.3" ry="1.7" /></svg>,
  soccer: () => <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M12 7.6l4 2.9-1.5 4.7h-5L8 10.5z" /><path d="M12 3v4.6M20.5 9.4L16 10.5M17.2 19.4l-2.7-4.2M6.8 19.4l2.7-4.2M3.5 9.4L8 10.5" /></svg>,
  esports: () => <svg {...S}><path d="M7 7.5h10a4.5 4.5 0 0 1 4.5 4.6l-.4 3.6a2.6 2.6 0 0 1-4.7 1.2L15 15h-6l-1.4 1.9a2.6 2.6 0 0 1-4.7-1.2l-.4-3.6A4.5 4.5 0 0 1 7 7.5z" /><path d="M7.5 10.5v3M6 12h3" /><circle cx="15.8" cy="11" r=".9" fill="currentColor" /><circle cx="17.8" cy="13" r=".9" fill="currentColor" /></svg>,
  world: () => <svg {...S}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" /></svg>,
  record: () => <svg {...S}><path d="M5 20V11M12 20V4M19 20v-6" strokeWidth="2.6" /></svg>,
  more: () => <svg {...S}><circle cx="5.5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="18.5" cy="12" r="1.4" fill="currentColor" /></svg>,
};

export const CAT_COLORS = {
  foryou: "#7f9bff", live: "#ff4d5e", picks: "#ffd84a", parlays: "#48d483", nfl: "#d9945a", nba: "#ff8a3d", college: "#6aa4ff",
  nhl: "#8fdcff", soccer: "#3ddc84", esports: "#b98bff", world: "#2fd3c6", record: "#a9b3c1", more: "#a9b3c1",
};
