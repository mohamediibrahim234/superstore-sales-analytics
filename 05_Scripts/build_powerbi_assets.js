// Generates Power BI assets: theme JSON, page backgrounds (SVG/HTML → PNG via Edge), and a build guide.
// Usage: node 05_Scripts/build_powerbi_assets.js   (renders the PNG backgrounds with Microsoft Edge in headless mode)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, '02_Power_BI', 'Assets');
const THEME_DIR = path.join(ASSETS, 'Theme'), BG = path.join(ASSETS, 'Backgrounds'), DOCS = path.join(ROOT, '04_Docs');
const SRC = fs.mkdtempSync(path.join(os.tmpdir(), 'superstore-bg-'));   // temporary SVG/HTML sources
[THEME_DIR, BG, DOCS].forEach(d => fs.mkdirSync(d, { recursive: true }));

// ---------- Palette ----------
const C = { bg0:'#060A14', bg1:'#0B1426', panel0:'#0E1628', panel1:'#111C33', stroke:'#1F2B47', ink:'#E6EDF7', ink2:'#9AA8C3', muted:'#6B7A99',
  cyan:'#22D3EE', violet:'#A78BFA', amber:'#F5B544', green:'#34D399', coral:'#FB7185', blue:'#60A5FA' };

// ---------- Headline stats from the modeled data ----------
const fact = fs.readFileSync(path.join(ROOT, '01_Data', 'Model', 'FactSales.csv'), 'utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
const h = fact.shift().split(','); const iS = h.indexOf('Sales'), iP = h.indexOf('Profit'), iO = h.indexOf('OrderID'), iC = h.indexOf('CustomerKey');
let sales = 0, profit = 0; const ord = new Set(), cus = new Set();
fact.forEach(l => { const r = l.split(','); sales += +r[iS]; profit += +r[iP]; ord.add(r[iO]); cus.add(r[iC]); });
const m = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1e3) + 'K';

// ---------- Icons (24x24 stroke paths) ----------
const ICON = {
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  overview:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  trends:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  products:'<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  customers:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M21.5 20c0-2.6-1.4-4.6-3.5-5.5"/>',
  geo:'<path d="M12 21s-7-6.2-7-12a7 7 0 0114 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  discount:'<path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  sales:'<path d="M12 2v20"/><path d="M17 6H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>',
  profit:'<path d="M3 17l6-6 4 4 8-8"/>', pct:'<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 002 1.6h8.6a2 2 0 002-1.6L22 7H6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>', calendar:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 10h18M8 2v4M16 2v4"/>',
  truck:'<rect x="1" y="6" width="14" height="10" rx="1"/><path d="M15 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  star:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>', alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  box:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3"/>', repeat:'<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 013-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 01-3 3H3"/>',
};
const icon = (n, x, y, s = 24, col = C.ink2, w = 1.8) => `<g transform="translate(${x},${y}) scale(${s / 24})" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</g>`;

// ---------- Pages & layout (Power BI canvas 1280 × 720) ----------
const NAV = [['home','Home'],['overview','Executive Overview'],['trends','Sales Trends'],['products','Products'],['customers','Customers'],['geo','Geography'],['discount','Discounts & Shipping']];
const SLICERS = ['YEAR','REGION','SEGMENT','CATEGORY'];
const kpiRow = (items) => { const n = items.length, W = 1172, g = 12, w = (W - g * (n - 1)) / n; return items.map((it, i) => ({ kpi:true, x:92 + i * (w + g), y:84, w, h:92, ...it })); };
const PAGES = [
  { id:'overview', title:'Executive Overview', sub:'Headline performance across four years of trading', panels:[
    ...kpiRow([{ t:'Total Sales', icon:'sales', f:'[Total Sales]' },{ t:'Total Profit', icon:'profit', f:'[Total Profit]' },{ t:'Profit Margin', icon:'pct', f:'[Profit Margin %]' },{ t:'Orders', icon:'cart', f:'[Orders]' },{ t:'Customers', icon:'user', f:'[Customers]' }]),
    { x:92, y:188, w:760, h:252, t:'Sales & Profit by Month', v:'Area chart', f:'X: DimDate[YearMonth] · Y: [Total Sales], [Total Profit]' },
    { x:864, y:188, w:400, h:252, t:'Sales by Segment', v:'Donut chart', f:'Legend: DimCustomer[Segment] · Values: [Total Sales]' },
    { x:92, y:452, w:380, h:256, t:'Sales vs Profit by Category', v:'Clustered column', f:'X: DimProduct[Category] · Y: [Total Sales], [Total Profit]' },
    { x:484, y:452, w:380, h:256, t:'Sales by Region', v:'Clustered bar', f:'Y: DimGeography[Region] · X: [Total Sales] · Tooltip: [Profit Margin %]' },
    { x:876, y:452, w:388, h:256, t:'Sub-category Profitability', v:'Table', f:'DimProduct[SubCategory], [Total Sales], [Total Profit], [Profit Margin %] — sort by profit, conditional font color on profit' } ] },
  { id:'trends', title:'Sales Trends', sub:'Growth, seasonality and how each year paced', panels:[
    ...kpiRow([{ t:'Sales YoY %', icon:'trends', f:'[Sales YoY %]' },{ t:'Profit YoY %', icon:'profit', f:'[Profit YoY %]' },{ t:'Avg Order Value', icon:'cart', f:'[Avg Order Value]' },{ t:'Best Month', icon:'calendar', f:'[Best Month]' }]),
    { x:92, y:188, w:440, h:252, t:'Sales by Year', v:'Column chart', f:'X: DimDate[Year] · Y: [Total Sales] · Data labels on' },
    { x:544, y:188, w:720, h:252, t:'Cumulative Sales (YTD) by Year', v:'Line chart', f:'X: DimDate[MonthShort] · Y: [Sales YTD] · Legend: DimDate[Year]' },
    { x:92, y:452, w:760, h:256, t:'Seasonality Heatmap', v:'Matrix', f:'Rows: DimDate[Year] · Columns: DimDate[MonthShort] · Values: [Total Sales] — background color scale' },
    { x:864, y:452, w:400, h:256, t:'Orders by Weekday', v:'Column chart', f:'X: DimDate[Weekday] (sorted by WeekdayNo) · Y: [Orders]' } ] },
  { id:'products', title:'Products', sub:'What sells, what earns — and what loses money', panels:[
    ...kpiRow([{ t:'Products Sold', icon:'box', f:'[Products Sold]' },{ t:'Top Sub-category', icon:'star', f:'[Top Sub-category]' },{ t:'Loss-Making Products', icon:'alert', f:'[Loss-Making Products]' },{ t:'Avg Discount', icon:'discount', f:'[Avg Discount]' }]),
    { x:92, y:188, w:380, h:520, t:'Sales by Sub-category', v:'Clustered bar', f:'Y: DimProduct[SubCategory] · X: [Total Sales] · Legend: DimProduct[Category]' },
    { x:484, y:188, w:380, h:520, t:'Profit by Sub-category', v:'Clustered bar', f:'Y: DimProduct[SubCategory] · X: [Total Profit] · fx color: [Profit Color]' },
    { x:876, y:188, w:388, h:254, t:'Discount vs Margin', v:'Scatter chart', f:'Values: DimProduct[SubCategory] · X: [Avg Discount] · Y: [Profit Margin %] · Size: [Total Sales] · Legend: Category' },
    { x:876, y:454, w:388, h:254, t:'Top 10 Products', v:'Table', f:'DimProduct[ProductName], [Total Sales], [Total Profit] — Top N filter = 10 by [Total Sales]' } ] },
  { id:'customers', title:'Customers', sub:'Who buys, how often, and how concentrated revenue is', panels:[
    ...kpiRow([{ t:'Customers', icon:'user', f:'[Customers]' },{ t:'Sales per Customer', icon:'sales', f:'[Sales per Customer]' },{ t:'Orders per Customer', icon:'cart', f:'[Orders per Customer]' },{ t:'Repeat Rate', icon:'repeat', f:'[Repeat Customer Rate %]' }]),
    { x:92, y:188, w:380, h:252, t:'Sales by Segment', v:'Clustered column', f:'X: DimCustomer[Segment] · Y: [Total Sales], [Total Profit]' },
    { x:484, y:188, w:380, h:252, t:'New vs Returning Customers', v:'Stacked column', f:'X: DimDate[Year] · Y: [New Customers], [Returning Customers]' },
    { x:876, y:188, w:388, h:252, t:'Customer Concentration (Pareto)', v:'Line chart', f:'X: DimCustomer[Sales Rank] · Y: [Cumulative Sales %]' },
    { x:92, y:452, w:1172, h:256, t:'Top Customers', v:'Table', f:'DimCustomer[CustomerName], [Segment], [Orders], [Total Sales] (data bars), [Total Profit], [Profit Margin %] — Top N 10' } ] },
  { id:'geo', title:'Geography', sub:'Where revenue and profit come from', panels:[
    ...kpiRow([{ t:'States Served', icon:'geo', f:'[States Served]' },{ t:'Cities Served', icon:'geo', f:'[Cities Served]' },{ t:'Top State', icon:'star', f:'[Top State]' },{ t:'Unprofitable States', icon:'alert', f:'[Unprofitable States]' }]),
    { x:92, y:188, w:700, h:330, t:'Sales by State', v:'Filled map (or Azure Map)', f:'Location: DimGeography[State] · fx color: [Total Profit] diverging coral → slate → cyan · Tooltip: Sales, Margin' },
    { x:92, y:530, w:700, h:178, t:'Margin: Region × Category', v:'Matrix', f:'Rows: Region · Columns: Category · Values: [Profit Margin %] — diverging background color' },
    { x:804, y:188, w:460, h:254, t:'Top 10 States by Sales', v:'Clustered bar', f:'Y: DimGeography[State] · X: [Total Sales] · Top N 10' },
    { x:804, y:454, w:460, h:254, t:'States Losing the Most', v:'Clustered bar', f:'Y: DimGeography[State] · X: [Total Profit] · Bottom N 10 · color coral' } ] },
  { id:'discount', title:'Discounts & Shipping', sub:'How discounting and fulfilment drive profitability', panels:[
    ...kpiRow([{ t:'Avg Discount', icon:'discount', f:'[Avg Discount]' },{ t:'Sales at >20% Discount', icon:'sales', f:'[High Discount Sales (>20%)]' },{ t:'Profit at >20% Discount', icon:'alert', f:'[High Discount Profit (>20%)]' },{ t:'Avg Days to Ship', icon:'truck', f:'[Avg Ship Days]' }]),
    { x:92, y:188, w:760, h:252, t:'Profit Margin by Discount Level', v:'Column chart', f:'X: FactSales[Discount] (as category) · Y: [Profit Margin %] · fx color: [Profit Color]' },
    { x:864, y:188, w:400, h:252, t:'Sales by Discount Band', v:'Donut chart', f:'Legend: FactSales[Discount Band] · Values: [Total Sales]' },
    { x:92, y:452, w:380, h:256, t:'Orders by Ship Mode', v:'Clustered bar', f:'Y: DimShipMode[ShipMode] (sorted by SortOrder) · X: [Orders]' },
    { x:484, y:452, w:380, h:256, t:'Avg Days to Ship by Mode', v:'Clustered bar', f:'Y: DimShipMode[ShipMode] · X: [Avg Ship Days]' },
    { x:876, y:452, w:388, h:256, t:'Ship Mode × Days', v:'Matrix', f:'Rows: ShipMode · Columns: FactSales[ShipDays] · Values: Count of RowID — color scale' } ] },
];

// ---------- SVG building blocks ----------
const defs = `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg0}"/><stop offset="1" stop-color="${C.bg1}"/></linearGradient>
  <radialGradient id="glowC" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${C.cyan}" stop-opacity=".16"/><stop offset="1" stop-color="${C.cyan}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowV" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${C.violet}" stop-opacity=".14"/><stop offset="1" stop-color="${C.violet}" stop-opacity="0"/></radialGradient>
  <linearGradient id="panel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.panel1}" stop-opacity=".92"/><stop offset="1" stop-color="${C.panel0}" stop-opacity=".92"/></linearGradient>
  <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.cyan}"/><stop offset="1" stop-color="${C.violet}"/></linearGradient>
  <linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.cyan}" stop-opacity=".55"/><stop offset=".5" stop-color="${C.violet}" stop-opacity=".25"/><stop offset="1" stop-color="${C.violet}" stop-opacity="0"/></linearGradient>
  <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.cyan}" stop-opacity=".55"/><stop offset="1" stop-color="${C.cyan}" stop-opacity=".03"/></linearGradient>
  <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#ffffff" fill-opacity=".045"/></pattern>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
</defs>`;
const backdrop = () => `<rect width="1280" height="720" fill="url(#bg)"/><rect width="1280" height="720" fill="url(#dots)"/>
  <ellipse cx="1180" cy="-40" rx="420" ry="300" fill="url(#glowC)"/><ellipse cx="260" cy="760" rx="460" ry="260" fill="url(#glowV)"/>`;
const panel = p => `<g><rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="14" fill="url(#panel)" stroke="${C.stroke}"/>
  <rect x="${p.x + 18}" y="${p.y - 0.5}" width="36" height="3" rx="1.5" fill="url(#accent)"/>
  ${p.kpi ? `<circle cx="${p.x + p.w - 34}" cy="${p.y + p.h / 2}" r="20" fill="${C.cyan}" fill-opacity=".09" stroke="${C.cyan}" stroke-opacity=".25"/>${icon(p.icon, p.x + p.w - 45, p.y + p.h / 2 - 11, 22, C.cyan)}` : ''}</g>`;
function rail(active) {
  let s = `<rect width="72" height="720" fill="${C.bg0}" fill-opacity=".85"/><rect x="71" y="0" width="1" height="720" fill="${C.stroke}"/>
    <rect x="16" y="14" width="40" height="40" rx="11" fill="url(#accent)"/>${icon('cart', 25, 23, 22, '#06101F', 2.2)}`;
  NAV.forEach(([id], i) => { const cy = 112 + i * 72;
    if (id === active) s += `<rect x="12" y="${cy - 22}" width="48" height="44" rx="12" fill="${C.cyan}" fill-opacity=".12"/><rect x="0" y="${cy - 14}" width="3" height="28" rx="1.5" fill="${C.cyan}"/>`;
    s += icon(id, 24, cy - 12, 24, id === active ? C.cyan : C.muted, 1.8); });
  return s;
}
function header(pg) {
  let s = `<text x="92" y="36" font-size="22" font-weight="700" fill="${C.ink}" letter-spacing="-.2">${pg.title.replace('&', '&amp;')}</text>
    <text x="92" y="56" font-size="11.5" fill="${C.muted}">${pg.sub}</text>
    <rect x="92" y="70" width="1172" height="1" fill="url(#fade)"/>`;
  SLICERS.forEach((l, i) => { const x = 692 + i * 144; s += `<text x="${x + 2}" y="15" font-size="8.5" font-weight="600" fill="${C.muted}" letter-spacing="1.2">${l}</text><rect x="${x}" y="21" width="132" height="34" rx="9" fill="${C.panel1}" stroke="${C.stroke}"/>`; });
  return s;
}
const svgDoc = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1920" height="1080" font-family="Segoe UI, system-ui, sans-serif">${defs}${body}</svg>`;
const htmlDoc = svg => `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;overflow:hidden;background:${C.bg0}}svg{display:block}</style></head><body>${svg}</body></html>`;

// ---------- Home page ----------
function home() {
  const tiles = [['overview','Executive Overview','Headline KPIs, trend & mix'],['trends','Sales Trends','Growth, seasonality, pacing'],['products','Products','Winners, losers & margins'],
                 ['customers','Customers','Loyalty & concentration'],['geo','Geography','States, regions & cities'],['discount','Discounts & Shipping','The profit levers']];
  let s = backdrop() + `<ellipse cx="320" cy="560" rx="380" ry="200" fill="url(#glowC)"/>`;
  // decorative growth chart (bottom-left)
  const bars = [38, 52, 46, 70, 64, 88, 80, 104, 98, 126, 118, 150, 142, 176, 168, 204];
  const pts = []; bars.forEach((b, i) => { const x = 80 + i * 30, y = 690 - b; s += `<rect x="${x}" y="${y}" width="18" height="${b}" rx="4" fill="url(#bar)"/>`; pts.push(`${x + 9},${y - 14}`); });
  s += `<polyline points="${pts.join(' ')}" fill="none" stroke="${C.cyan}" stroke-width="6" stroke-opacity=".35" filter="url(#blur)"/>
        <polyline points="${pts.join(' ')}" fill="none" stroke="url(#accent)" stroke-width="2.5" stroke-linejoin="round"/>`;
  [3, 7, 11, 15].forEach(i => { const [x, y] = pts[i].split(','); s += `<circle cx="${x}" cy="${y}" r="5" fill="${C.bg1}" stroke="${C.cyan}" stroke-width="2"/>`; });
  s += `<rect x="80" y="690" width="470" height="1" fill="${C.stroke}"/>`;
  // title block
  s += `<rect x="80" y="64" width="40" height="40" rx="11" fill="url(#accent)"/>${icon('cart', 89, 73, 22, '#06101F', 2.2)}
    <text x="132" y="83" font-size="13" font-weight="700" fill="${C.ink}" letter-spacing="2">SUPERSTORE</text><text x="132" y="100" font-size="11" fill="${C.muted}" letter-spacing="1">ANALYTICS</text>
    <text x="80" y="176" font-size="12" font-weight="600" fill="${C.cyan}" letter-spacing="3">RETAIL PERFORMANCE · 2014 – 2017</text>
    <text x="78" y="238" font-size="58" font-weight="800" fill="${C.ink}" letter-spacing="-1.5">Sales &amp; Profit</text>
    <text x="78" y="300" font-size="58" font-weight="800" fill="url(#accent)" letter-spacing="-1.5">Intelligence</text>
    <text x="80" y="340" font-size="14.5" fill="${C.ink2}">A four-year story of a US retailer — what grew, what earned,</text>
    <text x="80" y="362" font-size="14.5" fill="${C.ink2}">and where discounts quietly erased the profit.</text>`;
  [[m(sales), 'Sales'], [m(profit), 'Profit'], [ord.size.toLocaleString('en-US'), 'Orders'], [cus.size.toLocaleString('en-US'), 'Customers']].forEach(([v, l], i) => {
    const x = 80 + i * 118; s += `<text x="${x}" y="410" font-size="22" font-weight="700" fill="${C.ink}">${v}</text><text x="${x}" y="430" font-size="11" fill="${C.muted}" letter-spacing="1">${l.toUpperCase()}</text>`;
    if (i) s += `<rect x="${x - 14}" y="392" width="1" height="40" fill="${C.stroke}"/>`; });
  // nav tiles
  s += `<text x="700" y="100" font-size="11" font-weight="600" fill="${C.muted}" letter-spacing="2.5">EXPLORE THE REPORT</text>`;
  tiles.forEach(([id, t, d], i) => { const x = 700 + (i % 2) * 272, y = 120 + Math.floor(i / 2) * 176, w = 256, hh = 160;
    s += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="16" fill="url(#panel)" stroke="${C.stroke}"/>
      <rect x="${x + 20}" y="${y - 0.5}" width="36" height="3" rx="1.5" fill="url(#accent)"/>
      <text x="${x + 22}" y="${y + 36}" font-size="12" font-weight="700" fill="${C.cyan}" letter-spacing="1">0${i + 1}</text>
      <circle cx="${x + w - 40}" cy="${y + 40}" r="22" fill="${C.cyan}" fill-opacity=".09" stroke="${C.cyan}" stroke-opacity=".25"/>${icon(id, x + w - 52, y + 28, 24, C.cyan)}
      <text x="${x + 22}" y="${y + 104}" font-size="17" font-weight="700" fill="${C.ink}">${t.replace('&', '&amp;')}</text>
      <text x="${x + 22}" y="${y + 126}" font-size="12" fill="${C.muted}">${d}</text>
      <path d="M${x + w - 38} ${y + hh - 30}h14m-5-5l5 5-5 5" fill="none" stroke="${C.ink2}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`; });
  s += `<text x="1264" y="706" font-size="10.5" fill="${C.muted}" text-anchor="end">Source: Sample - Superstore · ${fact.length.toLocaleString('en-US')} order lines · cleaned star schema</text>`;
  return { s, tiles: tiles.map((t, i) => ({ id: t[0], name: t[1], x: 700 + (i % 2) * 272, y: 120 + Math.floor(i / 2) * 176, w: 256, h: 160 })) };
}

// ---------- Write backgrounds ----------
const files = [];
const hm = home();
fs.writeFileSync(path.join(SRC, '00_Home.html'), htmlDoc(svgDoc(hm.s))); files.push('00_Home');
PAGES.forEach((pg, i) => { const name = `0${i + 1}_${pg.title.replace(/[^A-Za-z]+/g, '_').replace(/_$/, '')}`;
  fs.writeFileSync(path.join(SRC, name + '.html'), htmlDoc(svgDoc(backdrop() + rail(pg.id) + header(pg) + pg.panels.map(panel).join('')))); files.push(name); pg.file = name; });

// ---------- Theme JSON ----------
const solid = c => ({ solid: { color: c } });
const theme = {
  name: 'Superstore Midnight', dataColors: [C.cyan, C.violet, C.amber, C.green, C.coral, C.blue, '#F472B6', '#94A3B8'],
  background: C.panel0, foreground: C.ink, tableAccent: C.cyan, good: C.green, neutral: C.amber, bad: C.coral,
  maximum: C.cyan, center: '#334155', minimum: C.coral,
  textClasses: { label: { fontFace: "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif", fontSize: 10, color: C.ink2 },
    title: { fontFace: "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif", fontSize: 12, color: C.ink },
    header: { fontFace: "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif", fontSize: 12, color: C.ink },
    callout: { fontFace: "'Segoe UI Bold', wf_segoe-ui_bold, helvetica, arial, sans-serif", fontSize: 26, color: C.ink } },
  visualStyles: {
    '*': { '*': {
      background: [{ show: false, transparency: 100 }], border: [{ show: false }], dropShadow: [{ show: false }],
      visualHeader: [{ show: true, background: solid(C.panel1), foreground: solid(C.ink2), transparency: 0 }],
      title: [{ show: true, fontColor: solid(C.ink), fontSize: 12, fontFamily: "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif", alignment: 'left' }],
      categoryAxis: [{ labelColor: solid(C.muted), fontSize: 9, gridlineShow: false, showAxisTitle: false }],
      valueAxis: [{ labelColor: solid(C.muted), fontSize: 9, gridlineColor: solid('#1C2740'), gridlineStyle: 'solid', gridlineThickness: 1, showAxisTitle: false }],
      legend: [{ labelColor: solid(C.ink2), fontSize: 9, position: 'TopLeft' }],
      labels: [{ color: solid(C.ink2), fontSize: 9 }],
      outspacePane: [{ backgroundColor: solid(C.bg1), foregroundColor: solid(C.ink), borderColor: solid(C.stroke) }],
      filterCard: [{ $id: 'Applied', backgroundColor: solid(C.panel1), foregroundColor: solid(C.ink), borderColor: solid(C.stroke) }, { $id: 'Available', backgroundColor: solid(C.panel0), foregroundColor: solid(C.ink2), borderColor: solid(C.stroke) }] } },
    page: { '*': { background: [{ color: solid(C.bg0), transparency: 0 }], outspace: [{ color: solid(C.bg0), transparency: 0 }] } },
    card: { '*': { labels: [{ color: solid(C.ink), fontSize: 24, fontFamily: "'Segoe UI Bold', wf_segoe-ui_bold, helvetica, arial, sans-serif" }], categoryLabels: [{ show: true, color: solid(C.muted), fontSize: 10 }], title: [{ show: false }] } },
    cardVisual: { '*': { title: [{ show: false }], background: [{ show: false }] } },
    slicer: { '*': { header: [{ show: false }], items: [{ fontColor: solid(C.ink), background: solid(C.panel1), fontSize: 10 }], title: [{ show: false }] } },
    tableEx: { '*': { grid: [{ gridVertical: false, gridHorizontal: true, gridHorizontalColor: solid('#1C2740'), rowPadding: 4 }],
      columnHeaders: [{ fontColor: solid(C.muted), backColor: solid(C.panel1), fontSize: 9 }], values: [{ fontColorPrimary: solid(C.ink), backColorPrimary: solid(C.panel0), fontColorSecondary: solid(C.ink), backColorSecondary: solid(C.panel1), fontSize: 9 }],
      total: [{ fontColor: solid(C.ink), backColor: solid(C.panel1) }] } },
    pivotTable: { '*': { columnHeaders: [{ fontColor: solid(C.muted), backColor: solid(C.panel1), fontSize: 9 }], rowHeaders: [{ fontColor: solid(C.ink2), backColor: solid(C.panel0), fontSize: 9 }],
      values: [{ fontColorPrimary: solid(C.ink), backColorPrimary: solid(C.panel0), fontColorSecondary: solid(C.ink), backColorSecondary: solid(C.panel0), fontSize: 9 }], grid: [{ gridHorizontalColor: solid('#1C2740'), gridVerticalColor: solid('#1C2740') }] } },
    donutChart: { '*': { slices: [{ innerRadiusRatio: 68 }], labels: [{ color: solid(C.ink2) }], legend: [{ position: 'Right' }] } },
    lineChart: { '*': { lineStyles: [{ strokeWidth: 2, showMarker: false }] } },
    areaChart: { '*': { lineStyles: [{ strokeWidth: 2, showMarker: false }], seriesLabels: [{ show: false }] } },
    actionButton: { '*': { fill: [{ show: false }], outline: [{ show: false }], text: [{ show: false }], icon: [{ show: false }], background: [{ show: false }] } },
  },
};
fs.writeFileSync(path.join(THEME_DIR, 'Superstore_Midnight_Theme.json'), JSON.stringify(theme, null, 2));

// ---------- Build guide ----------
const r = n => Math.round(n);
let g = `# Superstore — Power BI Build Guide\n\nDesign: **"Superstore Midnight"** — deep navy canvas, glass panels, cyan→violet accents, slim icon rail on the left, slicers in the header.\nEverything here is sized for the default **16:9 canvas (1280 × 720)**. Positions are *X, Y, Width, Height* — type them in **Format → General → Properties → Size and position**.\n\n`;
g += `## 0. One-time setup\n\n1. Build the data model first: follow \`04_Docs/Data_Model.md\` (load 6 CSVs, 6 relationships, mark DimDate as date table).\n2. **View → Themes → Browse for themes** → \`02_Power_BI/Assets/Theme/Superstore_Midnight_Theme.json\`.\n3. Paste all measures from \`04_Docs/DAX_Measures.dax\` into a \`_Measures\` table (includes the extra ones used below).\n4. Create **7 pages** in this order: ${['Home', ...PAGES.map(p => p.title)].join(', ')}.\n5. On each page: **Format page → Canvas background → Image** → pick the matching PNG from \`02_Power_BI/Assets/Backgrounds/\`, **Image fit = Fit**, **Transparency = 0%**. Also set **Wallpaper** color to \`${C.bg0}\`.\n6. Turn off visual borders/backgrounds if any appear — the panels are already drawn in the background.\n\n`;
g += `## 1. Navigation (all pages)\n\n**Home page tiles** — insert **Buttons → Blank**, set *Action = Page navigation* to the page, then copy the position below. The theme makes blank buttons invisible; add a hover fill of \`${C.cyan}\` at 92% transparency for a glow effect.\n\n| Tile | Destination | X | Y | W | H |\n|---|---|---|---|---|---|\n`;
hm.tiles.forEach(t => g += `| ${t.name} | ${t.name} | ${t.x} | ${t.y} | ${t.w} | ${t.h} |\n`);
g += `\n**Left icon rail** (every content page) — 7 blank buttons, each **X 12, W 48, H 44**, Action = Page navigation (first one → Home). Group them, then copy-paste the group to every page (Ctrl+C / Ctrl+V keeps positions).\n\n| Icon | Destination | Y |\n|---|---|---|\n`;
NAV.forEach(([id, n], i) => g += `| ${n} | ${n === 'Home' ? 'Home' : n} | ${112 + i * 72 - 22} |\n`);
g += `\nTip: add a tooltip text on each rail button (Format → Action → Tooltip) with the page name.\n\n**Slicers** (every content page) — 4 **Dropdown** slicers, header off, **Y 21, W 132, H 34**:\n\n| Slicer | Field | X |\n|---|---|---|\n`;
[['Year','DimDate[Year]'],['Region','DimGeography[Region]'],['Segment','DimCustomer[Segment]'],['Category','DimProduct[Category]']].forEach(([n, f], i) => g += `| ${n} | \`${f}\` | ${692 + i * 144} |\n`);
g += `\nThen **View → Sync slicers** → tick all content pages for each slicer, so a filter follows you across pages.\n\n`;
PAGES.forEach((pg, i) => { g += `## ${i + 2}. ${pg.title}\n\nBackground: \`02_Power_BI/Assets/Backgrounds/${pg.file}.png\`\n\n| Visual | Type | Fields | X | Y | W | H |\n|---|---|---|---|---|---|---|\n`;
  pg.panels.forEach(p => { const pad = 8; if (p.kpi) g += `| ${p.t} | Card | \`${p.f}\` · category label = "${p.t}" | ${r(p.x + 12)} | ${r(p.y + 8)} | ${r(p.w - 80)} | ${r(p.h - 16)} |\n`;
    else g += `| ${p.t} | ${p.v} | ${p.f} | ${r(p.x + pad)} | ${r(p.y + pad)} | ${r(p.w - 2 * pad)} | ${r(p.h - 2 * pad)} |\n`; });
  g += '\n'; });
g += `## Story to tell (add as a small text box or in the visual subtitles)\n\n- **Overview:** $2.30M sales, $286K profit, 12.5% margin; Technology is the profit engine, West the best region.\n- **Trends:** 2015 dipped, then +29.5% (2016) and +20.4% (2017); Q4 + September carry the year.\n- **Products:** Tables, Bookcases and Supplies lose money — they carry the heaviest discounts.\n- **Customers:** 98% of customers return; new-customer acquisition shrinks every year.\n- **Geography:** California + New York ≈ 1/3 of sales; Texas, Ohio, Pennsylvania, Illinois lose the most.\n- **Discounts:** every discount level above 20% is loss-making — the single biggest profit lever.\n\n## Final polish checklist\n\n- [ ] Format numbers: Sales/Profit → \`$#,0.0K\` style (Display units = Thousands, 1 decimal), margins → percentage 1 decimal.\n- [ ] Turn on **Edit interactions** so donuts/bars cross-filter; set the rail buttons & slicers to *None*.\n- [ ] Visual titles left-aligned, 12pt (theme does this).\n- [ ] **File → Options → Report settings**: turn off "persistent filters" if you want a clean start each open.\n- [ ] Hide all key columns and the \`_Measures\` placeholder column.\n- [ ] Set Home as the first page and save the report.\n`;
fs.writeFileSync(path.join(DOCS, 'Manual_Build_Guide.md'), g);
console.log('files:', files.join(', '));

// ---------- Render PNG backgrounds (1920×1080) with Edge/Chrome headless ----------
const browser = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
if (!browser) console.warn('No Edge/Chrome found — PNG backgrounds not re-rendered. HTML sources are in ' + SRC);
else {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'superstore-edge-'));
  files.forEach(f => execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, '--force-device-scale-factor=1', '--window-size=1920,1080',
    `--screenshot=${path.join(BG, f + '.png')}`, 'file:///' + path.join(SRC, f + '.html').split(path.sep).join('/')], { stdio: 'ignore' }));
  fs.rmSync(SRC, { recursive: true, force: true });
  console.log(`Rendered ${files.length} backgrounds → ${BG}`);
}
