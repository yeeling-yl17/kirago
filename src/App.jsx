import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

// ── Supabase ──────────────────────────────────────────────────────────────────
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// ── Constants ─────────────────────────────────────────────────────────────────
const HOME_CURRENCY = { country:"Singapore", code:"SGD", symbol:"S$", flag:"🇸🇬" };

const COUNTRY_CURRENCIES = [
  { country:"Singapore",     code:"SGD", symbol:"S$",  flag:"🇸🇬" },
  { country:"Japan",         code:"JPY", symbol:"¥",   flag:"🇯🇵" },
  { country:"Thailand",      code:"THB", symbol:"฿",   flag:"🇹🇭" },
  { country:"Malaysia",      code:"MYR", symbol:"RM",  flag:"🇲🇾" },
  { country:"Indonesia",     code:"IDR", symbol:"Rp",  flag:"🇮🇩" },
  { country:"Vietnam",       code:"VND", symbol:"₫",   flag:"🇻🇳" },
  { country:"Taiwan",        code:"TWD", symbol:"NT$", flag:"🇹🇼" },
  { country:"Hong Kong",     code:"HKD", symbol:"HK$", flag:"🇭🇰" },
  { country:"South Korea",   code:"KRW", symbol:"₩",   flag:"🇰🇷" },
  { country:"Philippines",   code:"PHP", symbol:"₱",   flag:"🇵🇭" },
  { country:"United States", code:"USD", symbol:"$",   flag:"🇺🇸" },
  { country:"United Kingdom",code:"GBP", symbol:"£",   flag:"🇬🇧" },
  { country:"Eurozone",      code:"EUR", symbol:"€",   flag:"🇪🇺" },
  { country:"Australia",     code:"AUD", symbol:"A$",  flag:"🇦🇺" },
  { country:"Canada",        code:"CAD", symbol:"CA$", flag:"🇨🇦" },
  { country:"Switzerland",   code:"CHF", symbol:"Fr",  flag:"🇨🇭" },
  { country:"India",         code:"INR", symbol:"₹",   flag:"🇮🇳" },
  { country:"China",         code:"CNY", symbol:"¥",   flag:"🇨🇳" },
  { country:"UAE",           code:"AED", symbol:"د.إ", flag:"🇦🇪" },
  { country:"Mexico",        code:"MXN", symbol:"MX$", flag:"🇲🇽" },
  { country:"Brazil",        code:"BRL", symbol:"R$",  flag:"🇧🇷" },
  { country:"South Africa",  code:"ZAR", symbol:"R",   flag:"🇿🇦" },
  { country:"Norway",        code:"NOK", symbol:"kr",  flag:"🇳🇴" },
  { country:"Sweden",        code:"SEK", symbol:"kr",  flag:"🇸🇪" },
  { country:"New Zealand",   code:"NZD", symbol:"NZ$", flag:"🇳🇿" },
];

const FALLBACK_SGD = {
  SGD:1, JPY:0.009, THB:0.038, USD:1.34, GBP:1.70, EUR:1.46,
  AUD:0.88, CAD:0.99, CHF:1.49, MXN:0.078, INR:0.016, CNY:0.185,
  BRL:0.27, KRW:0.001, AED:0.365, ZAR:0.073, NOK:0.126, SEK:0.129,
  NZD:0.815, MYR:0.30, IDR:0.000085, VND:0.000053, TWD:0.042, HKD:0.172, PHP:0.024,
};

const FRANKFURTER_OK = new Set(["USD","EUR","GBP","JPY","CAD","AUD","CHF","NOK","SEK","NZD","KRW","HKD","TWD","INR","CNY","THB","MXN","BRL","ZAR","AED","MYR","PHP","IDR"]);
const rateCache = {};

async function fetchRates(date, codes) {
  const needed = codes.filter(c => c !== "SGD" && FRANKFURTER_OK.has(c));
  if (!needed.length) return;
  if (rateCache[date] && needed.every(c => rateCache[date][c] !== undefined)) return;
  try {
    const url = `https://api.frankfurter.dev/v1/${date}?base=SGD&symbols=${needed.join(",")}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    if (!rateCache[date]) rateCache[date] = { SGD: 1 };
    Object.entries(data.rates || {}).forEach(([code, rate]) => { rateCache[date][code] = 1 / rate; });
    rateCache[date].SGD = 1;
  } catch (_) {}
}

const toSGD = (amt, code) => amt * (FALLBACK_SGD[code] ?? 1);
const toSGDLive = (amt, code, date, cache) => { const r = cache?.[date]?.[code] ?? FALLBACK_SGD[code] ?? 1; return amt * r; };
const fmtSGD = (n) => (n < 0 ? "-" : "") + "S$" + Math.abs(n).toFixed(2);
const fmtC = (n, code) => {
  const sym = COUNTRY_CURRENCIES.find(c => c.code === code)?.symbol ?? code;
  const dec = ["JPY","KRW","IDR","VND"].includes(code) ? 0 : 2;
  return (n < 0 ? "-" : "") + sym + Math.abs(n).toFixed(dec);
};

const CATEGORIES = [
  { id:"transport",  label:"Transport",  icon:"✈️",  color:"#3b82f6" },
  { id:"hotel",      label:"Hotel",      icon:"🏨",  color:"#8b5cf6" },
  { id:"food",       label:"Food",       icon:"🍽️", color:"#f97316" },
  { id:"activities", label:"Activities", icon:"🎭",  color:"#10b981" },
  { id:"other",      label:"Other",      icon:"📦",  color:"#94a3b8" },
];

const AVATAR_COLORS = ["#f87171","#fb923c","#fbbf24","#34d399","#38bdf8","#818cf8","#e879f9","#f472b6","#a3e635","#2dd4bf"];
const AVATARS = ["🧑","👩","👨","🧔","👱","🧕","👴","👵","🧒","👦","👧"];

function minimize(balances) {
  const creds = [], debts = [];
  Object.entries(balances).forEach(([id, b]) => {
    if (b > 0.005) creds.push({ id, amt: b });
    if (b < -0.005) debts.push({ id, amt: -b });
  });
  creds.sort((a,b) => b.amt - a.amt); debts.sort((a,b) => b.amt - a.amt);
  const txns = []; let i = 0, j = 0;
  while (i < creds.length && j < debts.length) {
    const pay = Math.min(creds[i].amt, debts[j].amt);
    txns.push({ from: debts[j].id, to: creds[i].id, amt: pay });
    creds[i].amt -= pay; debts[j].amt -= pay;
    if (creds[i].amt < 0.005) i++;
    if (debts[j].amt < 0.005) j++;
  }
  return txns;
}

function exportCSV(expenses, tripName, members) {
  const mm = Object.fromEntries(members.map(m => [m.id, m.name]));
  const rows = [
    ["Date","Trip","Category","Note","Country","Currency","Amount","SGD Est","Paid By","Split Among"],
    ...expenses.map(e => [e.date, tripName, e.category, e.note, e.country, e.currency, e.amount,
      toSGD(e.amount, e.currency).toFixed(2), mm[e.paid_by]??"—", (e.split_among||[]).map(id=>mm[id]).join("; ")])
  ];
  const csv = rows.map(r => r.map(v => `"${v}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type:"text/csv" }));
  a.download = "kirago_expenses.csv"; a.click();
}

async function uploadReceipt(file, tripId) {
  const ext = file.name.split(".").pop();
  const path = `${tripId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("receipts").upload(path, file, { upsert:true });
  if (error) return null;
  const { data } = supabase.storage.from("receipts").getPublicUrl(path);
  return data?.publicUrl ?? null;
}

// ── Sub-components ────────────────────────────────────────────────────────────
function Avatar({ member, size=32, showName=false }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
      <div style={{ width:size, height:size, borderRadius:"50%", background:member.color,
        display:"flex", alignItems:"center", justifyContent:"center",
        fontSize:size*0.44, flexShrink:0, border:"2px solid rgba(0,0,0,0.06)" }}>
        {member.avatar}
      </div>
      {showName && <div style={{ fontSize:10, color:"#78716c", whiteSpace:"nowrap" }}>{member.name.split(" ")[0]}</div>}
    </div>
  );
}

function AvatarStack({ ids, members, max=4 }) {
  const shown = ids.slice(0, max), rest = ids.length - max;
  return (
    <div style={{ display:"flex" }}>
      {shown.map((id, i) => { const m = members.find(x => x.id === id); if (!m) return null;
        return <div key={id} style={{ marginLeft:i===0?0:-8, zIndex:shown.length-i }}><Avatar member={m} size={20}/></div>; })}
      {rest > 0 && <div style={{ width:20, height:20, borderRadius:"50%", background:"#e7e5e0",
        border:"2px solid #fff", display:"flex", alignItems:"center", justifyContent:"center",
        fontSize:8, color:"#78716c", marginLeft:-8 }}>+{rest}</div>}
    </div>
  );
}

function DonutChart({ data, total }) {
  const size=150, r=55, stroke=20, circ=2*Math.PI*r; let off=0;
  const slices = data.map(d => { const dash=(d.sgd/total)*circ; const s={...d,dash,gap:circ-dash,off}; off+=dash; return s; });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f4f2ee" strokeWidth={stroke}/>
      {slices.map((s,i) => <circle key={i} cx={size/2} cy={size/2} r={r} fill="none" stroke={s.color}
        strokeWidth={stroke} strokeDasharray={`${s.dash} ${s.gap}`} strokeDashoffset={circ/4-s.off}/>)}
      <text x={size/2} y={size/2-7} textAnchor="middle" fill="#a8a29e" fontSize={9} fontFamily="DM Sans,sans-serif">SGD Total</text>
      <text x={size/2} y={size/2+10} textAnchor="middle" fill="#1c1917" fontSize={12} fontWeight="700" fontFamily="DM Sans,sans-serif">{fmtSGD(total)}</text>
    </svg>
  );
}

// ── CSS ───────────────────────────────────────────────────────────────────────
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;500;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{background:#f4f2ee}
.app{min-height:100vh;background:#f4f2ee;font-family:'DM Sans',sans-serif;color:#1c1917}
.hdr{background:#fff;border-bottom:1.5px solid #e7e5e0;padding:16px 18px 0;position:sticky;top:0;z-index:10;box-shadow:0 1px 6px rgba(0,0,0,0.05)}
.hdr-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.logo{font-family:'Syne',sans-serif;font-weight:800;font-size:19px;color:#2563eb;letter-spacing:-.5px}
.tabs{display:flex}
.tab{flex:1;text-align:center;padding:9px 0;font-size:11px;font-weight:700;color:#a8a29e;cursor:pointer;border-bottom:2.5px solid transparent;transition:all .2s;text-transform:uppercase;letter-spacing:.04em}
.tab.on{color:#2563eb;border-bottom-color:#2563eb}
.body{padding:18px;max-width:480px;margin:0 auto;padding-bottom:40px}
.card{background:#fff;border:1.5px solid #e7e5e0;border-radius:16px;padding:16px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,0.04)}
.ctitle{font-family:'Syne',sans-serif;font-size:14px;font-weight:700;color:#1c1917;margin-bottom:12px}
.lbl{font-size:10px;font-weight:700;letter-spacing:.09em;color:#a8a29e;text-transform:uppercase;margin-bottom:6px}
.inp{width:100%;background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:10px;padding:10px 13px;color:#1c1917;font-size:14px;font-family:'DM Sans',sans-serif;outline:none;transition:border-color .2s}
.inp:focus{border-color:#2563eb;background:#fff}
select.inp{cursor:pointer}
.cat-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.cat-btn{background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:11px;padding:9px 3px;text-align:center;cursor:pointer;transition:all .18s}
.cat-btn.on{border-color:var(--cc);background:color-mix(in srgb,var(--cc) 10%,#fff)}
.cat-ico{font-size:18px;margin-bottom:3px}
.cat-lbl{font-size:9px;color:#a8a29e;font-weight:700}
.cat-btn.on .cat-lbl{color:var(--cc)}
.amt-row{display:flex;gap:8px;align-items:center}
.cur-badge{background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:10px;padding:10px 12px;font-size:13px;color:#78716c;white-space:nowrap;font-weight:600}
.cur-badge.home{border-color:#16a34a;color:#15803d;background:#f0fdf4}
.hint-txt{font-size:11px;color:#a8a29e;margin-top:5px}
.payer-grid{display:flex;gap:8px;flex-wrap:wrap}
.payer-btn{display:flex;align-items:center;gap:6px;background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:99px;padding:6px 12px;font-size:12px;cursor:pointer;color:#78716c;transition:all .18s;font-weight:500}
.payer-btn.on{border-color:#2563eb;color:#1d4ed8;background:#eff6ff;font-weight:600}
.split-grid{display:flex;gap:12px;flex-wrap:wrap}
.split-btn{display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;opacity:.35;transition:opacity .18s}
.split-btn.on{opacity:1}
.split-chk{width:15px;height:15px;border-radius:50%;border:2px solid #d6d3d1;display:flex;align-items:center;justify-content:center;font-size:8px;transition:all .18s}
.split-btn.on .split-chk{background:#2563eb;border-color:#2563eb;color:#fff}
.rcpt-zone{border:1.5px dashed #d6d3d1;border-radius:10px;padding:12px;text-align:center;cursor:pointer;color:#a8a29e;font-size:12px;transition:border-color .2s}
.rcpt-zone:hover{border-color:#2563eb;color:#2563eb}
.rcpt-img{width:100%;max-height:120px;object-fit:cover;border-radius:9px;margin-top:8px;cursor:pointer}
.add-btn{width:100%;background:linear-gradient(135deg,#1d4ed8,#3b82f6);color:#fff;border:none;border-radius:12px;padding:13px;font-size:15px;font-weight:700;font-family:'Syne',sans-serif;cursor:pointer;transition:all .2s;box-shadow:0 3px 10px rgba(37,99,235,0.28)}
.add-btn:hover{filter:brightness(1.07)}
.add-btn:disabled{opacity:.5;cursor:not-allowed}
.exp-row{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:1px solid #f5f4f0}
.exp-row:last-child{border-bottom:none}
.exp-ico{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
.exp-info{flex:1;min-width:0}
.exp-name{font-size:13px;font-weight:600;color:#1c1917}
.exp-meta{font-size:10px;color:#a8a29e;margin-top:2px;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.exp-right{text-align:right;flex-shrink:0}
.exp-amt{font-size:13px;font-weight:700}
.icon-btn{background:none;border:none;color:#d6d3d1;cursor:pointer;font-size:14px;padding:3px;transition:color .2s}
.icon-btn:hover{color:#ef4444}
.icon-btn.edit:hover{color:#2563eb}
.mem-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #f5f4f0}
.mem-row:last-child{border-bottom:none}
.add-mem{width:100%;background:#fafaf9;border:1.5px dashed #d6d3d1;border-radius:10px;padding:10px;font-size:13px;color:#a8a29e;cursor:pointer;transition:all .2s;font-weight:500;margin-top:2px}
.add-mem:hover{border-color:#2563eb;color:#2563eb;background:#eff6ff}
.donut-wrap{display:flex;justify-content:center;margin:4px 0 14px}
.bar-row{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.bar-track{flex:1;height:6px;background:#f4f2ee;border-radius:99px;overflow:hidden}
.bar-fill{height:100%;border-radius:99px;transition:width .5s}
.bar-val{font-size:13px;font-weight:700;min-width:72px;text-align:right}
.settle-card{background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:14px;padding:14px;margin-bottom:8px;display:flex;align-items:center;gap:10px;transition:all .2s;flex-wrap:wrap}
.settle-card.paid{background:#f0fdf4;border-color:#bbf7d0;opacity:.8}
.settle-arr{font-size:18px}
.settle-info{flex:1;min-width:80px}
.settle-lbl{font-size:12px;color:#78716c;margin-bottom:3px;font-weight:600}
.settle-amt{font-size:18px;font-weight:700;font-family:'Syne',sans-serif}
.mark-paid-btn{background:#eff6ff;border:1.5px solid #bfdbfe;border-radius:8px;padding:6px 10px;font-size:11px;color:#1d4ed8;cursor:pointer;font-weight:700;white-space:nowrap;transition:all .2s}
.mark-paid-btn:hover{background:#dbeafe}
.mark-paid-btn.done{background:#dcfce7;border-color:#bbf7d0;color:#15803d;cursor:default}
.archive-btn{width:100%;background:linear-gradient(135deg,#15803d,#16a34a);color:#fff;border:none;border-radius:12px;padding:13px;font-size:15px;font-weight:700;font-family:'Syne',sans-serif;cursor:pointer;margin-top:12px;box-shadow:0 3px 10px rgba(22,163,74,0.28)}
.stat-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
.stat-card{background:#fff;border:1.5px solid #e7e5e0;border-radius:12px;padding:13px}
.stat-val{font-family:'Syne',sans-serif;font-size:17px;font-weight:700;color:#1c1917}
.stat-lbl{font-size:10px;color:#a8a29e;margin-top:3px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
.export-btn{width:100%;background:#fff;border:1.5px solid #bfdbfe;border-radius:11px;padding:12px;font-size:13px;color:#2563eb;cursor:pointer;font-family:'Syne',sans-serif;font-weight:700;transition:all .2s;margin-top:4px}
.export-btn:hover{background:#eff6ff}
.share-btn{background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:11px;padding:7px 13px;font-size:12px;color:#15803d;cursor:pointer;font-weight:700;white-space:nowrap}
.share-btn:hover{background:#dcfce7}
.archived-badge{background:#fef3c7;border:1px solid #fde68a;border-radius:6px;padding:2px 8px;font-size:10px;color:#92400e;font-weight:700}
.readonly-banner{background:#fef3c7;border:1.5px solid #fde68a;border-radius:12px;padding:10px 14px;font-size:12px;color:#92400e;font-weight:600;margin-bottom:12px;text-align:center}
.home-badge{background:#dcfce7;border:1px solid #bbf7d0;border-radius:6px;padding:2px 7px;font-size:10px;color:#15803d;font-weight:700}
.rate-badge{font-size:10px;color:#a8a29e;background:#fafaf9;border:1px solid #e7e5e0;border-radius:6px;padding:3px 8px;font-weight:500;display:inline-block;margin-bottom:10px}
.cur-header{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.cur-divider{flex:1;height:1px;background:#e7e5e0}
.empty{color:#d6d3d1;text-align:center;padding:30px 0;font-size:13px}
.faint{font-size:12px;color:#a8a29e;font-style:italic}
.overlay{position:fixed;inset:0;background:rgba(28,25,23,.4);z-index:50;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(3px)}
.modal{background:#fff;border:1.5px solid #e7e5e0;border-radius:20px;padding:22px;width:100%;max-width:360px;max-height:90vh;overflow-y:auto;box-shadow:0 8px 30px rgba(0,0,0,0.12)}
.modal-title{font-family:'Syne',sans-serif;font-weight:700;font-size:16px;margin-bottom:16px;color:#1c1917}
.modal-actions{display:flex;gap:8px;margin-top:16px}
.btn-sec{flex:1;background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:10px;padding:11px;font-size:13px;color:#78716c;cursor:pointer;font-weight:600}
.btn-pri{flex:1;background:#2563eb;border:none;border-radius:10px;padding:11px;font-size:13px;font-weight:700;color:#fff;cursor:pointer}
.sec-lbl{font-size:10px;color:#a8a29e;text-transform:uppercase;letter-spacing:.09em;margin:10px 0 6px;font-weight:700}
.av-grid{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.av-opt{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;cursor:pointer;border:2px solid transparent;transition:all .18s}
.av-opt.on{border-color:#1c1917;transform:scale(1.1)}
.col-grid{display:flex;gap:7px;flex-wrap:wrap}
.col-opt{width:24px;height:24px;border-radius:50%;cursor:pointer;border:2px solid transparent;transition:all .18s}
.col-opt.on{border-color:#1c1917;transform:scale(1.2)}
.sgd-toggle{display:flex;align-items:center;gap:8px;background:#f0fdf4;border:1.5px solid #bbf7d0;border-radius:10px;padding:8px 12px;cursor:pointer;margin-bottom:8px;transition:all .2s}
.sgd-toggle.on{background:#dcfce7;border-color:#16a34a}
.sgd-dot{width:16px;height:16px;border-radius:50%;border:2px solid #d6d3d1;display:flex;align-items:center;justify-content:center;font-size:8px;background:#fff;transition:all .2s}
.sgd-toggle.on .sgd-dot{background:#16a34a;border-color:#16a34a;color:#fff}
.toast{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);background:#16a34a;color:#fff;padding:9px 22px;border-radius:99px;font-size:12px;font-weight:700;z-index:999;pointer-events:none;box-shadow:0 4px 14px rgba(22,163,74,0.4);animation:fu .3s ease}
@keyframes fu{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
.loading{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;gap:12px;font-size:14px;color:#a8a29e}
.spinner{width:32px;height:32px;border:3px solid #e7e5e0;border-top-color:#2563eb;border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.hero{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;padding:30px 18px 16px;text-align:center;gap:14px}
.hero-logo{font-family:'Syne',sans-serif;font-weight:800;font-size:32px;color:#2563eb}
.hero-sub{font-size:14px;color:#78716c;max-width:280px;line-height:1.5}
.hero-inp{width:100%;max-width:320px;background:#fafaf9;border:1.5px solid #e7e5e0;border-radius:12px;padding:12px 16px;color:#1c1917;font-size:15px;font-family:'DM Sans',sans-serif;outline:none;transition:border-color .2s;text-align:center}
.hero-inp:focus{border-color:#2563eb;background:#fff}
.hero-btn{width:100%;max-width:320px;background:linear-gradient(135deg,#1d4ed8,#3b82f6);color:#fff;border:none;border-radius:12px;padding:14px;font-size:15px;font-weight:700;font-family:'Syne',sans-serif;cursor:pointer;box-shadow:0 3px 10px rgba(37,99,235,0.28)}
.trip-card{background:#fff;border:1.5px solid #e7e5e0;border-radius:14px;padding:14px 16px;margin-bottom:8px;cursor:pointer;transition:all .18s;display:flex;align-items:center;gap:12px}
.trip-card:hover{border-color:#2563eb;background:#eff6ff}
.past-lbl{font-size:10px;color:#a8a29e;text-transform:uppercase;letter-spacing:.09em;font-weight:700;margin:16px 0 8px;padding:0 2px}
`;

// ── Expense Form (top-level to avoid focus loss) ──────────────────────────────
function ExpForm({ f, set, toggleSplitFn, onSubmit, submitLabel, members, myMemberId, tripCountry, submitting, tripId, readOnly }) {
  const fileRef = useRef();
  const [uploading, setUploading] = useState(false);
  const cur = f.useHome ? HOME_CURRENCY : (COUNTRY_CURRENCIES.find(c => c.country === f.country) ?? tripCountry);

  async function handleFile(e) {
    const file = e.target.files[0]; if (!file) return;
    setUploading(true);
    const url = await uploadReceipt(file, tripId);
    if (url) set(p => ({ ...p, receiptUrl:url }));
    setUploading(false);
  }

  if (readOnly) return null;

  return (<>
    <div className="card">
      <div className="lbl">Date</div>
      <input type="date" className="inp" value={f.date} onChange={e => set(p => ({ ...p, date:e.target.value }))}/>
    </div>
    <div className="card">
      <div className="lbl">Category</div>
      <div className="cat-grid">
        {CATEGORIES.map(cat => (
          <div key={cat.id} className={`cat-btn ${f.category===cat.id?"on":""}`}
            style={{"--cc":cat.color}} onClick={() => set(p => ({ ...p, category:cat.id }))}>
            <div className="cat-ico">{cat.icon}</div>
            <div className="cat-lbl">{cat.label}</div>
          </div>
        ))}
      </div>
    </div>
    <div className="card">
      <div className="lbl">Currency</div>
      <div className={`sgd-toggle ${f.useHome?"on":""}`} onClick={() => set(p => ({ ...p, useHome:!p.useHome }))}>
        <div className="sgd-dot">{f.useHome?"✓":""}</div>
        <div style={{ flex:1, fontSize:12, color:f.useHome?"#15803d":"#78716c" }}>Paid in home currency (SGD)</div>
        <span className="home-badge">S$</span>
      </div>
      {!f.useHome && (
        <select className="inp" value={f.country} onChange={e => set(p => ({ ...p, country:e.target.value }))}>
          {COUNTRY_CURRENCIES.map(c => <option key={c.code} value={c.country}>{c.flag} {c.country} — {c.code}</option>)}
        </select>
      )}
    </div>
    <div className="card">
      <div className="lbl">Amount</div>
      <div className="amt-row">
        <div className={`cur-badge ${f.useHome?"home":""}`}>{cur.flag} {cur.symbol}</div>
        <input type="number" className="inp" placeholder="0.00" value={f.amount}
          onChange={e => set(p => ({ ...p, amount:e.target.value }))} min="0" step="0.01"/>
      </div>
      {f.amount && !isNaN(+f.amount) && (
        <div className="hint-txt">{fmtC(+f.amount, cur.code)} · ≈ {fmtSGD(toSGD(+f.amount, cur.code))} SGD</div>
      )}
    </div>
    <div className="card">
      <div className="lbl">Note</div>
      <input className="inp" placeholder="e.g. Ramen at Ichiran" value={f.note}
        onChange={e => set(p => ({ ...p, note:e.target.value }))}/>
    </div>
    <div className="card">
      <div className="lbl">Paid by</div>
      {members.length === 0 ? <p className="faint">Add members first.</p>
        : <div className="payer-grid">
            {members.map(m => (
              <div key={m.id} className={`payer-btn ${f.paidBy===m.id?"on":""}`} onClick={() => set(p => ({ ...p, paidBy:m.id }))}>
                <Avatar member={m} size={20}/>
                {m.name.split(" ")[0]}{m.id===myMemberId?" (me)":""}
              </div>
            ))}
          </div>
      }
    </div>
    <div className="card">
      <div className="lbl">Split among</div>
      {members.length === 0 ? <p className="faint">Add members first.</p>
        : <>
            <div className="split-grid">
              {members.map(m => {
                const on = f.splitAmong.includes(m.id);
                return (
                  <div key={m.id} className={`split-btn ${on?"on":""}`} onClick={() => toggleSplitFn(m.id)}>
                    <Avatar member={m} size={34}/>
                    <div style={{ fontSize:10, color:on?"#1c1917":"#a8a29e" }}>{m.name.split(" ")[0]}</div>
                    <div className="split-chk">{on?"✓":""}</div>
                  </div>
                );
              })}
            </div>
            {f.splitAmong.length > 0 && f.amount && !isNaN(+f.amount) && (
              <div className="hint-txt" style={{ marginTop:8 }}>
                {fmtC(+f.amount/f.splitAmong.length, cur.code)} each · {f.splitAmong.length} {f.splitAmong.length===1?"person":"people"}
              </div>
            )}
          </>
      }
    </div>
    <div className="card">
      <div className="lbl">Receipt (optional)</div>
      <div className="rcpt-zone" onClick={() => fileRef.current.click()}>
        {uploading ? "⏳ Uploading…" : f.receiptUrl ? "📎 Receipt attached — tap to change" : "📷 Take photo or choose from library"}
      </div>
      {f.receiptUrl && <img src={f.receiptUrl} alt="receipt" className="rcpt-img" onClick={() => window.open(f.receiptUrl,"_blank")}/>}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display:"none" }} onChange={handleFile}/>
    </div>
    <button className="add-btn" onClick={onSubmit} disabled={submitting||uploading}>
      {submitting ? "Saving…" : submitLabel}
    </button>
  </>);
}

// ── Home Screen ───────────────────────────────────────────────────────────────
function HomeScreen({ onCreateTrip, onJoinTrip, pastTrips, onOpenTrip }) {
  const [tripName, setTripName] = useState("");
  const [country, setCountry]   = useState("Japan");
  const [yourName, setYourName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode]         = useState("create");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  useEffect(() => {
    const code = window._pendingTripCode;
    if (code) { setMode("join"); setJoinCode(code); }
  }, []);

  async function handleCreate() {
    if (!tripName.trim() || !yourName.trim()) { setError("Please fill in all fields."); return; }
    setLoading(true); setError("");
    await onCreateTrip(tripName.trim(), country, yourName.trim());
    setLoading(false);
  }

  async function handleJoin() {
    if (!yourName.trim() || !joinCode.trim()) { setError("Please fill in all fields."); return; }
    setLoading(true); setError("");
    const ok = await onJoinTrip(joinCode.trim(), yourName.trim());
    if (!ok) setError("Trip not found. Check the code and try again.");
    setLoading(false);
  }

  const activeTrips   = pastTrips.filter(t => !t.archived);
  const archivedTrips = pastTrips.filter(t => t.archived);

  return (
    <div style={{ maxWidth:400, margin:"0 auto" }}>
      <div className="hero">
        <div className="hero-logo">✦ Kira Go</div>
        <div className="hero-sub">Track group travel expenses together. No login needed.</div>
        <div style={{ display:"flex", gap:8 }}>
          <button onClick={() => setMode("create")} style={{ flex:1, padding:"8px 16px", borderRadius:99, border:"1.5px solid", borderColor:mode==="create"?"#2563eb":"#e7e5e0", background:mode==="create"?"#eff6ff":"#fafaf9", color:mode==="create"?"#1d4ed8":"#78716c", fontWeight:700, fontSize:13, cursor:"pointer" }}>Start a trip</button>
          <button onClick={() => setMode("join")} style={{ flex:1, padding:"8px 16px", borderRadius:99, border:"1.5px solid", borderColor:mode==="join"?"#2563eb":"#e7e5e0", background:mode==="join"?"#eff6ff":"#fafaf9", color:mode==="join"?"#1d4ed8":"#78716c", fontWeight:700, fontSize:13, cursor:"pointer" }}>Join a trip</button>
        </div>
        {mode === "create" ? (<>
          <input className="hero-inp" placeholder="Your name" value={yourName} onChange={e => setYourName(e.target.value)}/>
          <input className="hero-inp" placeholder="Trip name (e.g. Japan 2025)" value={tripName} onChange={e => setTripName(e.target.value)}/>
          <select className="hero-inp" value={country} onChange={e => setCountry(e.target.value)}>
            {COUNTRY_CURRENCIES.map(c => <option key={c.code} value={c.country}>{c.flag} {c.country}</option>)}
          </select>
          {error && <div style={{ color:"#ef4444", fontSize:12 }}>{error}</div>}
          <button className="hero-btn" onClick={handleCreate} disabled={loading}>{loading?"Creating…":"Create Trip →"}</button>
        </>) : (<>
          <input className="hero-inp" placeholder="Your name" value={yourName} onChange={e => setYourName(e.target.value)}/>
          <input className="hero-inp" placeholder="Paste trip code here" value={joinCode} onChange={e => setJoinCode(e.target.value.trim())}/>
          {error && <div style={{ color:"#ef4444", fontSize:12 }}>{error}</div>}
          <button className="hero-btn" onClick={handleJoin} disabled={loading}>{loading?"Joining…":"Join Trip →"}</button>
        </>)}
      </div>

      <div style={{ padding:"0 18px 40px" }}>
        {activeTrips.length > 0 && (<>
          <div className="past-lbl">Your recent trips</div>
          {activeTrips.map(t => {
            const tc = COUNTRY_CURRENCIES.find(c => c.country === t.country);
            return (
              <div key={t.id} className="trip-card" onClick={() => onOpenTrip(t.id)}>
                <span style={{ fontSize:24 }}>{tc?.flag??"🗺"}</span>
                <div style={{ flex:1 }}><div style={{ fontWeight:700, fontSize:14 }}>{t.name}</div><div style={{ fontSize:11, color:"#a8a29e" }}>{t.country}</div></div>
                <span style={{ fontSize:12, color:"#2563eb" }}>Open →</span>
              </div>
            );
          })}
        </>)}
        {archivedTrips.length > 0 && (<>
          <div className="past-lbl">Archived trips</div>
          {archivedTrips.map(t => {
            const tc = COUNTRY_CURRENCIES.find(c => c.country === t.country);
            return (
              <div key={t.id} className="trip-card" style={{ opacity:.65 }} onClick={() => onOpenTrip(t.id)}>
                <span style={{ fontSize:24 }}>{tc?.flag??"🗺"}</span>
                <div style={{ flex:1 }}><div style={{ fontWeight:700, fontSize:14 }}>{t.name}</div><div style={{ fontSize:11, color:"#a8a29e" }}>{t.country}</div></div>
                <span className="archived-badge">Archived</span>
              </div>
            );
          })}
        </>)}
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [appState, setAppState]       = useState("loading");
  const [trip, setTrip]               = useState(null);
  const [members, setMembers]         = useState([]);
  const [expenses, setExpenses]       = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [myMemberId, setMyMemberId]   = useState(null);
  const [pastTrips, setPastTrips]     = useState([]);
  const [view, setView]               = useState("log");
  const [liveRates, setLiveRates]     = useState({});
  const [ratesLoading, setRatesLoading] = useState(false);
  const [toast, setToast]             = useState("");
  const [showMemModal, setShowMemModal] = useState(false);
  const [editMemId, setEditMemId]     = useState(null);
  const [editExpense, setEditExpense] = useState(null);
  const [eForm, setEForm]             = useState(null);
  const [submitting, setSubmitting]   = useState(false);
  const [viewReceipt, setViewReceipt] = useState(null);

  const [form, setForm] = useState({
    date:new Date().toISOString().slice(0,10), category:"food", country:"Japan",
    useHome:false, amount:"", note:"", paidBy:"", splitAmong:[], receiptUrl:null,
  });
  const [mForm, setMForm] = useState({ name:"", avatar:AVATARS[0], color:AVATAR_COLORS[1] });

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("kirago_trips")||"[]");
    if (stored.length) loadPastTrips(stored);
    const params = new URLSearchParams(window.location.search);
    const code = params.get("trip");
    if (code) {
      const savedMe = localStorage.getItem("kirago_me_"+code);
      if (savedMe) { loadTrip(code, savedMe); return; }
      window._pendingTripCode = code; setAppState("home");
    } else {
      const lastTrip = localStorage.getItem("kirago_last_trip");
      const lastMe   = localStorage.getItem("kirago_me_"+lastTrip);
      if (lastTrip && lastMe) { loadTrip(lastTrip, lastMe); return; }
      setAppState("home");
    }
  }, []);

  async function loadPastTrips(ids) {
    if (!ids.length) return;
    const { data } = await supabase.from("trips").select("*").in("id", ids);
    if (data) setPastTrips(data);
  }

  async function loadTrip(tripId, memberId) {
    setAppState("loading");
    const { data: tripData } = await supabase.from("trips").select("*").eq("id", tripId).single();
    if (!tripData) { setAppState("home"); return; }
    const [{ data: mem }, { data: exp }, { data: set }] = await Promise.all([
      supabase.from("members").select("*").eq("trip_id", tripId).order("created_at"),
      supabase.from("expenses").select("*").eq("trip_id", tripId).order("created_at"),
      supabase.from("settlements").select("*").eq("trip_id", tripId),
    ]);
    setTrip(tripData); setMembers(mem??[]); setExpenses(exp??[]); setSettlements(set??[]);
    setMyMemberId(memberId); setAppState("trip");
    const stored = JSON.parse(localStorage.getItem("kirago_trips")||"[]");
    if (!stored.includes(tripId)) { stored.unshift(tripId); localStorage.setItem("kirago_trips", JSON.stringify(stored.slice(0,10))); }
    localStorage.setItem("kirago_last_trip", tripId);
    localStorage.setItem("kirago_me_"+tripId, memberId);
    loadPastTrips(JSON.parse(localStorage.getItem("kirago_trips")||"[]"));
    supabase.channel("trip_"+tripId)
      .on("postgres_changes",{event:"*",schema:"public",table:"expenses",   filter:`trip_id=eq.${tripId}`},()=>refreshExpenses(tripId))
      .on("postgres_changes",{event:"*",schema:"public",table:"members",    filter:`trip_id=eq.${tripId}`},()=>refreshMembers(tripId))
      .on("postgres_changes",{event:"*",schema:"public",table:"settlements",filter:`trip_id=eq.${tripId}`},()=>refreshSettlements(tripId))
      .subscribe();
  }

  async function refreshExpenses(id)    { const {data}=await supabase.from("expenses").select("*").eq("trip_id",id).order("created_at"); if(data) setExpenses(data); }
  async function refreshMembers(id)     { const {data}=await supabase.from("members").select("*").eq("trip_id",id).order("created_at"); if(data) setMembers(data); }
  async function refreshSettlements(id) { const {data}=await supabase.from("settlements").select("*").eq("trip_id",id); if(data) setSettlements(data); }

  async function handleCreateTrip(tripName, country, yourName) {
    const {data:t}=await supabase.from("trips").insert({name:tripName,country}).select().single(); if(!t) return;
    const {data:m}=await supabase.from("members").insert({trip_id:t.id,name:yourName,avatar:"👩",color:"#38bdf8"}).select().single(); if(!m) return;
    await loadTrip(t.id, m.id);
  }

  async function handleJoinTrip(tripId, yourName) {
    const {data:t}=await supabase.from("trips").select("*").eq("id",tripId).single(); if(!t) return false;
    const {data:m}=await supabase.from("members").insert({trip_id:tripId,name:yourName,avatar:AVATARS[Math.floor(Math.random()*AVATARS.length)],color:AVATAR_COLORS[Math.floor(Math.random()*AVATAR_COLORS.length)]}).select().single(); if(!m) return false;
    await loadTrip(tripId, m.id); return true;
  }

  function handleOpenTrip(tripId) {
    const savedMe = localStorage.getItem("kirago_me_"+tripId);
    if (savedMe) { loadTrip(tripId, savedMe); return; }
    window._pendingTripCode = tripId; setAppState("home");
  }

  useEffect(() => {
    if (trip && myMemberId) setForm(f => ({ ...f, country:trip.country, paidBy:myMemberId, splitAmong:[myMemberId], receiptUrl:null }));
  }, [trip?.id, myMemberId]);

  useEffect(() => {
    if (!expenses.length) return;
    const dates = [...new Set(expenses.map(e=>e.date))];
    const codes = [...new Set(expenses.map(e=>e.currency).filter(c=>c!=="SGD"))];
    if (!codes.length) return;
    setRatesLoading(true);
    Promise.all(dates.map(d=>fetchRates(d,codes))).then(()=>{setLiveRates({...rateCache});setRatesLoading(false);}).catch(()=>setRatesLoading(false));
  }, [expenses.length]);

  const showToast = (msg="✓ Saved!") => { setToast(msg); setTimeout(()=>setToast(""),2000); };
  const isArchived = trip?.archived ?? false;
  const tripCountry = COUNTRY_CURRENCIES.find(c=>c.country===trip?.country) ?? COUNTRY_CURRENCIES[0];

  function shareTrip() {
    const url = `${window.location.origin}${window.location.pathname}?trip=${trip.id}`;
    navigator.clipboard.writeText(url).then(()=>showToast("🔗 Link copied!"));
  }

  // ── Computed ──
  const totalSGD = useMemo(()=>expenses.reduce((s,e)=>s+toSGDLive(e.amount,e.currency,e.date,liveRates),0),[expenses,liveRates]);
  const catData  = useMemo(()=>CATEGORIES.map(cat=>({...cat,sgd:expenses.filter(e=>e.category_id===cat.id).reduce((s,e)=>s+toSGDLive(e.amount,e.currency,e.date,liveRates),0)})).filter(c=>c.sgd>0),[expenses,liveRates]);

  const expByCur = useMemo(()=>{
    const map={};
    expenses.forEach(e=>{if(!map[e.currency])map[e.currency]={code:e.currency,symbol:e.currency_symbol,flag:e.flag,exps:[]};map[e.currency].exps.push(e);});
    return map;
  },[expenses]);

  const balByCur = useMemo(()=>{
    const res={};
    Object.entries(expByCur).forEach(([code,{exps}])=>{
      const b={};members.forEach(m=>{b[m.id]=0;});
      exps.forEach(e=>{const split=e.split_among||[];const share=e.amount/(split.length||1);b[e.paid_by]=(b[e.paid_by]??0)+e.amount;split.forEach(id=>{b[id]=(b[id]??0)-share;});});
      res[code]=b;
    });
    return res;
  },[expByCur,members]);

  const settleByCur = useMemo(()=>{const res={};Object.entries(balByCur).forEach(([code,bal])=>{res[code]=minimize(bal);});return res;},[balByCur]);

  const sgdBal = useMemo(()=>{
    const b={};members.forEach(m=>{b[m.id]=0;});
    expenses.forEach(e=>{const sgd=toSGDLive(e.amount,e.currency,e.date,liveRates);const split=e.split_among||[];const share=sgd/(split.length||1);b[e.paid_by]=(b[e.paid_by]??0)+sgd;split.forEach(id=>{b[id]=(b[id]??0)-share;});});
    return b;
  },[expenses,members,liveRates]);

  const memSpend = useMemo(()=>{const mp={};members.forEach(m=>{mp[m.id]=0;});expenses.forEach(e=>{mp[e.paid_by]=(mp[e.paid_by]??0)+toSGDLive(e.amount,e.currency,e.date,liveRates);});return mp;},[expenses,members,liveRates]);

  const allSettlementsDone = useMemo(()=>{
    const allTxns=Object.entries(settleByCur).flatMap(([code,txns])=>txns.map(t=>`${t.from}_${t.to}_${code}`));
    if(!allTxns.length) return false;
    return allTxns.every(key=>settlements.find(s=>`${s.from_member}_${s.to_member}_${s.currency}`===key&&s.paid));
  },[settleByCur,settlements]);

  function isPaid(fromId,toId,code){ return !!settlements.find(s=>s.from_member===fromId&&s.to_member===toId&&s.currency===code&&s.paid); }

  async function addExpense() {
    if(!form.amount||isNaN(+form.amount)||!form.paidBy||!form.splitAmong.length) return;
    setSubmitting(true);
    const cat=CATEGORIES.find(c=>c.id===form.category);
    const cur=form.useHome?HOME_CURRENCY:(COUNTRY_CURRENCIES.find(c=>c.country===form.country)??tripCountry);
    await supabase.from("expenses").insert({trip_id:trip.id,date:form.date,category:cat.label,category_id:form.category,country:form.useHome?"Singapore":form.country,currency:cur.code,currency_symbol:cur.symbol,flag:cur.flag,amount:+form.amount,note:form.note,paid_by:form.paidBy,split_among:form.splitAmong,is_home:form.useHome,receipt_url:form.receiptUrl});
    setForm(f=>({...f,amount:"",note:"",receiptUrl:null,useHome:false}));
    showToast(); await refreshExpenses(trip.id); setSubmitting(false);
  }

  async function delExp(id){ await supabase.from("expenses").delete().eq("id",id); await refreshExpenses(trip.id); }

  function openEditExp(e){ setEForm({date:e.date,category:e.category_id,country:e.country,useHome:e.is_home??false,amount:String(e.amount),note:e.note,paidBy:e.paid_by,splitAmong:[...(e.split_among||[])],receiptUrl:e.receipt_url}); setEditExpense(e); }

  async function saveEditExp(){
    if(!eForm.amount||isNaN(+eForm.amount)||!eForm.paidBy||!eForm.splitAmong.length) return;
    setSubmitting(true);
    const cat=CATEGORIES.find(c=>c.id===eForm.category);
    const cur=eForm.useHome?HOME_CURRENCY:(COUNTRY_CURRENCIES.find(c=>c.country===eForm.country)??tripCountry);
    await supabase.from("expenses").update({date:eForm.date,category:cat.label,category_id:eForm.category,country:eForm.useHome?"Singapore":eForm.country,currency:cur.code,currency_symbol:cur.symbol,flag:cur.flag,amount:+eForm.amount,note:eForm.note,paid_by:eForm.paidBy,split_among:eForm.splitAmong,is_home:eForm.useHome,receipt_url:eForm.receiptUrl}).eq("id",editExpense.id);
    setEditExpense(null); setEForm(null); showToast(); await refreshExpenses(trip.id); setSubmitting(false);
  }

  function openNewMem(){ setMForm({name:"",avatar:AVATARS[0],color:AVATAR_COLORS[1]}); setEditMemId(null); setShowMemModal(true); }
  function openEditMem(m){ setMForm({name:m.name,avatar:m.avatar,color:m.color}); setEditMemId(m.id); setShowMemModal(true); }

  async function saveMem(){
    if(!mForm.name.trim()) return;
    if(editMemId){ await supabase.from("members").update({name:mForm.name,avatar:mForm.avatar,color:mForm.color}).eq("id",editMemId); }
    else{ const{data}=await supabase.from("members").insert({trip_id:trip.id,name:mForm.name,avatar:mForm.avatar,color:mForm.color}).select().single(); if(data) setForm(f=>({...f,splitAmong:[...f.splitAmong,data.id]})); }
    await refreshMembers(trip.id); setShowMemModal(false);
  }

  async function delMem(id){
    if(id===myMemberId) return;
    await supabase.from("members").delete().eq("id",id);
    setForm(f=>({...f,paidBy:f.paidBy===id?myMemberId:f.paidBy,splitAmong:f.splitAmong.filter(x=>x!==id)}));
    await refreshMembers(trip.id);
  }

  function toggleSplit(id){ setForm(f=>({...f,splitAmong:f.splitAmong.includes(id)?f.splitAmong.filter(x=>x!==id):[...f.splitAmong,id]})); }
  function toggleESplit(id){ setEForm(f=>({...f,splitAmong:f.splitAmong.includes(id)?f.splitAmong.filter(x=>x!==id):[...f.splitAmong,id]})); }

  async function markPaid(fromId,toId,code,amt){
    const existing=settlements.find(s=>s.from_member===fromId&&s.to_member===toId&&s.currency===code);
    if(existing){ await supabase.from("settlements").update({paid:true,paid_at:new Date().toISOString()}).eq("id",existing.id); }
    else{ await supabase.from("settlements").insert({trip_id:trip.id,from_member:fromId,to_member:toId,currency:code,amount:amt,paid:true,paid_at:new Date().toISOString()}); }
    await refreshSettlements(trip.id); showToast("✓ Marked as paid!");
  }

  async function archiveTrip(){
    await supabase.from("trips").update({archived:true,archived_at:new Date().toISOString()}).eq("id",trip.id);
    setTrip(t=>({...t,archived:true})); showToast("📦 Trip archived!");
    loadPastTrips(JSON.parse(localStorage.getItem("kirago_trips")||"[]"));
  }

  // ── Render ────────────────────────────────────────────────────────────────
  if(appState==="loading") return(<><style>{CSS}</style><div className="loading"><div className="spinner"/><span>Loading Kira Go…</span></div></>);
  if(appState==="home")    return(<><style>{CSS}</style><HomeScreen onCreateTrip={handleCreateTrip} onJoinTrip={handleJoinTrip} pastTrips={pastTrips} onOpenTrip={handleOpenTrip}/></>);

  return (
    <>
      <style>{CSS}</style>
      <div className="app">
        <div className="hdr">
          <div className="hdr-top">
            <div style={{ cursor:"pointer" }} onClick={()=>setAppState("home")}>
              <div className="logo">✦ Kira Go</div>
              <div style={{ fontSize:11, color:"#a8a29e", marginTop:2, display:"flex", alignItems:"center", gap:5 }}>
                {COUNTRY_CURRENCIES.find(c=>c.country===trip?.country)?.flag} {trip?.name}
                {isArchived && <span className="archived-badge">Archived</span>}
              </div>
            </div>
            {!isArchived && <button className="share-btn" onClick={shareTrip}>🔗 Share Trip</button>}
          </div>
          <div className="tabs">
            {[["log","Log"],["members","Members"],["summary","Summary"],["settle","Settle Up"]].map(([v,l])=>(
              <div key={v} className={`tab ${view===v?"on":""}`} onClick={()=>setView(v)}>{l}</div>
            ))}
          </div>
        </div>

        <div className="body">
          {isArchived && <div className="readonly-banner">📦 This trip is archived and read-only</div>}

          {/* ══ LOG ══ */}
          {view==="log" && (<>
            <ExpForm f={form} set={setForm} toggleSplitFn={toggleSplit} onSubmit={addExpense} submitLabel="+ Add Expense"
              members={members} myMemberId={myMemberId} tripCountry={tripCountry} submitting={submitting} tripId={trip?.id} readOnly={isArchived}/>
            {expenses.length>0 && (
              <div className="card" style={{ marginTop:isArchived?0:14 }}>
                <div className="ctitle">Expenses</div>
                {[...expenses].reverse().map(e=>{
                  const cat=CATEGORIES.find(c=>c.label===e.category);
                  const payer=members.find(m=>m.id===e.paid_by);
                  return(
                    <div key={e.id} className="exp-row">
                      <div className="exp-ico" style={{ background:`${cat?.color}18` }}>{cat?.icon}</div>
                      <div className="exp-info">
                        <div className="exp-name">{e.note||e.category}</div>
                        <div className="exp-meta">
                          {e.is_home&&<span className="home-badge">SGD</span>}
                          <span>{e.flag}</span>
                          {payer&&<><span>·</span><Avatar member={payer} size={13}/><span>{payer.name.split(" ")[0]}</span></>}
                          <span>·</span><AvatarStack ids={e.split_among||[]} members={members}/>
                          {e.receipt_url&&<span style={{cursor:"pointer"}} onClick={()=>setViewReceipt(e.receipt_url)}>📎</span>}
                        </div>
                      </div>
                      <div className="exp-right">
                        <div className="exp-amt" style={{ color:cat?.color }}>{e.currency_symbol}{e.amount.toLocaleString()}</div>
                      </div>
                      {!isArchived&&<>
                        <button className="icon-btn edit" onClick={()=>openEditExp(e)}>✏️</button>
                        <button className="icon-btn" onClick={()=>delExp(e.id)}>✕</button>
                      </>}
                    </div>
                  );
                })}
              </div>
            )}
          </>)}

          {/* ══ MEMBERS ══ */}
          {view==="members" && (<>
            <div className="card">
              <div className="ctitle">Trip Members</div>
              {members.length===0?<div className="empty">No members yet.</div>:members.map(m=>(
                <div key={m.id} className="mem-row">
                  <Avatar member={m} size={40}/>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                      <span style={{ fontSize:14, fontWeight:600 }}>{m.name}</span>
                      {m.id===myMemberId&&<span className="home-badge">me</span>}
                    </div>
                    {totalSGD>0&&<div style={{ fontSize:11, marginTop:2, color:(sgdBal[m.id]??0)>=0?"#16a34a":"#ef4444" }}>
                      {(sgdBal[m.id]??0)>=0?`+${fmtSGD(sgdBal[m.id]??0)} to receive`:`${fmtSGD(sgdBal[m.id]??0)} owes`}
                    </div>}
                  </div>
                  {!isArchived&&m.id!==myMemberId&&<>
                    <button className="icon-btn edit" onClick={()=>openEditMem(m)}>✏️</button>
                    <button className="icon-btn" onClick={()=>delMem(m.id)}>🗑</button>
                  </>}
                </div>
              ))}
              {!isArchived&&<button className="add-mem" onClick={openNewMem}>+ Add Member</button>}
            </div>
            {members.length>0&&expenses.length>0&&(
              <div className="card">
                <div className="ctitle">Who Paid What (SGD)</div>
                {members.map(m=>{
                  const paid=memSpend[m.id]??0; const pct=totalSGD?(paid/totalSGD)*100:0;
                  return(<div key={m.id} className="bar-row">
                    <Avatar member={m} size={28}/>
                    <div style={{ fontSize:12, color:"#78716c", minWidth:60 }}>{m.name.split(" ")[0]}</div>
                    <div className="bar-track"><div className="bar-fill" style={{ width:`${pct}%`, background:m.color }}/></div>
                    <div className="bar-val" style={{ color:m.color }}>{fmtSGD(paid)}</div>
                  </div>);
                })}
              </div>
            )}
          </>)}

          {/* ══ SUMMARY ══ */}
          {view==="summary" && (<>
            {expenses.length===0?<div className="empty">No expenses yet.</div>:(<>
              <div className="rate-badge">{ratesLoading?"⏳ Fetching live rates…":"📡 Live ECB rates by expense date"}</div>
              <div className="stat-grid">
                <div className="stat-card"><div className="stat-val">{fmtSGD(totalSGD)}</div><div className="stat-lbl">Total (SGD)</div></div>
                <div className="stat-card"><div className="stat-val">{expenses.length}</div><div className="stat-lbl">Transactions</div></div>
                <div className="stat-card"><div className="stat-val">{members.length}</div><div className="stat-lbl">Travelers</div></div>
                <div className="stat-card"><div className="stat-val">{new Set(expenses.map(e=>e.country)).size}</div><div className="stat-lbl">Countries</div></div>
              </div>
              <div className="card">
                <div className="ctitle">By Category</div>
                <div className="donut-wrap"><DonutChart data={catData} total={totalSGD}/></div>
                {catData.map(c=>(
                  <div key={c.id} className="bar-row">
                    <div style={{ width:30,height:30,borderRadius:8,background:`${c.color}18`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0 }}>{c.icon}</div>
                    <div style={{ fontSize:12,color:"#78716c",flex:1 }}>{c.label}</div>
                    <div className="bar-track"><div className="bar-fill" style={{ width:`${(c.sgd/totalSGD)*100}%`,background:c.color }}/></div>
                    <div className="bar-val">{fmtSGD(c.sgd)}</div>
                  </div>
                ))}
              </div>
              <div className="card">
                <div className="ctitle">All Expenses</div>
                {[...expenses].reverse().map(e=>{
                  const cat=CATEGORIES.find(c=>c.label===e.category);
                  const payer=members.find(m=>m.id===e.paid_by);
                  return(
                    <div key={e.id} className="exp-row">
                      <div className="exp-ico" style={{ background:`${cat?.color}18` }}>{cat?.icon}</div>
                      <div className="exp-info">
                        <div className="exp-name">{e.note||e.category}</div>
                        <div className="exp-meta">
                          <span>{e.date}</span>
                          {e.is_home&&<span className="home-badge">SGD</span>}
                          {payer&&<><span>·</span><Avatar member={payer} size={13}/><span>{payer.name.split(" ")[0]}</span><span>·</span></>}
                          <AvatarStack ids={e.split_among||[]} members={members}/>
                          {e.receipt_url&&<span style={{cursor:"pointer"}} onClick={()=>setViewReceipt(e.receipt_url)}>📎</span>}
                        </div>
                      </div>
                      <div className="exp-right">
                        <div className="exp-amt" style={{ color:cat?.color }}>{e.currency_symbol}{e.amount.toLocaleString()}</div>
                        <div style={{ fontSize:10,color:"#a8a29e" }}>{fmtSGD(toSGDLive(e.amount,e.currency,e.date,liveRates))}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button className="export-btn" onClick={()=>exportCSV(expenses,trip.name,members)}>↓ Export as CSV</button>
            </>)}
          </>)}

          {/* ══ SETTLE UP ══ */}
          {view==="settle" && (<>
            {members.length<2?<div className="empty">Add at least 2 members to see settlements.</div>
            :expenses.length===0?<div className="empty">No expenses logged yet.</div>
            :(() => {
              const curs=Object.keys(expByCur);
              const allClear=curs.every(code=>(settleByCur[code]??[]).length===0);
              if(allClear) return(<div style={{ textAlign:"center",padding:"44px 0" }}>
                <div style={{ fontSize:44,marginBottom:12 }}>🎉</div>
                <div style={{ fontFamily:"'Syne',sans-serif",fontSize:18,fontWeight:700,color:"#16a34a",marginBottom:6 }}>All settled up!</div>
                <div style={{ fontSize:13,color:"#a8a29e" }}>No one owes anything.</div>
              </div>);
              return(<>
                <div style={{ fontSize:11,color:"#a8a29e",marginBottom:16,background:"#fafaf9",border:"1px solid #e7e5e0",borderRadius:10,padding:"8px 12px" }}>
                  Settlements shown per currency. Mark each as paid when done.
                </div>
                {curs.map(code=>{
                  const{flag}=expByCur[code];
                  const txns=settleByCur[code]??[];
                  const bal=balByCur[code]??{};
                  const isSGD=code==="SGD";
                  const accent=isSGD?"#16a34a":"#2563eb";
                  return(<div key={code} style={{ marginBottom:22 }}>
                    <div className="cur-header">
                      <span style={{ fontSize:18 }}>{flag}</span>
                      <div style={{ fontFamily:"'Syne',sans-serif",fontSize:14,fontWeight:700,color:accent }}>{code} Settlement</div>
                      {isSGD&&<span className="home-badge">home</span>}
                      <div className="cur-divider"/>
                    </div>
                    {txns.length===0?<div style={{ fontSize:12,color:"#a8a29e",paddingBottom:6 }}>✓ All even in {code}</div>
                    :txns.map((s,i)=>{
                      const from=members.find(m=>m.id===s.from);
                      const to=members.find(m=>m.id===s.to);
                      if(!from||!to) return null;
                      const paid=isPaid(s.from,s.to,code);
                      return(<div key={i} className={`settle-card ${paid?"paid":""}`}>
                        <Avatar member={from} size={36} showName/>
                        <div className="settle-arr" style={{ color:accent }}>→</div>
                        <div className="settle-info">
                          <div className="settle-lbl">{from.id===myMemberId?"You":from.name.split(" ")[0]} pays {to.id===myMemberId?"you":to.name.split(" ")[0]}</div>
                          <div className="settle-amt" style={{ color:paid?"#16a34a":accent }}>{fmtC(s.amt,code)}</div>
                        </div>
                        <Avatar member={to} size={36} showName/>
                        {!isArchived&&<button className={`mark-paid-btn ${paid?"done":""}`} onClick={()=>!paid&&markPaid(s.from,s.to,code,s.amt)}>{paid?"✓ Paid":"Mark Paid"}</button>}
                      </div>);
                    })}
                    <div style={{ background:"#fafaf9",border:"1px solid #e7e5e0",borderRadius:12,padding:"10px 14px",marginTop:4 }}>
                      <div style={{ fontSize:10,color:"#a8a29e",textTransform:"uppercase",letterSpacing:".08em",marginBottom:8,fontWeight:700 }}>Balances in {code}</div>
                      {members.map(m=>{
                        const b=bal[m.id]??0;
                        return(<div key={m.id} style={{ display:"flex",alignItems:"center",gap:8,padding:"4px 0" }}>
                          <Avatar member={m} size={22}/>
                          <span style={{ fontSize:12,color:"#78716c",flex:1 }}>{m.name.split(" ")[0]}{m.id===myMemberId?" (me)":""}</span>
                          <span style={{ fontSize:13,fontWeight:700,fontFamily:"'Syne',sans-serif",color:Math.abs(b)<0.005?"#a8a29e":b>=0?accent:"#ef4444" }}>
                            {Math.abs(b)<0.005?"even":(b>=0?"+":"")+fmtC(b,code)}
                          </span>
                        </div>);
                      })}
                    </div>
                  </div>);
                })}
                {allSettlementsDone&&!isArchived&&(
                  <div style={{ background:"#f0fdf4",border:"1.5px solid #bbf7d0",borderRadius:14,padding:16,textAlign:"center" }}>
                    <div style={{ fontSize:28,marginBottom:8 }}>🎉</div>
                    <div style={{ fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:15,color:"#15803d",marginBottom:4 }}>All payments settled!</div>
                    <div style={{ fontSize:12,color:"#78716c",marginBottom:4 }}>Ready to archive this trip?</div>
                    <button className="archive-btn" onClick={archiveTrip}>📦 Archive Trip</button>
                  </div>
                )}
              </>);
            })()}
          </>)}
        </div>

        {/* Member Modal */}
        {showMemModal&&(
          <div className="overlay" onClick={()=>setShowMemModal(false)}>
            <div className="modal" onClick={e=>e.stopPropagation()}>
              <div className="modal-title">{editMemId?"Edit Member":"Add Member"}</div>
              <div style={{ display:"flex",justifyContent:"center",marginBottom:16 }}><Avatar member={{...mForm}} size={56}/></div>
              <div className="lbl">Name</div>
              <input className="inp" placeholder="Full name" value={mForm.name}
                onChange={e=>setMForm(f=>({...f,name:e.target.value}))}
                onKeyDown={e=>e.key==="Enter"&&saveMem()} style={{ marginBottom:14 }}/>
              <div className="lbl">Avatar</div>
              <div className="av-grid">
                {AVATARS.map(av=>(
                  <div key={av} className={`av-opt ${mForm.avatar===av?"on":""}`} style={{ background:mForm.color }} onClick={()=>setMForm(f=>({...f,avatar:av}))}>{av}</div>
                ))}
              </div>
              <div className="lbl" style={{ marginTop:10 }}>Color</div>
              <div className="col-grid">
                {AVATAR_COLORS.map(col=>(
                  <div key={col} className={`col-opt ${mForm.color===col?"on":""}`} style={{ background:col }} onClick={()=>setMForm(f=>({...f,color:col}))}/>
                ))}
              </div>
              <div className="modal-actions">
                <button className="btn-sec" onClick={()=>setShowMemModal(false)}>Cancel</button>
                <button className="btn-pri" onClick={saveMem}>{editMemId?"Save":"Add"}</button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Expense Modal */}
        {editExpense&&eForm&&(
          <div className="overlay" onClick={()=>{setEditExpense(null);setEForm(null);}}>
            <div className="modal" onClick={e=>e.stopPropagation()}>
              <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16 }}>
                <div className="modal-title" style={{ margin:0 }}>Edit Expense</div>
                <button className="icon-btn" style={{ fontSize:18 }} onClick={()=>{setEditExpense(null);setEForm(null);}}>✕</button>
              </div>
              <ExpForm f={eForm} set={setEForm} toggleSplitFn={toggleESplit} onSubmit={saveEditExp} submitLabel="Save Changes"
                members={members} myMemberId={myMemberId} tripCountry={tripCountry} submitting={submitting} tripId={trip?.id} readOnly={false}/>
            </div>
          </div>
        )}

        {/* Receipt viewer */}
        {viewReceipt&&(
          <div className="overlay" onClick={()=>setViewReceipt(null)}>
            <div style={{ maxWidth:360,width:"100%" }}>
              <img src={viewReceipt} alt="receipt" style={{ width:"100%",borderRadius:16,boxShadow:"0 8px 30px rgba(0,0,0,0.3)" }}/>
              <div style={{ textAlign:"center",marginTop:12,color:"#fff",fontSize:12 }}>Tap anywhere to close</div>
            </div>
          </div>
        )}

        {toast&&<div className="toast">{toast}</div>}
      </div>
    </>
  );
}