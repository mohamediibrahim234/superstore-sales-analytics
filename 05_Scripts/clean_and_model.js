// Superstore: clean raw CSV, build a star schema for Power BI, and export dashboard data.
// Usage: node 05_Scripts/clean_and_model.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const RAW = path.join(ROOT, '01_Data', 'Raw', 'Sample - Superstore.csv');
const OUT = path.join(ROOT, '01_Data', 'Clean'), MODEL = path.join(ROOT, '01_Data', 'Model'), DASH = path.join(ROOT, '03_Web_Dashboard');
[OUT, MODEL, DASH].forEach(d => fs.mkdirSync(d, { recursive: true }));

// ---- 1. Read with correct Windows-1252 decoding ----
const CP1252 = {0x80:'€',0x82:'‚',0x83:'ƒ',0x84:'„',0x85:'…',0x86:'†',0x87:'‡',0x88:'ˆ',0x89:'‰',0x8a:'Š',0x8b:'‹',0x8c:'Œ',0x8e:'Ž',0x91:'‘',0x92:'’',0x93:'“',0x94:'”',0x95:'•',0x96:'–',0x97:'—',0x98:'˜',0x99:'™',0x9a:'š',0x9b:'›',0x9c:'œ',0x9e:'ž',0x9f:'Ÿ'};
const buf = fs.readFileSync(RAW);
let txt = ''; let fixedChars = 0;
for (const b of buf) { if (CP1252[b]) { txt += CP1252[b]; fixedChars++; } else txt += String.fromCharCode(b); }

function parseCSV(t) { const rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i+1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; }
    else if (c === '\n') { r.push(f.replace(/\r$/, '')); rows.push(r); r = []; f = ''; } else f += c; }
  if (f || r.length) { r.push(f); rows.push(r); } return rows.filter(r => r.length > 1); }

const all = parseCSV(txt); const header = all.shift();
const log = [];
log.push(['Raw rows loaded', all.length]);
log.push(['Characters re-decoded from Windows-1252 (e.g. ” ™ –)', fixedChars]);

// ---- 2. Clean ----
const d = s => { const [m, dd, y] = s.split('/').map(Number); return new Date(Date.UTC(y, m - 1, dd)); };
const iso = dt => dt.toISOString().slice(0, 10);
let rows = all.map(r => { const o = {}; header.forEach((h, i) => o[h] = (r[i] || '').trim().replace(/\s+/g, ' ')); return o; });

// exact duplicates (ignoring Row ID)
const seen = new Set(); let dups = 0;
rows = rows.filter(r => { const k = header.slice(1).map(h => r[h]).join('|'); if (seen.has(k)) { dups++; return false; } seen.add(k); return true; });
log.push(['Exact duplicate line items removed', dups]);

let zipFix = 0;
rows.forEach(r => {
  if (r['Postal Code'].length < 5) { r['Postal Code'] = r['Postal Code'].padStart(5, '0'); zipFix++; }
  r.OrderDate = d(r['Order Date']); r.ShipDate = d(r['Ship Date']);
  r.Sales = +r.Sales; r.Quantity = +r.Quantity; r.Discount = +r.Discount; r.Profit = +r.Profit;
  r.ShipDays = Math.round((r.ShipDate - r.OrderDate) / 864e5);
});
log.push(['Postal codes restored to 5 digits (lost leading zero)', zipFix]);
log.push(['Rows where Ship Date < Order Date', rows.filter(r => r.ShipDays < 0).length]);
log.push(['Rows with missing values', rows.filter(r => header.some(h => r[h] === '')).length]);
log.push(['Rows with non-positive Sales or Quantity', rows.filter(r => r.Sales <= 0 || r.Quantity <= 0).length]);
log.push(['Constant column moved out of fact (Country = United States)', 1]);

// ---- 3. Dimensions ----
function dim(tag, keyFn, build) { const m = new Map(); rows.forEach(r => { const k = keyFn(r); if (!m.has(k)) m.set(k, build(r, m.size + 1)); r['_' + tag] = m.get(k).key; }); return [...m.values()]; }
const dimCustomer = dim('cust', r => r['Customer ID'], (r, i) => ({ key: i, CustomerID: r['Customer ID'], CustomerName: r['Customer Name'], Segment: r.Segment }));
const dimProduct = dim('prod', r => r['Product ID'] + '|' + r['Product Name'], (r, i) => ({ key: i, ProductID: r['Product ID'], ProductName: r['Product Name'], Category: r.Category, SubCategory: r['Sub-Category'] }));
const idNames = {}; dimProduct.forEach(p => idNames[p.ProductID] = (idNames[p.ProductID] || 0) + 1);
log.push(['Product IDs reused for 2 product names (fixed with surrogate ProductKey)', Object.values(idNames).filter(v => v > 1).length]);
const dimGeo = dim('geo', r => [r['Postal Code'], r.City, r.State].join('|'), (r, i) => ({ key: i, PostalCode: r['Postal Code'], City: r.City, State: r.State, Region: r.Region, Country: r.Country }));
const dimShip = dim('ship', r => r['Ship Mode'], (r, i) => ({ key: i, ShipMode: r['Ship Mode'] }));
const order = ['Same Day', 'First Class', 'Second Class', 'Standard Class']; dimShip.forEach(s => s.SortOrder = order.indexOf(s.ShipMode) + 1);

const minD = new Date(Date.UTC(2014, 0, 1)), maxD = new Date(Date.UTC(2017, 11, 31));
const MN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DN = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const dimDate = []; for (let t = +minD; t <= +maxD; t += 864e5) { const x = new Date(t);
  dimDate.push({ DateKey: +iso(x).replace(/-/g, ''), Date: iso(x), Year: x.getUTCFullYear(), Quarter: 'Q' + (Math.floor(x.getUTCMonth() / 3) + 1), MonthNo: x.getUTCMonth() + 1, MonthName: MN[x.getUTCMonth()], MonthShort: MN[x.getUTCMonth()].slice(0, 3), YearMonth: iso(x).slice(0, 7), WeekdayNo: x.getUTCDay() || 7, Weekday: DN[x.getUTCDay()], IsWeekend: x.getUTCDay() % 6 === 0 ? 1 : 0 }); }

const fact = rows.map(r => ({ RowID: +r['Row ID'], OrderID: r['Order ID'], OrderDateKey: +iso(r.OrderDate).replace(/-/g, ''), ShipDateKey: +iso(r.ShipDate).replace(/-/g, ''),
  CustomerKey: r._cust, ProductKey: r._prod, GeoKey: r._geo, ShipModeKey: r._ship, Sales: r.Sales, Quantity: r.Quantity, Discount: r.Discount, Profit: r.Profit,
  ShipDays: r.ShipDays }));

// ---- 4. Write CSVs (UTF-8 with BOM so Excel/Power BI read accents correctly) ----
const esc = v => { v = v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
function writeCSV(file, objs, rename = {}) { const cols = Object.keys(objs[0]); fs.writeFileSync(file, '﻿' + [cols.map(c => rename[c] || c).join(','), ...objs.map(o => cols.map(c => esc(o[c])).join(','))].join('\r\n'), 'utf8'); }
writeCSV(path.join(MODEL, 'FactSales.csv'), fact);
writeCSV(path.join(MODEL, 'DimCustomer.csv'), dimCustomer, { key: 'CustomerKey' });
writeCSV(path.join(MODEL, 'DimProduct.csv'), dimProduct, { key: 'ProductKey' });
writeCSV(path.join(MODEL, 'DimGeography.csv'), dimGeo, { key: 'GeoKey' });
writeCSV(path.join(MODEL, 'DimShipMode.csv'), dimShip, { key: 'ShipModeKey' });
writeCSV(path.join(MODEL, 'DimDate.csv'), dimDate);
writeCSV(path.join(OUT, 'Superstore_Clean.csv'), rows.map(r => ({ 'Row ID': +r['Row ID'], 'Order ID': r['Order ID'], 'Order Date': iso(r.OrderDate), 'Ship Date': iso(r.ShipDate), 'Ship Days': r.ShipDays,
  'Ship Mode': r['Ship Mode'], 'Customer ID': r['Customer ID'], 'Customer Name': r['Customer Name'], Segment: r.Segment, City: r.City, State: r.State, 'Postal Code': r['Postal Code'], Region: r.Region,
  'Product ID': r['Product ID'], Category: r.Category, 'Sub-Category': r['Sub-Category'], 'Product Name': r['Product Name'], Sales: r.Sales, Quantity: r.Quantity, Discount: r.Discount, Profit: r.Profit,
  'Profit Margin': +(r.Profit / r.Sales).toFixed(4), Year: r.OrderDate.getUTCFullYear(), Month: r.OrderDate.getUTCMonth() + 1 })));
log.push(['Clean line items written', rows.length]);

// ---- 5. Dashboard data (compact, index-encoded) ----
const segs = ['Consumer', 'Corporate', 'Home Office'];
const orders = [...new Set(rows.map(r => r['Order ID']))]; const oi = new Map(orders.map((o, i) => [o, i]));
const dash = {
  generated: new Date().toISOString().slice(0, 10),
  log, counts: { fact: fact.length, customers: dimCustomer.length, products: dimProduct.length, geos: dimGeo.length, ship: dimShip.length, dates: dimDate.length, orders: orders.length, rawRows: all.length },
  ship: dimShip.map(s => s.ShipMode), segs,
  cust: dimCustomer.map(c => [c.CustomerName, segs.indexOf(c.Segment)]),
  prod: dimProduct.map(p => [p.ProductName, p.Category, p.SubCategory]),
  geo: dimGeo.map(g => [g.City, g.State, g.Region]),
  // [order, day offset from 2014-01-01, ship days, ship, cust, geo, prod, sales, qty, discount, profit]
  rows: rows.map(r => [oi.get(r['Order ID']), Math.round((r.OrderDate - minD) / 864e5), r.ShipDays, r._ship - 1, r._cust - 1, r._geo - 1, r._prod - 1, +r.Sales.toFixed(2), r.Quantity, r.Discount, +r.Profit.toFixed(2)])
};
fs.writeFileSync(path.join(DASH, 'data.js'), 'window.SUPERSTORE=' + JSON.stringify(dash) + ';');
console.table(log); console.log(dash.counts);
