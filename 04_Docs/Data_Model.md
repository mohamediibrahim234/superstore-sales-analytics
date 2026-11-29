# Superstore — Star Schema for Power BI

Built by `05_Scripts/clean_and_model.js` from `01_Data/Raw/Sample - Superstore.csv`.
Re-run anytime: `node 05_Scripts/clean_and_model.js`

## Tables

| Table | Rows | Key | Notes |
|---|---|---|---|
| FactSales | 9,993 | — | One row per order line. Sales, Quantity, Discount, Profit, ShipDays |
| DimDate | 1,461 | DateKey (yyyymmdd) | Every day 2014-01-01 → 2017-12-31 |
| DimCustomer | 793 | CustomerKey | CustomerID, Name, Segment |
| DimProduct | 1,894 | ProductKey | Surrogate key — 32 Product IDs were reused for two different names |
| DimGeography | 632 | GeoKey | PostalCode (5-digit text), City, State, Region, Country |
| DimShipMode | 4 | ShipModeKey | ShipMode + SortOrder (Same Day → Standard) |

## Relationships (all 1 → *, single direction)

| From | To | Active |
|---|---|---|
| DimDate[DateKey] | FactSales[OrderDateKey] | ✅ |
| DimDate[DateKey] | FactSales[ShipDateKey] | ❌ inactive — use `USERELATIONSHIP` |
| DimCustomer[CustomerKey] | FactSales[CustomerKey] | ✅ |
| DimProduct[ProductKey] | FactSales[ProductKey] | ✅ |
| DimGeography[GeoKey] | FactSales[GeoKey] | ✅ |
| DimShipMode[ShipModeKey] | FactSales[ShipModeKey] | ✅ |

## Load into Power BI

1. **Get Data → Text/CSV** → load the 6 CSVs in this folder.
2. In Power Query set types: `DimGeography[PostalCode]` = **Text** (keeps leading zeros), `DimDate[Date]` = Date, keys = Whole Number, Sales/Profit = Fixed Decimal, Discount = Percentage.
3. **Model view** → delete any auto-detected relationships, create the six above. Make the ShipDateKey one inactive.
4. Select DimDate → **Mark as date table** (column `Date`).
5. Sort `MonthName` by `MonthNo`, `Weekday` by `WeekdayNo`, `ShipMode` by `SortOrder`.
6. Hide all key columns in Report view; set `DimGeography[State]` data category = State/Province, `City` = City, `PostalCode` = Postal Code.
7. Create a blank table `_Measures` and paste the measures from `DAX_Measures.dax`.

## Suggested report pages (mirrors `dashboard/index.html`)

1. Executive Overview · 2. Sales Trends · 3. Products · 4. Customers · 5. Geography · 6. Shipping & Discounts · 7. Data Model & Quality
