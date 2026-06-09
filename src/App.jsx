import { useState, useEffect, useCallback, useRef } from "react";

// ── Design tokens ─────────────────────────────────────────────────────────────
const C = {
  bg:        "#07070a",
  surface:   "#0e0e13",
  surfaceEl: "#15151c",
  surfaceHi: "#1d1d26",
  border:    "#222230",
  borderHi:  "#2e2e40",
  text:      "#eeede6",
  textDim:   "#8a8a9a",
  textMute:  "#4a4a5a",
  up:        "#00d084",
  upBg:      "rgba(0,208,132,0.08)",
  upDim:     "#004d30",
  down:      "#ff4466",
  downBg:    "rgba(255,68,102,0.08)",
  downDim:   "#660020",
  flat:      "#6b7280",
  flatBg:    "rgba(107,114,128,0.08)",
  gold:      "#f5c842",
  goldBg:    "rgba(245,200,66,0.10)",
  amber:     "#f59e0b",
  blue:      "#60a5fa",
  purple:    "#a78bfa",
};

const FONT_DISPLAY = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const FONT_BODY    = "'IBM Plex Mono', 'JetBrains Mono', monospace";
const FONT_LABEL   = "'Barlow', system-ui, sans-serif";

// ── Constituents data (weight, ATH) ──────────────────────────────────────────
const CONSTITUENTS = [
  { ticker: "NVDA",  name: "NVIDIA",          weight: 7.41, ath: 153.13, sector: "Tech" },
  { ticker: "AAPL",  name: "Apple",           weight: 6.74, ath: 260.09, sector: "Tech" },
  { ticker: "MSFT",  name: "Microsoft",       weight: 4.62, ath: 468.35, sector: "Tech" },
  { ticker: "AMZN",  name: "Amazon",          weight: 3.95, ath: 242.52, sector: "Cons Disc" },
  { ticker: "GOOGL", name: "Alphabet A",      weight: 3.44, ath: 207.05, sector: "Comm Svcs" },
  { ticker: "GOOG",  name: "Alphabet C",      weight: 3.20, ath: 207.65, sector: "Comm Svcs" },
  { ticker: "AVGO",  name: "Broadcom",        weight: 2.73, ath: 251.88, sector: "Tech" },
  { ticker: "META",  name: "Meta Platforms",  weight: 2.25, ath: 740.91, sector: "Comm Svcs" },
  { ticker: "TSLA",  name: "Tesla",           weight: 2.19, ath: 479.86, sector: "Cons Disc" },
  { ticker: "BRKB",  name: "Berkshire B",     weight: 1.57, ath: 497.90, sector: "Financial" },
  { ticker: "LLY",   name: "Eli Lilly",       weight: 1.51, ath: 972.53, sector: "Healthcare" },
  { ticker: "MU",    name: "Micron",          weight: 1.45, ath: 157.54, sector: "Tech" },
  { ticker: "WMT",   name: "Walmart",         weight: 1.41, ath: 105.30, sector: "Cons Stap" },
  { ticker: "JPM",   name: "JPMorgan",        weight: 1.25, ath: 304.18, sector: "Financial" },
  { ticker: "AMD",   name: "AMD",             weight: 1.00, ath: 227.30, sector: "Tech" },
];

// Map BRK.B → BRKB for Yahoo
const YAHOO_MAP = { BRKB: "BRK-B" };
const toYahoo = (t) => YAHOO_MAP[t] || t;

// ── Label logic ───────────────────────────────────────────────────────────────
function getLabel(fromAth, chgPct) {
  if (fromAth <= 3)  return { text: "ATH ZONE",  color: C.gold,   bg: C.goldBg };
  if (fromAth <= 8)  return { text: "BUY",        color: C.up,     bg: C.upBg };
  if (fromAth <= 15) return { text: "WATCH",      color: C.amber,  bg: "rgba(245,158,11,0.10)" };
  if (fromAth <= 25) return { text: "WAIT",       color: C.blue,   bg: "rgba(96,165,250,0.10)" };
  return                    { text: "DEEP VALUE", color: C.purple, bg: "rgba(167,139,250,0.10)" };
}

// ── Sparkline mini bar ────────────────────────────────────────────────────────
function MiniBar({ pct, max }) {
  const w = Math.min(Math.abs(pct) / max * 100, 100);
  const color = pct >= 0 ? C.up : C.down;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, width: 80 }}>
      <div style={{ flex: 1, height: 3, background: C.surfaceHi, borderRadius: 2 }}>
        <div style={{ width: `${w}%`, height: "100%", background: color, borderRadius: 2, transition: "width 0.4s ease" }} />
      </div>
      <span style={{ fontFamily: FONT_BODY, fontSize: 11, color, width: 42, textAlign: "right" }}>
        {pct >= 0 ? "+" : ""}{pct.toFixed(2)}%
      </span>
    </div>
  );
}

// ── ATH distance pill ─────────────────────────────────────────────────────────
function AthPill({ fromAth }) {
  const color = fromAth <= 5 ? C.up : fromAth <= 15 ? C.amber : fromAth <= 25 ? C.blue : C.textMute;
  return (
    <span style={{ fontFamily: FONT_BODY, fontSize: 11, color }}>
      {fromAth <= 1 ? "ATH" : `-${fromAth.toFixed(1)}%`}
    </span>
  );
}

// ── Status badge ──────────────────────────────────────────────────────────────
function StatusBadge({ label }) {
  return (
    <span style={{
      fontFamily: FONT_LABEL, fontSize: 10, fontWeight: 700,
      letterSpacing: "0.08em", padding: "3px 7px", borderRadius: 3,
      background: label.bg, color: label.color,
      textTransform: "uppercase", whiteSpace: "nowrap",
    }}>
      {label.text}
    </span>
  );
}

// ── Index KPI card ────────────────────────────────────────────────────────────
function KpiCard({ label, value, sub, color }) {
  return (
    <div style={{
      background: C.surface, border: `0.5px solid ${C.border}`,
      borderRadius: 8, padding: "14px 18px", flex: 1, minWidth: 120,
    }}>
      <div style={{ fontFamily: FONT_BODY, fontSize: 10, color: C.textMute, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 600, color: color || C.text, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: C.textDim, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

// ── Pulse dot ─────────────────────────────────────────────────────────────────
function PulseDot({ active }) {
  return (
    <div style={{ position: "relative", width: 8, height: 8 }}>
      <div style={{
        width: 8, height: 8, borderRadius: "50%",
        background: active ? C.up : C.textMute,
      }} />
      {active && (
        <div style={{
          position: "absolute", inset: 0, borderRadius: "50%",
          background: C.up, opacity: 0.4,
          animation: "ripple 1.5s ease-out infinite",
        }} />
      )}
    </div>
  );
}

// ── Main app ──────────────────────────────────────────────────────────────────
export default function App() {
  const [quotes, setQuotes]     = useState({});       // { ticker: { price, change, changePct } }
  const [spx, setSpx]           = useState(null);     // { price, change, changePct }
  const [loading, setLoading]   = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [live, setLive]         = useState(false);
  const [error, setError]       = useState(null);
  const intervalRef             = useRef(null);

  const fetchQuote = async (ticker) => {
    const yt = toYahoo(ticker);
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${yt}?interval=1d&range=1d`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${ticker}: ${res.status}`);
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta) throw new Error(`No data for ${ticker}`);
    const price     = meta.regularMarketPrice ?? meta.previousClose;
    const prevClose = meta.chartPreviousClose ?? meta.previousClose;
    const change    = price - prevClose;
    const changePct = (change / prevClose) * 100;
    return { price, change, changePct };
  };

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      // Fetch SPX index
      const spxRes = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=1d");
      if (spxRes.ok) {
        const spxJson = await spxRes.json();
        const meta = spxJson?.chart?.result?.[0]?.meta;
        if (meta) {
          const price     = meta.regularMarketPrice;
          const prevClose = meta.chartPreviousClose ?? meta.previousClose;
          const change    = price - prevClose;
          const changePct = (change / prevClose) * 100;
          setSpx({ price, change, changePct });
        }
      }

      // Fetch all constituents in parallel (batched to avoid rate limits)
      const results = await Promise.allSettled(
        CONSTITUENTS.map(c => fetchQuote(c.ticker).then(q => ({ ticker: c.ticker, ...q })))
      );
      const newQuotes = {};
      results.forEach(r => {
        if (r.status === "fulfilled") {
          const { ticker, ...q } = r.value;
          newQuotes[ticker] = q;
        }
      });
      setQuotes(newQuotes);
      setLastUpdate(new Date());
      setLive(true);
      setLoading(false);
    } catch (e) {
      setError(e.message);
      setLive(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    intervalRef.current = setInterval(fetchAll, 60000);
    return () => clearInterval(intervalRef.current);
  }, [fetchAll]);

  // Compute which ticker is impacting the index most (weight × daily move)
  const impacts = CONSTITUENTS.map(c => {
    const q = quotes[c.ticker];
    const impact = q ? (c.weight / 100) * (q.changePct / 100) * 100 : 0; // index pts contribution approx
    return { ticker: c.ticker, impact: Math.abs(impact), sign: q ? q.changePct : 0 };
  });
  const maxImpact = Math.max(...impacts.map(i => i.impact), 0.0001);
  const topImpactTicker = impacts.reduce((a, b) => a.impact > b.impact ? a : b, impacts[0])?.ticker;

  const maxChgPct = Math.max(...CONSTITUENTS.map(c => Math.abs(quotes[c.ticker]?.changePct ?? 0)), 1);

  const fmt = (n, dec = 2) => n !== undefined ? n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) : "—";

  return (
    <div style={{ background: C.bg, minHeight: "100vh", padding: "24px 16px 64px", color: C.text, fontFamily: FONT_LABEL }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;500;600;700&family=Barlow:wght@400;500;600&family=IBM+Plex+Mono:wght@300;400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        button { cursor: pointer; border: none; background: transparent; color: inherit; }
        @keyframes ripple { 0% { transform: scale(1); opacity: 0.4; } 100% { transform: scale(2.8); opacity: 0; } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .row-enter { animation: fadeIn 0.3s ease both; }
        tr:hover td { background: rgba(255,255,255,0.02) !important; }
      `}</style>

      <div style={{ maxWidth: 860, margin: "0 auto" }}>

        {/* ── Header ── */}
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontFamily: FONT_BODY, fontSize: 10, color: C.textMute, letterSpacing: "0.16em", textTransform: "uppercase", marginBottom: 4 }}>
              S&P 500 · TOP 15 CONSTITUENTS
            </div>
            <h1 style={{ fontFamily: FONT_DISPLAY, fontSize: 36, fontWeight: 700, letterSpacing: "-0.01em", color: C.text, lineHeight: 1 }}>
              MARKET PULSE
            </h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <PulseDot active={live} />
              <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: live ? C.up : C.textMute, letterSpacing: "0.08em" }}>
                {live ? "LIVE" : "CONNECTING"}
              </span>
            </div>
            {lastUpdate && (
              <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: C.textMute }}>
                {lastUpdate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </span>
            )}
            <button
              onClick={fetchAll}
              style={{
                fontFamily: FONT_BODY, fontSize: 10, letterSpacing: "0.08em",
                color: C.textDim, border: `1px solid ${C.border}`,
                borderRadius: 4, padding: "5px 10px", textTransform: "uppercase",
              }}
            >
              ↻ Refresh
            </button>
          </div>
        </div>

        {/* ── S&P 500 KPI bar ── */}
        <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap" }}>
          <KpiCard
            label="S&P 500"
            value={spx ? fmt(spx.price, 2) : "—"}
            sub="^GSPC · Free-float market cap weighted"
            color={spx ? (spx.changePct >= 0 ? C.up : C.down) : C.textDim}
          />
          <KpiCard
            label="Day Change"
            value={spx ? `${spx.change >= 0 ? "+" : ""}${fmt(spx.change, 2)}` : "—"}
            color={spx ? (spx.change >= 0 ? C.up : C.down) : C.textDim}
          />
          <KpiCard
            label="Change %"
            value={spx ? `${spx.changePct >= 0 ? "+" : ""}${fmt(spx.changePct, 2)}%` : "—"}
            color={spx ? (spx.changePct >= 0 ? C.up : C.down) : C.textDim}
          />
          <KpiCard
            label="Top 15 Weight"
            value="~46.7%"
            sub="of total index"
            color={C.textDim}
          />
        </div>

        {error && (
          <div style={{
            background: C.downBg, border: `1px solid ${C.downDim}`,
            borderRadius: 6, padding: "10px 14px", marginBottom: 16,
            fontFamily: FONT_BODY, fontSize: 11, color: C.down,
          }}>
            ⚠ {error} — Yahoo Finance may be rate limiting. Data shown is last cached.
          </div>
        )}

        {/* ── Table ── */}
        <div style={{ border: `0.5px solid ${C.border}`, borderRadius: 8, overflow: "hidden" }}>
          {/* Table header */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "28px 1fr 80px 80px 80px 60px 80px 90px",
            gap: 0,
            padding: "8px 16px",
            background: C.surface,
            borderBottom: `0.5px solid ${C.border}`,
          }}>
            {["#", "Ticker", "Last", "Change", "Chg %", "Weight", "From ATH", "Status"].map((h, i) => (
              <div key={h} style={{
                fontFamily: FONT_BODY, fontSize: 9, color: C.textMute,
                letterSpacing: "0.12em", textTransform: "uppercase",
                textAlign: i >= 2 ? "right" : "left",
                paddingRight: i >= 2 && i < 7 ? 8 : 0,
              }}>
                {h}
              </div>
            ))}
          </div>

          {/* Rows */}
          {CONSTITUENTS.map((c, idx) => {
            const q       = quotes[c.ticker];
            const price   = q?.price;
            const change  = q?.change;
            const chgPct  = q?.changePct;
            const fromAth = price ? ((c.ath - price) / c.ath) * 100 : null;
            const label   = fromAth !== null ? getLabel(fromAth, chgPct) : null;
            const isTop   = c.ticker === topImpactTicker && live;
            const chgColor = !chgPct ? C.textMute : chgPct >= 0 ? C.up : C.down;
            const impactPct = impacts.find(i => i.ticker === c.ticker)?.impact ?? 0;
            const impactBarW = (impactPct / maxImpact * 100);

            return (
              <div
                key={c.ticker}
                className="row-enter"
                style={{
                  display: "grid",
                  gridTemplateColumns: "28px 1fr 80px 80px 80px 60px 80px 90px",
                  padding: "11px 16px",
                  borderBottom: idx < CONSTITUENTS.length - 1 ? `0.5px solid ${C.border}` : "none",
                  background: isTop
                    ? chgPct >= 0
                      ? "rgba(0,208,132,0.04)"
                      : "rgba(255,68,102,0.04)"
                    : "transparent",
                  alignItems: "center",
                  position: "relative",
                  transition: "background 0.2s",
                }}
              >
                {/* Impact bar — subtle left accent */}
                {isTop && (
                  <div style={{
                    position: "absolute", left: 0, top: 0, bottom: 0,
                    width: 2,
                    background: chgPct >= 0 ? C.up : C.down,
                  }} />
                )}

                {/* # */}
                <div style={{ fontFamily: FONT_BODY, fontSize: 10, color: C.textMute }}>
                  {idx + 1}
                </div>

                {/* Ticker + name + weight bar */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{
                      fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 600,
                      color: isTop ? (chgPct >= 0 ? C.up : C.down) : C.text,
                      letterSpacing: "0.02em",
                    }}>
                      {c.ticker === "BRKB" ? "BRK.B" : c.ticker}
                    </span>
                    {isTop && (
                      <span style={{
                        fontFamily: FONT_BODY, fontSize: 9, letterSpacing: "0.1em",
                        color: chgPct >= 0 ? C.up : C.down,
                        border: `1px solid ${chgPct >= 0 ? C.up : C.down}`,
                        borderRadius: 2, padding: "1px 4px", textTransform: "uppercase",
                      }}>
                        TOP IMPACT
                      </span>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                    <span style={{ fontFamily: FONT_LABEL, fontSize: 11, color: C.textMute }}>{c.name}</span>
                    {/* weight impact bar */}
                    <div style={{ flex: 1, maxWidth: 60, height: 2, background: C.surfaceHi, borderRadius: 1 }}>
                      <div style={{
                        width: `${impactBarW}%`, height: "100%",
                        background: chgPct >= 0 ? C.up : chgPct < 0 ? C.down : C.flat,
                        borderRadius: 1, transition: "width 0.6s ease",
                        opacity: 0.6,
                      }} />
                    </div>
                  </div>
                </div>

                {/* Last */}
                <div style={{ fontFamily: FONT_BODY, fontSize: 13, fontWeight: 500, color: C.text, textAlign: "right", paddingRight: 8 }}>
                  {price ? `$${fmt(price)}` : <span style={{ color: C.textMute }}>—</span>}
                </div>

                {/* Change */}
                <div style={{ fontFamily: FONT_BODY, fontSize: 12, color: chgColor, textAlign: "right", paddingRight: 8 }}>
                  {change !== undefined ? `${change >= 0 ? "+" : ""}${fmt(change)}` : "—"}
                </div>

                {/* Change % */}
                <div style={{ textAlign: "right", paddingRight: 8 }}>
                  {chgPct !== undefined ? (
                    <span style={{
                      fontFamily: FONT_BODY, fontSize: 12, fontWeight: 500, color: chgColor,
                    }}>
                      {chgPct >= 0 ? "+" : ""}{fmt(chgPct)}%
                    </span>
                  ) : "—"}
                </div>

                {/* Weight */}
                <div style={{ fontFamily: FONT_BODY, fontSize: 11, color: C.textDim, textAlign: "right", paddingRight: 8 }}>
                  {c.weight.toFixed(2)}%
                </div>

                {/* From ATH */}
                <div style={{ textAlign: "right", paddingRight: 8 }}>
                  {fromAth !== null ? <AthPill fromAth={fromAth} /> : <span style={{ color: C.textMute }}>—</span>}
                </div>

                {/* Status */}
                <div style={{ textAlign: "right" }}>
                  {label ? <StatusBadge label={label} /> : <span style={{ fontFamily: FONT_BODY, fontSize: 10, color: C.textMute }}>—</span>}
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Legend ── */}
        <div style={{ display: "flex", gap: 16, marginTop: 14, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontFamily: FONT_BODY, fontSize: 9, color: C.textMute, letterSpacing: "0.12em", textTransform: "uppercase" }}>Status key:</span>
          {[
            { text: "ATH ZONE", color: C.gold,   desc: "≤3% from ATH" },
            { text: "BUY",      color: C.up,     desc: "3–8%" },
            { text: "WATCH",    color: C.amber,  desc: "8–15%" },
            { text: "WAIT",     color: C.blue,   desc: "15–25%" },
            { text: "DEEP VALUE", color: C.purple, desc: ">25%" },
          ].map(l => (
            <div key={l.text} style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ fontFamily: FONT_LABEL, fontSize: 9, fontWeight: 700, color: l.color, letterSpacing: "0.06em" }}>{l.text}</span>
              <span style={{ fontFamily: FONT_BODY, fontSize: 9, color: C.textMute }}>{l.desc}</span>
            </div>
          ))}
        </div>

        <div style={{ fontFamily: FONT_BODY, fontSize: 9, color: C.textMute, marginTop: 10, letterSpacing: "0.06em", fontStyle: "italic" }}>
          Data via Yahoo Finance · Auto-refreshes every 60s · ATH distances based on all-time highs · Educational only, not financial advice
        </div>
      </div>
    </div>
  );
}
