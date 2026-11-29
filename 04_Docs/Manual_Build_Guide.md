# Superstore — Power BI Build Guide

Design: **"Superstore Midnight"** — deep navy canvas, glass panels, cyan→violet accents, slim icon rail on the left, slicers in the header.
Everything here is sized for the default **16:9 canvas (1280 × 720)**. Positions are *X, Y, Width, Height* — type them in **Format → General → Properties → Size and position**.

## 0. One-time setup

1. Build the data model first: follow `04_Docs/Data_Model.md` (load 6 CSVs, 6 relationships, mark DimDate as date table).
2. **View → Themes → Browse for themes** → `02_Power_BI/Assets/Theme/Superstore_Midnight_Theme.json`.
3. Paste all measures from `04_Docs/DAX_Measures.dax` into a `_Measures` table (includes the extra ones used below).
4. Create **7 pages** in this order: Home, Executive Overview, Sales Trends, Products, Customers, Geography, Discounts & Shipping.
5. On each page: **Format page → Canvas background → Image** → pick the matching PNG from `02_Power_BI/Assets/Backgrounds/`, **Image fit = Fit**, **Transparency = 0%**. Also set **Wallpaper** color to `#060A14`.
6. Turn off visual borders/backgrounds if any appear — the panels are already drawn in the background.

## 1. Navigation (all pages)

**Home page tiles** — insert **Buttons → Blank**, set *Action = Page navigation* to the page, then copy the position below. The theme makes blank buttons invisible; add a hover fill of `#22D3EE` at 92% transparency for a glow effect.

| Tile | Destination | X | Y | W | H |
|---|---|---|---|---|---|
| Executive Overview | Executive Overview | 700 | 120 | 256 | 160 |
| Sales Trends | Sales Trends | 972 | 120 | 256 | 160 |
| Products | Products | 700 | 296 | 256 | 160 |
| Customers | Customers | 972 | 296 | 256 | 160 |
| Geography | Geography | 700 | 472 | 256 | 160 |
| Discounts & Shipping | Discounts & Shipping | 972 | 472 | 256 | 160 |

**Left icon rail** (every content page) — 7 blank buttons, each **X 12, W 48, H 44**, Action = Page navigation (first one → Home). Group them, then copy-paste the group to every page (Ctrl+C / Ctrl+V keeps positions).

| Icon | Destination | Y |
|---|---|---|
| Home | Home | 90 |
| Executive Overview | Executive Overview | 162 |
| Sales Trends | Sales Trends | 234 |
| Products | Products | 306 |
| Customers | Customers | 378 |
| Geography | Geography | 450 |
| Discounts & Shipping | Discounts & Shipping | 522 |

Tip: add a tooltip text on each rail button (Format → Action → Tooltip) with the page name.

**Slicers** (every content page) — 4 **Dropdown** slicers, header off, **Y 21, W 132, H 34**:

| Slicer | Field | X |
|---|---|---|
| Year | `DimDate[Year]` | 692 |
| Region | `DimGeography[Region]` | 836 |
| Segment | `DimCustomer[Segment]` | 980 |
| Category | `DimProduct[Category]` | 1124 |

Then **View → Sync slicers** → tick all content pages for each slicer, so a filter follows you across pages.

## 2. Executive Overview

Background: `02_Power_BI/Assets/Backgrounds/01_Executive_Overview.png`

| Visual | Type | Fields | X | Y | W | H |
|---|---|---|---|---|---|---|
| Total Sales | Card | `[Total Sales]` · category label = "Total Sales" | 104 | 92 | 145 | 76 |
| Total Profit | Card | `[Total Profit]` · category label = "Total Profit" | 341 | 92 | 145 | 76 |
| Profit Margin | Card | `[Profit Margin %]` · category label = "Profit Margin" | 578 | 92 | 145 | 76 |
| Orders | Card | `[Orders]` · category label = "Orders" | 814 | 92 | 145 | 76 |
| Customers | Card | `[Customers]` · category label = "Customers" | 1051 | 92 | 145 | 76 |
| Sales & Profit by Month | Area chart | X: DimDate[YearMonth] · Y: [Total Sales], [Total Profit] | 100 | 196 | 744 | 236 |
| Sales by Segment | Donut chart | Legend: DimCustomer[Segment] · Values: [Total Sales] | 872 | 196 | 384 | 236 |
| Sales vs Profit by Category | Clustered column | X: DimProduct[Category] · Y: [Total Sales], [Total Profit] | 100 | 460 | 364 | 240 |
| Sales by Region | Clustered bar | Y: DimGeography[Region] · X: [Total Sales] · Tooltip: [Profit Margin %] | 492 | 460 | 364 | 240 |
| Sub-category Profitability | Table | DimProduct[SubCategory], [Total Sales], [Total Profit], [Profit Margin %] — sort by profit, conditional font color on profit | 884 | 460 | 372 | 240 |

## 3. Sales Trends

Background: `02_Power_BI/Assets/Backgrounds/02_Sales_Trends.png`

| Visual | Type | Fields | X | Y | W | H |
|---|---|---|---|---|---|---|
| Sales YoY % | Card | `[Sales YoY %]` · category label = "Sales YoY %" | 104 | 92 | 204 | 76 |
| Profit YoY % | Card | `[Profit YoY %]` · category label = "Profit YoY %" | 400 | 92 | 204 | 76 |
| Avg Order Value | Card | `[Avg Order Value]` · category label = "Avg Order Value" | 696 | 92 | 204 | 76 |
| Best Month | Card | `[Best Month]` · category label = "Best Month" | 992 | 92 | 204 | 76 |
| Sales by Year | Column chart | X: DimDate[Year] · Y: [Total Sales] · Data labels on | 100 | 196 | 424 | 236 |
| Cumulative Sales (YTD) by Year | Line chart | X: DimDate[MonthShort] · Y: [Sales YTD] · Legend: DimDate[Year] | 552 | 196 | 704 | 236 |
| Seasonality Heatmap | Matrix | Rows: DimDate[Year] · Columns: DimDate[MonthShort] · Values: [Total Sales] — background color scale | 100 | 460 | 744 | 240 |
| Orders by Weekday | Column chart | X: DimDate[Weekday] (sorted by WeekdayNo) · Y: [Orders] | 872 | 460 | 384 | 240 |

## 4. Products

Background: `02_Power_BI/Assets/Backgrounds/03_Products.png`

| Visual | Type | Fields | X | Y | W | H |
|---|---|---|---|---|---|---|
| Products Sold | Card | `[Products Sold]` · category label = "Products Sold" | 104 | 92 | 204 | 76 |
| Top Sub-category | Card | `[Top Sub-category]` · category label = "Top Sub-category" | 400 | 92 | 204 | 76 |
| Loss-Making Products | Card | `[Loss-Making Products]` · category label = "Loss-Making Products" | 696 | 92 | 204 | 76 |
| Avg Discount | Card | `[Avg Discount]` · category label = "Avg Discount" | 992 | 92 | 204 | 76 |
| Sales by Sub-category | Clustered bar | Y: DimProduct[SubCategory] · X: [Total Sales] · Legend: DimProduct[Category] | 100 | 196 | 364 | 504 |
| Profit by Sub-category | Clustered bar | Y: DimProduct[SubCategory] · X: [Total Profit] · fx color: [Profit Color] | 492 | 196 | 364 | 504 |
| Discount vs Margin | Scatter chart | Values: DimProduct[SubCategory] · X: [Avg Discount] · Y: [Profit Margin %] · Size: [Total Sales] · Legend: Category | 884 | 196 | 372 | 238 |
| Top 10 Products | Table | DimProduct[ProductName], [Total Sales], [Total Profit] — Top N filter = 10 by [Total Sales] | 884 | 462 | 372 | 238 |

## 5. Customers

Background: `02_Power_BI/Assets/Backgrounds/04_Customers.png`

| Visual | Type | Fields | X | Y | W | H |
|---|---|---|---|---|---|---|
| Customers | Card | `[Customers]` · category label = "Customers" | 104 | 92 | 204 | 76 |
| Sales per Customer | Card | `[Sales per Customer]` · category label = "Sales per Customer" | 400 | 92 | 204 | 76 |
| Orders per Customer | Card | `[Orders per Customer]` · category label = "Orders per Customer" | 696 | 92 | 204 | 76 |
| Repeat Rate | Card | `[Repeat Customer Rate %]` · category label = "Repeat Rate" | 992 | 92 | 204 | 76 |
| Sales by Segment | Clustered column | X: DimCustomer[Segment] · Y: [Total Sales], [Total Profit] | 100 | 196 | 364 | 236 |
| New vs Returning Customers | Stacked column | X: DimDate[Year] · Y: [New Customers], [Returning Customers] | 492 | 196 | 364 | 236 |
| Customer Concentration (Pareto) | Line chart | X: DimCustomer[Sales Rank] · Y: [Cumulative Sales %] | 884 | 196 | 372 | 236 |
| Top Customers | Table | DimCustomer[CustomerName], [Segment], [Orders], [Total Sales] (data bars), [Total Profit], [Profit Margin %] — Top N 10 | 100 | 460 | 1156 | 240 |

## 6. Geography

Background: `02_Power_BI/Assets/Backgrounds/05_Geography.png`

| Visual | Type | Fields | X | Y | W | H |
|---|---|---|---|---|---|---|
| States Served | Card | `[States Served]` · category label = "States Served" | 104 | 92 | 204 | 76 |
| Cities Served | Card | `[Cities Served]` · category label = "Cities Served" | 400 | 92 | 204 | 76 |
| Top State | Card | `[Top State]` · category label = "Top State" | 696 | 92 | 204 | 76 |
| Unprofitable States | Card | `[Unprofitable States]` · category label = "Unprofitable States" | 992 | 92 | 204 | 76 |
| Sales by State | Filled map (or Azure Map) | Location: DimGeography[State] · fx color: [Total Profit] diverging coral → slate → cyan · Tooltip: Sales, Margin | 100 | 196 | 684 | 314 |
| Margin: Region × Category | Matrix | Rows: Region · Columns: Category · Values: [Profit Margin %] — diverging background color | 100 | 538 | 684 | 162 |
| Top 10 States by Sales | Clustered bar | Y: DimGeography[State] · X: [Total Sales] · Top N 10 | 812 | 196 | 444 | 238 |
| States Losing the Most | Clustered bar | Y: DimGeography[State] · X: [Total Profit] · Bottom N 10 · color coral | 812 | 462 | 444 | 238 |

## 7. Discounts & Shipping

Background: `02_Power_BI/Assets/Backgrounds/06_Discounts_Shipping.png`

| Visual | Type | Fields | X | Y | W | H |
|---|---|---|---|---|---|---|
| Avg Discount | Card | `[Avg Discount]` · category label = "Avg Discount" | 104 | 92 | 204 | 76 |
| Sales at >20% Discount | Card | `[High Discount Sales (>20%)]` · category label = "Sales at >20% Discount" | 400 | 92 | 204 | 76 |
| Profit at >20% Discount | Card | `[High Discount Profit (>20%)]` · category label = "Profit at >20% Discount" | 696 | 92 | 204 | 76 |
| Avg Days to Ship | Card | `[Avg Ship Days]` · category label = "Avg Days to Ship" | 992 | 92 | 204 | 76 |
| Profit Margin by Discount Level | Column chart | X: FactSales[Discount] (as category) · Y: [Profit Margin %] · fx color: [Profit Color] | 100 | 196 | 744 | 236 |
| Sales by Discount Band | Donut chart | Legend: FactSales[Discount Band] · Values: [Total Sales] | 872 | 196 | 384 | 236 |
| Orders by Ship Mode | Clustered bar | Y: DimShipMode[ShipMode] (sorted by SortOrder) · X: [Orders] | 100 | 460 | 364 | 240 |
| Avg Days to Ship by Mode | Clustered bar | Y: DimShipMode[ShipMode] · X: [Avg Ship Days] | 492 | 460 | 364 | 240 |
| Ship Mode × Days | Matrix | Rows: ShipMode · Columns: FactSales[ShipDays] · Values: Count of RowID — color scale | 884 | 460 | 372 | 240 |

## Story to tell (add as a small text box or in the visual subtitles)

- **Overview:** $2.30M sales, $286K profit, 12.5% margin; Technology is the profit engine, West the best region.
- **Trends:** 2015 dipped, then +29.5% (2016) and +20.4% (2017); Q4 + September carry the year.
- **Products:** Tables, Bookcases and Supplies lose money — they carry the heaviest discounts.
- **Customers:** 98% of customers return; new-customer acquisition shrinks every year.
- **Geography:** California + New York ≈ 1/3 of sales; Texas, Ohio, Pennsylvania, Illinois lose the most.
- **Discounts:** every discount level above 20% is loss-making — the single biggest profit lever.

## Final polish checklist

- [ ] Format numbers: Sales/Profit → `$#,0.0K` style (Display units = Thousands, 1 decimal), margins → percentage 1 decimal.
- [ ] Turn on **Edit interactions** so donuts/bars cross-filter; set the rail buttons & slicers to *None*.
- [ ] Visual titles left-aligned, 12pt (theme does this).
- [ ] **File → Options → Report settings**: turn off "persistent filters" if you want a clean start each open.
- [ ] Hide all key columns and the `_Measures` placeholder column.
- [ ] Set Home as the first page and save as `Superstore_Dashboard.pbix`.
