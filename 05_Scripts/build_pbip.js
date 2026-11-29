// Builds a complete Power BI Project (.pbip): semantic model (model.bim) + report (7 pages, visuals, navigation, slicers).
// Usage: node 05_Scripts/build_pbip.js [--force]  → regenerates 02_Power_BI/Superstore.pbip from scratch (original generator).
// NOTE: Power BI Desktop has since saved the project in its newer PBIR/TMDL format. Re-running this overwrites your saved report, so it refuses unless --force.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, '01_Data', 'Model');
const OUT = path.join(ROOT, '02_Power_BI'), ASSETS = path.join(OUT, 'Assets');
if (fs.existsSync(path.join(OUT, 'Superstore.Report', 'definition')) && !process.argv.includes('--force')) { console.error('02_Power_BI already holds a project saved by Power BI Desktop. Use --force to overwrite it.'); process.exit(1); }
if (process.argv.includes('--force')) { fs.rmSync(path.join(OUT, 'Superstore.Report', 'definition'), { recursive: true, force: true }); fs.rmSync(path.join(OUT, 'Superstore.SemanticModel', 'definition'), { recursive: true, force: true }); }
const SM = path.join(OUT, 'Superstore.SemanticModel'), RP = path.join(OUT, 'Superstore.Report');
const REG = path.join(RP, 'StaticResources', 'RegisteredResources'), SHARED = path.join(RP, 'StaticResources', 'SharedResources', 'BaseThemes');
// keep Power BI's local .pbi folders (cache/settings); replace everything else
fs.rmSync(path.join(RP, 'StaticResources'), { recursive: true, force: true });
[SM, RP, REG, SHARED].forEach(d => fs.mkdirSync(d, { recursive: true }));
const guid = () => crypto.randomUUID();
const w = (p, o) => fs.writeFileSync(p, typeof o === 'string' ? o : JSON.stringify(o, null, 2));

// =====================================================================
// 1. SEMANTIC MODEL (model.bim / TMSL)
// =====================================================================
const csvM = (file, types) => [
  'let',
  `    Source = Csv.Document(File.Contents("${path.join(DATA, file)}"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),`,
  '    Promoted = Table.PromoteHeaders(Source, [PromoteAllScalars = true]),',
  `    Typed = Table.TransformColumnTypes(Promoted, {${types.map(([c, t]) => `{"${c}", ${t}}`).join(', ')}}, "en-US")`,
  'in',
  '    Typed'];
const MT = { int64: 'Int64.Type', double: 'type number', string: 'type text', dateTime: 'type date' };
function table(name, file, cols, extra = {}) {
  return { name, columns: cols.map(([c, t, o = {}]) => ({ name: c, dataType: t, sourceColumn: c, summarizeBy: o.sum || 'none', ...(o.fmt ? { formatString: o.fmt } : {}), ...(o.hidden ? { isHidden: true } : {}), ...(o.sortBy ? { sortByColumn: o.sortBy } : {}), ...(o.key ? { isKey: true } : {}), ...(o.cat ? { dataCategory: o.cat } : {}), lineageTag: guid() })),
    partitions: [{ name, mode: 'import', source: { type: 'm', expression: csvM(file, cols.map(([c, t]) => [c, MT[t]])) } }], lineageTag: guid(), ...extra };
}
const H = { hidden: true };
const tables = [
  table('FactSales', 'FactSales.csv', [['RowID', 'int64', H], ['OrderID', 'string'], ['OrderDateKey', 'int64', H], ['ShipDateKey', 'int64', H], ['CustomerKey', 'int64', H], ['ProductKey', 'int64', H], ['GeoKey', 'int64', H], ['ShipModeKey', 'int64', H],
    ['Sales', 'double', { sum: 'sum', fmt: '\\$#,0.00' }], ['Quantity', 'int64', { sum: 'sum' }], ['Discount', 'double', { fmt: '0%' }], ['Profit', 'double', { sum: 'sum', fmt: '\\$#,0.00' }], ['ShipDays', 'int64']]),
  table('DimDate', 'DimDate.csv', [['DateKey', 'int64', H], ['Date', 'dateTime', { key: true, fmt: 'yyyy-mm-dd' }], ['Year', 'int64'], ['Quarter', 'string'], ['MonthNo', 'int64', H], ['MonthName', 'string', { sortBy: 'MonthNo' }], ['MonthShort', 'string', { sortBy: 'MonthNo' }],
    ['YearMonth', 'string'], ['WeekdayNo', 'int64', H], ['Weekday', 'string', { sortBy: 'WeekdayNo' }], ['IsWeekend', 'int64', H]], { dataCategory: 'Time' }),
  table('DimCustomer', 'DimCustomer.csv', [['CustomerKey', 'int64', H], ['CustomerID', 'string'], ['CustomerName', 'string'], ['Segment', 'string']]),
  table('DimProduct', 'DimProduct.csv', [['ProductKey', 'int64', H], ['ProductID', 'string'], ['ProductName', 'string'], ['Category', 'string'], ['SubCategory', 'string']]),
  table('DimGeography', 'DimGeography.csv', [['GeoKey', 'int64', H], ['PostalCode', 'string', { cat: 'PostalCode' }], ['City', 'string', { cat: 'City' }], ['State', 'string', { cat: 'StateOrProvince' }], ['Region', 'string'], ['Country', 'string', { cat: 'Country' }]]),
  table('DimShipMode', 'DimShipMode.csv', [['ShipModeKey', 'int64', H], ['ShipMode', 'string', { sortBy: 'SortOrder' }], ['SortOrder', 'int64', H]]),
];
const T = n => tables.find(t => t.name === n);
const calc = (tbl, name, expr, dataType, o = {}) => T(tbl).columns.push({ type: 'calculated', name, dataType, isDataTypeInferred: true, expression: expr, summarizeBy: 'none', lineageTag: guid(), ...o });
calc('FactSales', 'Discount Band', 'SWITCH ( TRUE (), FactSales[Discount] = 0, "No discount", FactSales[Discount] <= 0.2, "1–20%", FactSales[Discount] <= 0.4, "21–40%", "41–80%" )', 'string');
calc('DimCustomer', 'Sales Rank', 'RANKX ( ALL ( DimCustomer ), CALCULATE ( SUM ( FactSales[Sales] ) ), , DESC, SKIP )', 'int64');
calc('DimDate', 'Month Start', 'DATE ( YEAR ( DimDate[Date] ), MONTH ( DimDate[Date] ), 1 )', 'dateTime', { formatString: 'mmm yyyy' });
calc('DimCustomer', 'First Year', 'INT ( CALCULATE ( MIN ( FactSales[OrderDateKey] ) ) / 10000 )', 'int64');

const MEAS = [
  ['Total Sales', 'SUM ( FactSales[Sales] )', '\\$#,0'],
  ['Total Profit', 'SUM ( FactSales[Profit] )', '\\$#,0'],
  ['Total Quantity', 'SUM ( FactSales[Quantity] )', '#,0'],
  ['Profit Margin %', 'DIVIDE ( [Total Profit], [Total Sales] )', '0.0%'],
  ['Orders', 'DISTINCTCOUNT ( FactSales[OrderID] )', '#,0'],
  ['Customers', 'DISTINCTCOUNT ( FactSales[CustomerKey] )', '#,0'],
  ['Line Items', 'COUNTROWS ( FactSales )', '#,0'],
  ['Avg Order Value', 'DIVIDE ( [Total Sales], [Orders] )', '\\$#,0'],
  ['Avg Discount', 'AVERAGE ( FactSales[Discount] )', '0.0%'],
  ['Avg Ship Days', 'AVERAGE ( FactSales[ShipDays] )', '0.0'],
  ['Sales PY', 'CALCULATE ( [Total Sales], SAMEPERIODLASTYEAR ( DimDate[Date] ) )', '\\$#,0'],
  ['Profit PY', 'CALCULATE ( [Total Profit], SAMEPERIODLASTYEAR ( DimDate[Date] ) )', '\\$#,0'],
  ['Sales YoY %', 'DIVIDE ( [Total Sales] - [Sales PY], [Sales PY] )', '+0.0%;-0.0%;0.0%'],
  ['Profit YoY %', 'DIVIDE ( [Total Profit] - [Profit PY], [Profit PY] )', '+0.0%;-0.0%;0.0%'],
  ['Sales YTD', 'TOTALYTD ( [Total Sales], DimDate[Date] )', '\\$#,0'],
  ['Sales by Ship Date', 'CALCULATE ( [Total Sales], USERELATIONSHIP ( DimDate[DateKey], FactSales[ShipDateKey] ) )', '\\$#,0'],
  ['Sales per Customer', 'DIVIDE ( [Total Sales], [Customers] )', '\\$#,0'],
  ['Orders per Customer', 'DIVIDE ( [Orders], [Customers] )', '0.0'],
  ['Repeat Customers', 'COUNTROWS ( FILTER ( VALUES ( FactSales[CustomerKey] ), CALCULATE ( DISTINCTCOUNT ( FactSales[OrderID] ) ) > 1 ) )', '#,0'],
  ['Repeat Customer Rate %', 'DIVIDE ( [Repeat Customers], [Customers] )', '0.0%'],
  ['New Customers', 'VAR y = MAX ( DimDate[Year] ) RETURN CALCULATE ( DISTINCTCOUNT ( FactSales[CustomerKey] ), KEEPFILTERS ( DimCustomer[First Year] = y ) )', '#,0'],
  ['Returning Customers', '[Customers] - [New Customers]', '#,0'],
  ['High Discount Sales (>20%)', 'CALCULATE ( [Total Sales], FactSales[Discount] > 0.2 )', '\\$#,0'],
  ['High Discount Profit (>20%)', 'CALCULATE ( [Total Profit], FactSales[Discount] > 0.2 )', '\\$#,0'],
  ['Loss-Making Products', 'COUNTROWS ( FILTER ( VALUES ( FactSales[ProductKey] ), [Total Profit] < 0 ) )', '#,0'],
  ['Products Sold', 'DISTINCTCOUNT ( FactSales[ProductKey] )', '#,0'],
  ['States Served', 'COUNTROWS ( FILTER ( VALUES ( DimGeography[State] ), [Total Sales] > 0 ) )', '#,0'],
  ['Cities Served', 'COUNTROWS ( FILTER ( SUMMARIZE ( DimGeography, DimGeography[City], DimGeography[State] ), [Total Sales] > 0 ) )', '#,0'],
  ['Unprofitable States', 'COUNTROWS ( FILTER ( VALUES ( DimGeography[State] ), [Total Profit] < 0 ) )', '#,0'],
  ['Top State', 'MAXX ( TOPN ( 1, VALUES ( DimGeography[State] ), [Total Sales] ), DimGeography[State] )', null],
  ['Top Sub-category', 'MAXX ( TOPN ( 1, VALUES ( DimProduct[SubCategory] ), [Total Profit] ), DimProduct[SubCategory] )', null],
  ['Best Month', 'MAXX ( TOPN ( 1, VALUES ( DimDate[YearMonth] ), [Total Sales] ), DimDate[YearMonth] )', null],
  ['Cumulative Sales %', 'VAR r = MAX ( DimCustomer[Sales Rank] ) RETURN DIVIDE ( CALCULATE ( [Total Sales], REMOVEFILTERS ( DimCustomer ), DimCustomer[Sales Rank] <= r ), CALCULATE ( [Total Sales], REMOVEFILTERS ( DimCustomer ) ) )', '0.0%'],
  ['Profit Color', 'IF ( [Total Profit] < 0, "#FB7185", "#22D3EE" )', null],
];
// KPI-card versions of measures: never BLANK. Numbers fall back to 0, text to "No sales",
// YoY to "No prior year". Charts keep the plain measures so empty categories stay hidden.
const KPI = n => `KPI ${n}`;
const CARD_MEASURES = ['Total Sales', 'Total Profit', 'Profit Margin %', 'Orders', 'Customers', 'Sales YoY %', 'Profit YoY %', 'Avg Order Value', 'Best Month',
  'Products Sold', 'Top Sub-category', 'Loss-Making Products', 'Avg Discount', 'Sales per Customer', 'Orders per Customer', 'Repeat Customer Rate %',
  'States Served', 'Cities Served', 'Top State', 'Unprofitable States', 'High Discount Sales (>20%)', 'High Discount Profit (>20%)', 'Avg Ship Days'];
const fmtOf = n => (MEAS.find(x => x[0] === n) || [])[2];
CARD_MEASURES.forEach(n => {
  if (!MEAS.find(x => x[0] === n)) throw new Error('Unknown card measure ' + n);
  let expr, fmt = fmtOf(n);
  if (n === 'Sales YoY %' || n === 'Profit YoY %') {
    const py = n.startsWith('Sales') ? '[Sales PY]' : '[Profit PY]';
    expr = `IF ( ISBLANK ( ${py} ), "No prior year", FORMAT ( COALESCE ( [${n}], 0 ), "+0.0%;-0.0%;0.0%" ) )`; fmt = null;
  } else if (!fmt) expr = `COALESCE ( [${n}], "No sales" )`;
  else expr = `COALESCE ( [${n}], 0 )`;
  MEAS.push([KPI(n), expr, fmt, 'KPI cards']);
});
tables.unshift({ name: '_Measures', lineageTag: guid(),
  columns: [{ name: 'Dummy', dataType: 'string', sourceColumn: 'Dummy', isHidden: true, summarizeBy: 'none', lineageTag: guid() }],
  partitions: [{ name: '_Measures', mode: 'import', source: { type: 'm', expression: ['let', '    Source = #table(type table [Dummy = text], {})', 'in', '    Source'] } }],
  measures: MEAS.map(([name, expression, fmt, folder]) => ({ name, expression, ...(fmt ? { formatString: fmt } : {}), ...(folder ? { displayFolder: folder } : {}), lineageTag: guid() })) });

const rel = (fc, tt, tc, active = true) => ({ name: guid(), fromTable: 'FactSales', fromColumn: fc, toTable: tt, toColumn: tc, ...(active ? {} : { isActive: false }) });
const model = { compatibilityLevel: 1567, model: {
  culture: 'en-US', dataAccessOptions: { legacyRedirects: true, returnErrorValuesAsNull: true }, defaultPowerBIDataSourceVersion: 'powerBI_V3', sourceQueryCulture: 'en-US',
  tables, relationships: [rel('OrderDateKey', 'DimDate', 'DateKey'), rel('ShipDateKey', 'DimDate', 'DateKey', false), rel('CustomerKey', 'DimCustomer', 'CustomerKey'), rel('ProductKey', 'DimProduct', 'ProductKey'), rel('GeoKey', 'DimGeography', 'GeoKey'), rel('ShipModeKey', 'DimShipMode', 'ShipModeKey')],
  annotations: [{ name: 'PBI_QueryOrder', value: JSON.stringify(tables.map(t => t.name)) }, { name: '__PBI_TimeIntelligenceEnabled', value: '0' }, { name: 'PBIDesktopVersion', value: '2.160' }] } };
w(path.join(SM, 'model.bim'), model);
w(path.join(SM, 'definition.pbism'), { version: '1.0', settings: {} });
w(path.join(SM, '.platform'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json', metadata: { type: 'SemanticModel', displayName: 'Superstore' }, config: { version: '2.0', logicalId: guid() } });

// =====================================================================
// 2. REPORT (legacy report.json layout, version 5.67 — same as your .pbix)
// =====================================================================
const L = v => ({ expr: { Literal: { Value: v } } });
const S = s => L(`'${String(s).replace(/'/g, "''")}'`);
const B = b => L(b ? 'true' : 'false');
const D = n => L(`${n}D`);
const col = c => ({ solid: { color: S(c) } });
const m = name => ({ kind: 'm', entity: '_Measures', prop: name });
const c = (entity, prop) => ({ kind: 'c', entity, prop });
const fieldExpr = (f, src) => f.kind === 'm' ? { Measure: { Expression: { SourceRef: { Source: src } }, Property: f.prop } } : { Column: { Expression: { SourceRef: { Source: src } }, Property: f.prop } };
const fieldExprEntity = f => f.kind === 'm' ? { Measure: { Expression: { SourceRef: { Entity: f.entity } }, Property: f.prop } } : { Column: { Expression: { SourceRef: { Entity: f.entity } }, Property: f.prop } };
const qref = f => `${f.entity}.${f.prop}`;

let vid = 0; const vname = () => crypto.createHash('md5').update('v' + (++vid)).digest('hex').slice(0, 20);
function container(x, y, wd, ht, z, single) {
  const name = vname();
  const cfg = { name, layouts: [{ id: 0, position: { x, y, z, width: wd, height: ht, tabOrder: z } }], singleVisual: single };
  return { x, y, z, width: wd, height: ht, tabOrder: z, config: JSON.stringify(cfg), filters: single._filters ? JSON.stringify(single._filters) : '[]' };
}
function visual(type, roles, opt = {}) {
  const ents = [...new Set(Object.values(roles).flat().map(f => f.entity))];
  const alias = Object.fromEntries(ents.map((e, i) => [e, 's' + i]));
  const seen = new Set(), select = [];
  Object.values(roles).flat().forEach(f => { if (seen.has(qref(f))) return; seen.add(qref(f)); select.push({ ...fieldExpr(f, alias[f.entity]), Name: qref(f), NativeReferenceName: f.prop }); });
  const proto = { Version: 2, From: ents.map(e => ({ Name: alias[e], Entity: e, Type: 0 })), Select: select };
  if (opt.sort) proto.OrderBy = [{ Direction: opt.sort[1] === 'asc' ? 1 : 2, Expression: fieldExpr(opt.sort[0], alias[opt.sort[0].entity]) }];
  const projections = Object.fromEntries(Object.entries(roles).map(([r, fs]) => [r, fs.map((f, i) => ({ queryRef: qref(f), ...(['Category', 'Rows', 'Values', 'Group'].includes(r) && f.kind === 'c' && i === 0 && type !== 'tableEx' ? { active: true } : {}) }))]));
  if (type === 'actionButton') return { visualType: type, drillFilterOtherVisuals: true, howCreated: 'InsertVisualButton', objects: opt.objects || {}, vcObjects: opt.vc || {} };
  const sv = { visualType: type, projections, prototypeQuery: proto, drillFilterOtherVisuals: true, ...(opt.sort ? { hasDefaultSort: true } : {}),
    objects: opt.objects || {}, vcObjects: { ...(opt.title ? { title: [{ properties: { show: B(true), text: S(opt.title) } }] } : { title: [{ properties: { show: B(false) } }] }), background: [{ properties: { show: B(false) } }], ...(opt.vc || {}) } };
  if (opt.colProps) sv.columnProperties = opt.colProps;
  if (opt.sync) sv.syncGroup = { groupName: opt.sync, fieldChanges: true, filterChanges: true };
  if (opt.topN) sv._filters = [topN(opt.topN)];
  return sv;
}
function topN({ field, by, n, dir = 'desc' }) {
  return { name: vname(), expression: fieldExprEntity(field), type: 'TopN', howCreated: 1,
    filter: { Version: 2, From: [{ Name: 'subquery', Expression: { Subquery: { Query: { Version: 2, From: [{ Name: 'd', Entity: field.entity, Type: 0 }, { Name: 'm', Entity: by.entity, Type: 0 }],
      Select: [{ ...fieldExpr(field, 'd'), Name: 'field' }], OrderBy: [{ Direction: dir === 'asc' ? 1 : 2, Expression: fieldExpr(by, 'm') }], Top: n } } }, Type: 2 }, { Name: 'd', Entity: field.entity, Type: 0 }],
      Where: [{ Condition: { In: { Expressions: [fieldExpr(field, 'd')], Table: { SourceRef: { Source: 'subquery' } } } } }] } };
}
const labelsOn = { labels: [{ properties: { show: B(true), color: col('#C9D4E8'), fontSize: D(9) } }] };
const profitColor = { dataPoint: [{ properties: { fill: { solid: { color: { expr: fieldExprEntity(m('Profit Color')) } } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }] } }] };
function gradient(f, rule) {
  const fillRule = { FillRule: { Input: fieldExprEntity(f), FillRule: rule } };
  return { values: [{ properties: { backColor: { solid: { color: { expr: fillRule } } } },
    selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }], metadata: qref(f) } }] };
}
// inside a FillRule, values are bare Literals (no "expr" wrapper)
const RL = v => ({ Literal: { Value: v } });
const nullAsZero = { strategy: RL("'asZero'") };
const grad2 = (f, lo, hi) => gradient(f, { linearGradient2: { min: { color: RL(`'${lo}'`) }, max: { color: RL(`'${hi}'`) }, nullColoringStrategy: nullAsZero } });
const grad3 = f => gradient(f, { linearGradient3: { min: { color: RL("'#FB7185'"), value: RL('-0.3D') }, mid: { color: RL("'#1E293B'"), value: RL('0D') }, max: { color: RL("'#22D3EE'"), value: RL('0.3D') }, nullColoringStrategy: nullAsZero } });
const FONT_BOLD = "'Segoe UI Bold', wf_segoe-ui_bold, helvetica, arial, sans-serif";
const pctLabels = { labels: [{ properties: { show: B(true), labelStyle: S('Percent of total'), color: col('#C9D4E8'), fontSize: D(9) } }] };
const colWidth = (f, px) => ({ columnWidth: [{ properties: { value: D(px) }, selector: { metadata: qref(f) } }] });
const card = (x, y, wd, ht, meas) => visual('card', { Values: [m(KPI(meas))] }, { colProps: { [`_Measures.${KPI(meas)}`]: { displayName: meas } }, objects: {
  labels: [{ properties: { color: col('#E6EDF7'), fontSize: D(24), fontFamily: S(FONT_BOLD), ...(meas === 'Total Sales' ? { labelPrecision: L('2L') } : {}) } }],
  categoryLabels: [{ properties: { show: B(true), color: col('#8FA0BF'), fontSize: D(10) } }] } });

// ---------- Pages ----------
const PAGES = [
  { id: 'home', name: 'Home', bg: '00_Home.png' },
  { id: 'overview', name: 'Executive Overview', bg: '01_Executive_Overview.png' },
  { id: 'trends', name: 'Sales Trends', bg: '02_Sales_Trends.png' },
  { id: 'products', name: 'Products', bg: '03_Products.png' },
  { id: 'customers', name: 'Customers', bg: '04_Customers.png' },
  { id: 'geo', name: 'Geography', bg: '05_Geography.png' },
  { id: 'discount', name: 'Discounts & Shipping', bg: '06_Discounts_Shipping.png' },
];
const SEC = id => 'ReportSection' + crypto.createHash('md5').update(id).digest('hex').slice(0, 14);
const kpiPos = n => { const W = 1172, g = 12, wd = (W - g * (n - 1)) / n; return [...Array(n)].map((_, i) => [92 + i * (wd + g) + 12, 92, wd - 80, 76]); };
const P = (x, y, wd, ht) => [x + 8, y + 8, wd - 16, ht - 16];
const V = {
  overview: [
    ...['Total Sales', 'Total Profit', 'Profit Margin %', 'Orders', 'Customers'].map((k, i) => [...kpiPos(5)[i], card(0, 0, 0, 0, k)]),
    [...P(92, 188, 760, 252), visual('areaChart', { Category: [c('DimDate', 'Month Start')], Y: [m('Total Sales'), m('Total Profit')] }, { title: 'Sales & Profit by Month', sort: [c('DimDate', 'Month Start'), 'asc'], objects: { categoryAxis: [{ properties: { axisType: S('Scalar') } }] } })],
    [...P(864, 188, 400, 252), visual('donutChart', { Category: [c('DimCustomer', 'Segment')], Y: [m('Total Sales')] }, { title: 'Sales by Segment', objects: pctLabels })],
    [...P(92, 452, 380, 256), visual('clusteredColumnChart', { Category: [c('DimProduct', 'Category')], Y: [m('Total Sales'), m('Total Profit')] }, { title: 'Sales vs Profit by Category', objects: labelsOn })],
    [...P(484, 452, 380, 256), visual('clusteredBarChart', { Category: [c('DimGeography', 'Region')], Y: [m('Total Sales')] }, { title: 'Sales by Region', sort: [m('Total Sales'), 'desc'], objects: labelsOn })],
    [...P(876, 452, 388, 256), visual('tableEx', { Values: [c('DimProduct', 'SubCategory'), m('Total Sales'), m('Total Profit'), m('Profit Margin %')] }, { title: 'Sub-category Profitability', sort: [m('Total Profit'), 'desc'] })],
  ],
  trends: [
    ...['Sales YoY %', 'Profit YoY %', 'Avg Order Value', 'Best Month'].map((k, i) => [...kpiPos(4)[i], card(0, 0, 0, 0, k)]),
    [...P(92, 188, 440, 252), visual('clusteredColumnChart', { Category: [c('DimDate', 'Year')], Y: [m('Total Sales')] }, { title: 'Sales by Year', sort: [c('DimDate', 'Year'), 'asc'], objects: { ...labelsOn, categoryAxis: [{ properties: { axisType: S('Categorical') } }] } })],
    [...P(544, 188, 720, 252), visual('lineChart', { Category: [c('DimDate', 'MonthShort')], Y: [m('Sales YTD')], Series: [c('DimDate', 'Year')] }, { title: 'Cumulative Sales (YTD) by Year', sort: [c('DimDate', 'MonthShort'), 'asc'] })],
    [...P(92, 452, 760, 256), visual('pivotTable', { Rows: [c('DimDate', 'Year')], Columns: [c('DimDate', 'MonthShort')], Values: [m('Total Sales')] }, { title: 'Seasonality Heatmap — Sales by Month', objects: grad2(m('Total Sales'), '#0E1628', '#22D3EE') })],
    [...P(864, 452, 400, 256), visual('clusteredColumnChart', { Category: [c('DimDate', 'Weekday')], Y: [m('Orders')] }, { title: 'Orders by Weekday', sort: [c('DimDate', 'Weekday'), 'asc'] })],
  ],
  products: [
    ...['Products Sold', 'Top Sub-category', 'Loss-Making Products', 'Avg Discount'].map((k, i) => [...kpiPos(4)[i], card(0, 0, 0, 0, k)]),
    [...P(92, 188, 380, 520), visual('barChart', { Category: [c('DimProduct', 'SubCategory')], Y: [m('Total Sales')], Series: [c('DimProduct', 'Category')] }, { title: 'Sales by Sub-category', sort: [m('Total Sales'), 'desc'] })],
    [...P(484, 188, 380, 520), visual('clusteredBarChart', { Category: [c('DimProduct', 'SubCategory')], Y: [m('Total Profit')] }, { title: 'Profit by Sub-category', sort: [m('Total Profit'), 'desc'], objects: { ...profitColor, ...labelsOn } })],
    [...P(876, 188, 388, 254), visual('scatterChart', { Category: [c('DimProduct', 'SubCategory')], X: [m('Avg Discount')], Y: [m('Profit Margin %')], Size: [m('Total Sales')], Series: [c('DimProduct', 'Category')] }, { title: 'Discount vs Profit Margin' })],
    [...P(876, 454, 388, 254), visual('tableEx', { Values: [c('DimProduct', 'ProductName'), m('Total Sales'), m('Total Profit')] }, { title: 'Top 10 Products', sort: [m('Total Sales'), 'desc'], objects: { ...colWidth(c('DimProduct', 'ProductName'), 200), ...colWidth(m('Total Sales'), 70), ...colWidth(m('Total Profit'), 70) }, topN: { field: c('DimProduct', 'ProductName'), by: m('Total Sales'), n: 10 } })],
  ],
  customers: [
    ...['Customers', 'Sales per Customer', 'Orders per Customer', 'Repeat Customer Rate %'].map((k, i) => [...kpiPos(4)[i], card(0, 0, 0, 0, k)]),
    [...P(92, 188, 380, 252), visual('clusteredColumnChart', { Category: [c('DimCustomer', 'Segment')], Y: [m('Total Sales'), m('Total Profit')] }, { title: 'Sales & Profit by Segment', objects: labelsOn })],
    [...P(484, 188, 380, 252), visual('columnChart', { Category: [c('DimDate', 'Year')], Y: [m('Returning Customers'), m('New Customers')] }, { title: 'New vs Returning Customers', sort: [c('DimDate', 'Year'), 'asc'], objects: { categoryAxis: [{ properties: { axisType: S('Categorical') } }] } })],
    [...P(876, 188, 388, 252), visual('lineChart', { Category: [c('DimCustomer', 'Sales Rank')], Y: [m('Cumulative Sales %')] }, { title: 'Customer Concentration (Pareto)', sort: [c('DimCustomer', 'Sales Rank'), 'asc'], objects: { categoryAxis: [{ properties: { axisType: S('Scalar') } }] } })],
    [...P(92, 452, 1172, 256), visual('tableEx', { Values: [c('DimCustomer', 'CustomerName'), c('DimCustomer', 'Segment'), m('Orders'), m('Total Sales'), m('Total Profit'), m('Profit Margin %')] }, { title: 'Top 10 Customers', sort: [m('Total Sales'), 'desc'], topN: { field: c('DimCustomer', 'CustomerName'), by: m('Total Sales'), n: 10 } })],
  ],
  geo: [
    ...['States Served', 'Cities Served', 'Top State', 'Unprofitable States'].map((k, i) => [...kpiPos(4)[i], card(0, 0, 0, 0, k)]),
    [...P(92, 188, 700, 330), visual('treemap', { Group: [c('DimGeography', 'Region')], Details: [c('DimGeography', 'State')], Values: [m('Total Sales')] }, { title: 'Sales by Region → State', objects: { labels: [{ properties: { show: B(true), fontSize: D(9) } }] } })],
    [...P(92, 530, 700, 178), visual('pivotTable', { Rows: [c('DimGeography', 'Region')], Columns: [c('DimProduct', 'Category')], Values: [m('Profit Margin %')] }, { title: 'Profit Margin: Region × Category', objects: grad3(m('Profit Margin %')) })],
    [...P(804, 188, 460, 254), visual('clusteredBarChart', { Category: [c('DimGeography', 'State')], Y: [m('Total Sales')] }, { title: 'Top 10 States by Sales', sort: [m('Total Sales'), 'desc'], objects: labelsOn, topN: { field: c('DimGeography', 'State'), by: m('Total Sales'), n: 10 } })],
    [...P(804, 454, 460, 254), visual('clusteredBarChart', { Category: [c('DimGeography', 'State')], Y: [m('Total Profit')] }, { title: 'States Losing the Most', sort: [m('Total Profit'), 'asc'], objects: { ...profitColor, ...labelsOn }, topN: { field: c('DimGeography', 'State'), by: m('Total Profit'), n: 10, dir: 'asc' } })],
  ],
  discount: [
    ...['Avg Discount', 'High Discount Sales (>20%)', 'High Discount Profit (>20%)', 'Avg Ship Days'].map((k, i) => [...kpiPos(4)[i], card(0, 0, 0, 0, k)]),
    [...P(92, 188, 760, 252), visual('clusteredColumnChart', { Category: [c('FactSales', 'Discount')], Y: [m('Profit Margin %')] }, { title: 'Profit Margin by Discount Level', sort: [c('FactSales', 'Discount'), 'asc'], objects: { ...profitColor, ...labelsOn, categoryAxis: [{ properties: { axisType: S('Categorical') } }] } })],
    [...P(864, 188, 400, 252), visual('donutChart', { Category: [c('FactSales', 'Discount Band')], Y: [m('Total Sales')] }, { title: 'Sales by Discount Band', objects: pctLabels })],
    [...P(92, 452, 380, 256), visual('clusteredBarChart', { Category: [c('DimShipMode', 'ShipMode')], Y: [m('Orders')] }, { title: 'Orders by Ship Mode', sort: [c('DimShipMode', 'ShipMode'), 'asc'], objects: labelsOn })],
    [...P(484, 452, 380, 256), visual('clusteredBarChart', { Category: [c('DimShipMode', 'ShipMode')], Y: [m('Avg Ship Days')] }, { title: 'Avg Days to Ship by Mode', sort: [c('DimShipMode', 'ShipMode'), 'asc'], objects: labelsOn })],
    [...P(876, 452, 388, 256), visual('pivotTable', { Rows: [c('DimShipMode', 'ShipMode')], Columns: [c('FactSales', 'ShipDays')], Values: [m('Line Items')] }, { title: 'Ship Mode × Days to Ship', objects: grad2(m('Line Items'), '#0E1628', '#A78BFA') })],
  ],
};

// navigation buttons
function navButton(x, y, wd, ht, target, tip) {
  return visual('actionButton', {}, { vc: { visualLink: [{ properties: { show: B(true), type: S('PageNavigation'), navigationSection: S(SEC(target)) } }], background: [{ properties: { show: B(false) } }] },
    objects: { icon: [{ properties: { shapeType: S('blank') }, selector: { id: 'default' } }],
      fill: [{ properties: { show: B(false) }, selector: { id: 'default' } }, { properties: { show: B(true), fillColor: col('#22D3EE'), transparency: D(88) }, selector: { id: 'hover' } }],
      outline: [{ properties: { show: B(false) }, selector: { id: 'default' } }], text: [{ properties: { show: B(false) }, selector: { id: 'default' } }] } });
}
const slicer = (field, group) => visual('slicer', { Values: [field] }, { sync: group, objects: { data: [{ properties: { mode: S('Dropdown') } }], header: [{ properties: { show: B(false) } }],
  items: [{ properties: { fontColor: col('#E6EDF7'), background: col('#111C33'), textSize: D(10) } }], general: [{ properties: { outlineColor: col('#1F2B47') } }] } });
const SLICERS = [[c('DimDate', 'Year'), 'Year'], [c('DimGeography', 'Region'), 'Region'], [c('DimCustomer', 'Segment'), 'Segment'], [c('DimProduct', 'Category'), 'Category']];
const HOME_TILES = ['overview', 'trends', 'products', 'customers', 'geo', 'discount'];

const sections = PAGES.map((pg, ordinal) => {
  const items = [];
  if (pg.id === 'home') HOME_TILES.forEach((t, i) => items.push([700 + (i % 2) * 272, 120 + Math.floor(i / 2) * 176, 256, 160, navButton(0, 0, 0, 0, t, PAGES.find(p => p.id === t).name)]));
  else {
    PAGES.forEach((p, i) => items.push([12, 112 + i * 72 - 22, 48, 44, navButton(0, 0, 0, 0, p.id, p.name)]));
    SLICERS.forEach(([f, g], i) => items.push([692 + i * 144, 21, 132, 34, slicer(f, g)]));
    V[pg.id].forEach(v => items.push(v));
  }
  const imgName = 'bg_' + pg.bg;
  return { name: SEC(pg.id), displayName: pg.name, displayOption: 1, filters: '[]', height: 720, width: 1280, ordinal,
    config: JSON.stringify({ objects: {
      background: [{ properties: { image: { image: { name: S(pg.bg), url: { expr: { ResourcePackageItem: { PackageName: 'RegisteredResources', PackageType: 1, ItemName: imgName } } }, scaling: S('Fit') } }, transparency: D(0) } }],
      outspace: [{ properties: { color: col('#060A14'), transparency: D(0) } }] } }),
    visualContainers: items.map(([x, y, wd, ht, sv], z) => container(Math.round(x), Math.round(y), Math.round(wd), Math.round(ht), z, sv)) };
});

// resources
const THEME = 'SuperstoreMidnight.json';
fs.copyFileSync(path.join(ASSETS, 'Theme', 'Superstore_Midnight_Theme.json'), path.join(REG, THEME));
const baseTheme = path.join(ASSETS, 'Theme', 'CY25SU10_base_theme.json');
fs.copyFileSync(baseTheme, path.join(SHARED, 'CY25SU10.json'));
PAGES.forEach(p => fs.copyFileSync(path.join(ASSETS, 'Backgrounds', p.bg), path.join(REG, 'bg_' + p.bg)));
const ver = { visual: '2.1.0', report: '3.0.0', page: '2.3.0' };
const report = {
  config: JSON.stringify({ version: '5.67', themeCollection: { baseTheme: { name: 'CY25SU10', version: ver, type: 2 }, customTheme: { name: THEME, version: ver, type: 1 } },
    activeSectionIndex: 0, defaultDrillFilterOtherVisuals: true,
    settings: { useNewFilterPaneExperience: true, allowChangeFilterTypes: true, useStylableVisualContainerHeader: true, queryLimitOption: 6, exportDataMode: 1, useDefaultAggregateDisplayName: true, useEnhancedTooltips: true },
    objects: { section: [{ properties: { verticalAlignment: S('Middle') } }], outspacePane: [{ properties: { expanded: B(false) } }] } }),
  layoutOptimization: 0,
  resourcePackages: [
    { resourcePackage: { name: 'SharedResources', type: 2, items: [{ type: 202, path: 'BaseThemes/CY25SU10.json', name: 'CY25SU10' }], disabled: false } },
    { resourcePackage: { name: 'RegisteredResources', type: 1, items: [{ type: 201, path: THEME, name: THEME }, ...PAGES.map(p => ({ type: 100, path: 'bg_' + p.bg, name: 'bg_' + p.bg }))], disabled: false } }],
  sections, theme: THEME };
w(path.join(RP, 'report.json'), report);
w(path.join(RP, 'definition.pbir'), { version: '1.0', datasetReference: { byPath: { path: '../Superstore.SemanticModel' }, byConnection: null } });
w(path.join(RP, '.platform'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json', metadata: { type: 'Report', displayName: 'Superstore' }, config: { version: '2.0', logicalId: guid() } });
w(path.join(OUT, 'Superstore.pbip'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json', version: '1.0', artifacts: [{ report: { path: 'Superstore.Report' } }], settings: { enableAutoRecovery: true } });
w(path.join(OUT, '.gitignore'), '**/.pbi/localSettings.json\n**/.pbi/cache.abf\n');
console.log(`Built ${OUT}\n  tables: ${tables.length}, measures: ${MEAS.length}, pages: ${sections.length}, visuals: ${sections.reduce((a, s) => a + s.visualContainers.length, 0)}`);
