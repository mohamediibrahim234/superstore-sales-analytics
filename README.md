# Superstore Sales Analytics

End-to-end analysis of the **Sample – Superstore** dataset (US retail, 2014–2017):
raw CSV → cleaned data → star-schema model → 7-page **Power BI** dashboard ("Superstore Midnight" design), plus a bonus web dashboard.

![Home page](04_Docs/Screenshots/00_Home.png)

## Open the dashboard

1. Double-click **`02_Power_BI/Superstore.pbip`** (Power BI Desktop).
2. If cards show no data, click **Home → Refresh** once.
3. Navigation buttons: **Ctrl + Click** in Desktop (plain click after publishing to the Power BI Service).

> The model reads its data from `E:\Superstore Sales Analytics\01_Data\Model\`.
> If you move this folder, update the path in **Transform data → Data source settings → Change Source** (or edit the 6 files in `02_Power_BI/Superstore.SemanticModel/definition/tables/`).

## Report pages

| # | Page | Story |
|---|---|---|
| 0 | Home | Landing page with headline KPIs and navigation tiles |
| 1 | Executive Overview | Sales, profit, margin, orders, YoY, category / region / segment split |
| 2 | Sales Trends | Monthly trend, YoY growth, seasonality, quarter view |
| 3 | Products | Category & sub-category profitability, top / loss-making products |
| 4 | Customers | Segments, repeat rate, new vs returning, top customers |
| 5 | Geography | Regions, states, cities, unprofitable states |
| 6 | Discounts & Shipping | Discount bands vs profit, ship modes and delivery days |

All pages share 4 synced slicers (Year, Region, Segment, Category). KPI cards never show *(Blank)*: they fall back to `0`, "No sales" or "No prior year".

## Screenshots

### Executive Overview
![Executive Overview](04_Docs/Screenshots/01_Executive_Overview.png)

### Sales Trends
![Sales Trends](04_Docs/Screenshots/02_Sales_Trends.png)

### Products
![Products](04_Docs/Screenshots/03_Products.png)

### Customers
![Customers](04_Docs/Screenshots/04_Customers.png)

### Geography
![Geography](04_Docs/Screenshots/05_Geography.png)

### Discounts & Shipping
![Discounts & Shipping](04_Docs/Screenshots/06_Discounts_Shipping.png)

## Folder map

```
Superstore Sales Analytics/
├── 01_Data/
│   ├── Raw/            Sample - Superstore.csv   (original, untouched)
│   ├── Clean/          Superstore_Clean.csv      (flat cleaned table)
│   └── Model/          FactSales + 5 Dim*.csv    (star schema used by Power BI)
├── 02_Power_BI/
│   ├── Superstore.pbip                 ← open this
│   ├── Superstore.Report/              report pages & visuals
│   ├── Superstore.SemanticModel/       tables, relationships, 57 DAX measures
│   └── Assets/  Theme/ (JSON themes)  Backgrounds/ (page backgrounds, PNG)
├── 03_Web_Dashboard/   index.html + data.js  (open in any browser, no install)
├── 04_Docs/            Data_Model.md · DAX_Measures.dax · Manual_Build_Guide.md · Screenshots/
├── 05_Scripts/         Node.js scripts that rebuild data & assets
└── _Archive/           earlier files kept locally (not in the repo)
```

## Data cleaning (summary)

- 9,994 raw rows → **9,993** clean line items (1 exact duplicate removed)
- 86 characters re-decoded from Windows-1252 (e.g. `™`, `”`, `–` in product names)
- 449 postal codes restored to 5 digits (lost leading zero)
- 32 Product IDs reused for two different products → surrogate `ProductKey`
- No missing values, no negative quantities, no ship-before-order dates

## Data model

Star schema: **FactSales** (9,993 rows) → `DimDate`, `DimCustomer`, `DimProduct`, `DimGeography`, `DimShipMode`.
All relationships are 1 → \*, single direction; `ShipDateKey → DimDate` is inactive (used via `USERELATIONSHIP`). `DimDate` is marked as the date table. Details: [04_Docs/Data_Model.md](04_Docs/Data_Model.md).

## Key insights

- **$2.30M** sales, **$286K** profit, **12.5%** margin; Technology is the profit engine, West the best region.
- 2015 dipped, then sales grew **+29.5%** (2016) and **+20.4%** (2017); Q4 and September carry the year.
- Tables, Bookcases and Supplies lose money and carry the heaviest discounts.
- 98% of customers come back, but new-customer acquisition shrinks every year.
- California + New York ≈ one third of sales; Texas, Ohio, Pennsylvania and Illinois lose the most.
- Every discount level above 20% is loss-making: discounting is the single biggest profit lever.

## Rebuild (optional, needs Node.js)

```
node 05_Scripts/clean_and_model.js         # raw CSV → 01_Data/Clean, 01_Data/Model, web dashboard data
node 05_Scripts/build_powerbi_assets.js    # theme, page backgrounds, manual build guide
```

`05_Scripts/build_pbip.js` generated the original Power BI project. It refuses to run over the saved report (pass `--force` only if you want to regenerate it from scratch and lose manual edits).
