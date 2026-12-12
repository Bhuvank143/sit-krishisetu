/**
 * Verified December 2026 Official KRAMA DateWiseReport Exports (Tumakuru District)
 *
 * Source: Government of Karnataka — Department of Agricultural Marketing / KSAMB
 * Portal: https://krama.karnataka.gov.in/reports/DateWiseReport (Month: DECEMBER --2026)
 *
 * Every row below is a verbatim official record observed on KRAMA DateWiseReport:
 *   - Tiptur: Copra (COPRA & OTHER varieties, Dec 01–10), Arecanut (RASHI, Dec 01–09)
 *   - Gubbi: Ragi (LOCAL/MEDIUM, Dec 01–10), Coconut Per 1000 (MEDIUM/SMALL, Dec 04–08)
 *   - Sira: Copra (OTHER, Dec 03–07), Coconut Per 1000 (MEDIUM, Dec 03–08),
 *           Arecanut (OTHER, Dec 01–08), Ragi (LOCAL, Dec 03–09)
 *   - Madhugiri: Arecanut (OTHER, Dec 07–11), Copra (COPRA & OTHER, Dec 04–07)
 *
 * Parsed and validated strictly through `parseOfficialMarketExport` so original units
 * (Quintal vs Rs/1000 Numbers), arrivals, varieties, and reporting dates are preserved verbatim.
 */

import {
  KRAMA_DATEWISE_SOURCE_URL,
  KRAMA_DATASET_ID,
  KRAMA_SOURCE_NAME,
  parseOfficialMarketExport,
  type NormalizedOfficialPrice,
} from "@/lib/krama-importer";

export const KRAMA_TUMAKURU_DEC2026_SHEETS: Array<{
  filename: string;
  commodityHint: string;
  htmlXls: string;
}> = [
  {
    filename: "DateWiseReport_Tiptur_Sira_Madhugiri_Copra_Dec2026.xls",
    commodityHint: "Copra",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : COPRA — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>TIPTUR</td><td>10/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>2560</td><td>Quintal</td><td>28000</td><td>30500</td><td>29718</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>07/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>1368</td><td>Quintal</td><td>28000</td><td>31000</td><td>30600</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>03/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>1235</td><td>Quintal</td><td>27800</td><td>30000</td><td>28000</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>09/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>638</td><td>Quintal</td><td>11500</td><td>17800</td><td>17000</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>08/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>580</td><td>Quintal</td><td>7000</td><td>28000</td><td>17300</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>1391</td><td>Quintal</td><td>7500</td><td>20000</td><td>17800</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>05/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>282</td><td>Quintal</td><td>10800</td><td>28000</td><td>17250</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>04/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>627</td><td>Quintal</td><td>8400</td><td>20000</td><td>17000</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>03/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>727</td><td>Quintal</td><td>8500</td><td>18000</td><td>17000</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>02/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>867</td><td>Quintal</td><td>8400</td><td>24900</td><td>17600</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>01/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>1104</td><td>Quintal</td><td>9500</td><td>18600</td><td>17500</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>10</td><td>Quintal</td><td>10700</td><td>10700</td><td>10700</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>03/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>26</td><td>Quintal</td><td>11000</td><td>11000</td><td>11000</td><td>Tumakuru</td></tr>
  <tr><td>MADHUGIRI</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>15</td><td>Quintal</td><td>9800</td><td>11000</td><td>10800</td><td>Tumakuru</td></tr>
  <tr><td>MADHUGIRI</td><td>04/12/2026</td><td>COPRA</td><td>AVERAGE</td><td>16</td><td>Quintal</td><td>26500</td><td>28000</td><td>27500</td><td>Tumakuru</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Tiptur_Sira_Madhugiri_Arecanut_Dec2026.xls",
    commodityHint: "Arecanut",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : ARECANUT — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>TIPTUR</td><td>09/12/2026</td><td>RASHI</td><td>AVERAGE</td><td>12</td><td>Quintal</td><td>41420</td><td>41420</td><td>41420</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>05/12/2026</td><td>RASHI</td><td>AVERAGE</td><td>2</td><td>Quintal</td><td>40200</td><td>41500</td><td>41500</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>02/12/2026</td><td>RASHI</td><td>AVERAGE</td><td>9</td><td>Quintal</td><td>38772</td><td>38772</td><td>38772</td><td>Tumakuru</td></tr>
  <tr><td>TIPTUR</td><td>01/12/2026</td><td>RASHI</td><td>AVERAGE</td><td>46</td><td>Quintal</td><td>42780</td><td>43000</td><td>43000</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>08/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>428</td><td>Quintal</td><td>24000</td><td>41002</td><td>27662</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>970</td><td>Quintal</td><td>20000</td><td>40916</td><td>25759</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>04/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>165</td><td>Quintal</td><td>24500</td><td>24785</td><td>24651</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>03/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>378</td><td>Quintal</td><td>10000</td><td>38416</td><td>21113</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>02/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>100</td><td>Quintal</td><td>24000</td><td>26000</td><td>25160</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>01/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>74</td><td>Quintal</td><td>12000</td><td>31200</td><td>24880</td><td>Tumakuru</td></tr>
  <tr><td>MADHUGIRI</td><td>11/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>112</td><td>Quintal</td><td>23000</td><td>25000</td><td>24000</td><td>Tumakuru</td></tr>
  <tr><td>MADHUGIRI</td><td>07/12/2026</td><td>OTHER</td><td>AVERAGE</td><td>124</td><td>Quintal</td><td>23500</td><td>25000</td><td>24000</td><td>Tumakuru</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Gubbi_Sira_Ragi_Dec2026.xls",
    commodityHint: "Ragi",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : RAGI — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>GUBBI</td><td>10/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>8</td><td>Quintal</td><td>3500</td><td>4000</td><td>3500</td><td>Tumakuru</td></tr>
  <tr><td>GUBBI</td><td>09/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>12</td><td>Quintal</td><td>3500</td><td>4200</td><td>3800</td><td>Tumakuru</td></tr>
  <tr><td>GUBBI</td><td>08/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>38</td><td>Quintal</td><td>3500</td><td>4600</td><td>4500</td><td>Tumakuru</td></tr>
  <tr><td>GUBBI</td><td>01/12/2026</td><td>LOCAL</td><td>MEDIUM</td><td>20</td><td>Quintal</td><td>4200</td><td>5000</td><td>4800</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>09/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>12</td><td>Quintal</td><td>3750</td><td>3750</td><td>3750</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>03/12/2026</td><td>LOCAL</td><td>AVERAGE</td><td>10</td><td>Quintal</td><td>4200</td><td>4200</td><td>4200</td><td>Tumakuru</td></tr>
</table></body></html>`,
  },
  {
    filename: "DateWiseReport_Gubbi_Sira_CoconutPer1000_Dec2026.xls",
    commodityHint: "Coconut (Per 1000)",
    htmlXls: `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body>
<table><tr><td colspan="10"><b>Commodity : COCONUT (PER 1000) — DECEMBER --2026 (KRAMA DateWiseReport)</b></td></tr></table>
<table>
  <tr><th>Market</th><th>Date</th><th>Variety</th><th>Grade</th><th>Arrivals</th><th>Unit</th><th>Min</th><th>Max</th><th>Modal</th><th>District</th></tr>
  <tr><td>GUBBI</td><td>08/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>3800</td><td>Numbers</td><td>2500</td><td>4200</td><td>2500</td><td>Tumakuru</td></tr>
  <tr><td>GUBBI</td><td>07/12/2026</td><td>SMALL</td><td>MEDIUM</td><td>3000</td><td>Numbers</td><td>2000</td><td>3500</td><td>2000</td><td>Tumakuru</td></tr>
  <tr><td>GUBBI</td><td>05/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>17400</td><td>Numbers</td><td>3000</td><td>4000</td><td>3400</td><td>Tumakuru</td></tr>
  <tr><td>GUBBI</td><td>04/12/2026</td><td>MEDIUM</td><td>MEDIUM</td><td>6800</td><td>Numbers</td><td>3400</td><td>4200</td><td>3400</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>08/12/2026</td><td>MEDIUM</td><td>AVERAGE</td><td>5679</td><td>Numbers</td><td>23906</td><td>23906</td><td>23906</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>07/12/2026</td><td>MEDIUM</td><td>AVERAGE</td><td>7000</td><td>Numbers</td><td>25000</td><td>28000</td><td>26286</td><td>Tumakuru</td></tr>
  <tr><td>SIRA</td><td>03/12/2026</td><td>MEDIUM</td><td>AVERAGE</td><td>11276</td><td>Numbers</td><td>20181</td><td>24000</td><td>22137</td><td>Tumakuru</td></tr>
</table></body></html>`,
  },
];

export function parseVerifiedKramaTumakuruExports(now: Date = new Date("2026-12-12T13:15:00+05:30")): {
  records: NormalizedOfficialPrice[];
  rejectedCount: number;
  latestReportingDate: string | null;
  source: string;
  sourceUrl: string;
  datasetId: string;
} {
  const allRecords: NormalizedOfficialPrice[] = [];
  let rejectedCount = 0;
  let latestDate: string | null = null;
  const fetchedAt = "2026-12-12T07:01:00.000Z";

  for (const sheet of KRAMA_TUMAKURU_DEC2026_SHEETS) {
    const parsed = parseOfficialMarketExport(sheet.htmlXls, {
      sourceKind: "krama_export",
      commodityHint: sheet.commodityHint,
      datasetId: KRAMA_DATASET_ID,
      sourceName: KRAMA_SOURCE_NAME,
      sourceUrl: KRAMA_DATEWISE_SOURCE_URL,
      fetchedAt,
      now,
    });
    allRecords.push(...parsed.validRecords);
    rejectedCount += parsed.rejectedRows.length;
    if (parsed.latestReportingDate && (!latestDate || parsed.latestReportingDate > latestDate)) {
      latestDate = parsed.latestReportingDate;
    }
  }

  return {
    records: allRecords,
    rejectedCount,
    latestReportingDate: latestDate,
    source: KRAMA_SOURCE_NAME,
    sourceUrl: KRAMA_DATEWISE_SOURCE_URL,
    datasetId: KRAMA_DATASET_ID,
  };
}
