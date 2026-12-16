# Thirnax — Sales & Revenue Analysis Dashboard

An interactive Sales & Revenue Analysis Dashboard built with **React**, **Vite**, **Tailwind CSS**, **Recharts**, **SheetJS (`xlsx`)**, **PapaParse**, and a **Node.js + Express + built-in SQLite (`node:sqlite`)** backend.

## Features

- **Multi-Source Data Import (`Import Data`)**:
  - **Excel (`.xlsx` / `.xls`)**: Supports multi-sheet workbooks with sheet selection and automatic column detection.
  - **CSV & JSON (`.csv` / `.tsv` / `.json`)**: Fast client-side parsing with automatic header mapping.
  - **SQLite Database (`.db` / `.sqlite`) & Custom SQL**: Upload your own SQLite database or connect to the built-in `sales_warehouse.db`, inspect tables/columns, and run read-only `SELECT` / `WITH` SQL queries.
  - **Smart Column Mapper**: Automatically maps custom column names (e.g. `Billing_Date`, `MRR_Total`, `Plan_Name`) to canonical sales fields, with manual override and 3-row live preview.
- **Executive KPIs & Sparklines**:
  - Total Revenue, Total Sales / Orders, Average Order Value (AOV), and Gross Profit & Margin % with period-over-period comparison deltas and inline sparklines.
- **Interactive Charts & Cross-Filtering**:
  - **Revenue & Sales Trends**: Area/Line/Bar combo chart with Daily (`D`), Weekly (`W`), Monthly (`M`), and Quarterly (`Q`) granularity and metric toggles.
  - **Top-Performing Products**: Horizontal bar chart sorted by Revenue, Profit, or Units Sold; click any bar to cross-filter the entire dashboard.
  - **Category & Region Breakdowns**: Interactive Donut chart and Regional/Channel breakdown charts with click-to-slice filtering.
- **Filters, Slicers & Export**:
  - Date range picker with quick presets (`30D`, `90D`, `YTD`, `All`), multi-select slicers (`Category`, `Region`, `Channel`, `Segment`), search filter, sortable/paginated Transaction Explorer, and `.csv` / `.xlsx` export.
- **Automated Business Insights**:
  - Dynamically generates quantitative takeaways (Pareto product concentration, revenue trajectory & peak detection, profitability vs. volume category mix, and channel/regional balance).

## Quick Start

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3001` in your browser. For hot-reloading frontend development alongside the API server:

```bash
# Terminal 1 (API server on :3001)
npm run server

# Terminal 2 (Vite dev server on :5173)
npm run dev
```

