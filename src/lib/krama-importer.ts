/**
 * Official KRAMA / AGMARKNET Excel (.xls HTML-table / SpreadsheetML XML) & CSV Importer
 *
 * Designed strictly for Administrator-verified ingestion of permitted official exports
 * (e.g. `https://krama.karnataka.gov.in/reports/DateWiseReport` Export `.xls`
 * or `data.gov.in` official CSV downloads).
 * - Preserves original units & values alongside normalized ₹/kg or ₹/piece rates.
 * - Rejects unmatched markets, missing dates, zero/negative modal prices, and unsold lots.
 * - Labels imported files honestly as `official_export` (never `live`).
 */

import { canonicalDistrict, matchKarnatakaMarket } from "@/lib/karnataka-markets";
import {
  normalizeOfficialPriceByUnit,
  OFFICIAL_OGD_SOURCE_URL,
  parseAgmarknetDate,
} from "@/lib/pricing";

export const KRAMA_DATEWISE_SOURCE_URL = "https://krama.karnataka.gov.in/reports/DateWiseReport";
export const KRAMA_DATASET_ID = "krama-gok-datewise-export";
export const KRAMA_SOURCE_NAME = "KRAMA · Dept. of Agricultural Marketing, GoK";

export type NormalizedOfficialPrice = {
  marketSlug: string;
  marketName: string;
  state: string;
  district: string;
  cropName: string;
  commodity: string;
  variety: string;
  grade: string;
  minPricePerKg: number | null;
  maxPricePerKg: number | null;
  modalPricePerKg: number;
  unit: "INR/kg" | "INR/piece";
  originalUnit: string;
  originalMinPrice: number | null;
  originalMaxPrice: number | null;
  originalModalPrice: number;
  rawModalQuintal?: number | null;
  arrivalsQty?: number | null;
  arrivalsUnit?: string | null;
  reportingType: "official_api" | "official_export" | "authorized_feed";
  priceDate: string;
  datasetId: string;
  sourceUrl: string;
  source: string;
  fetchedAt?: string;
};

export type RejectedImportRow = {
  rowNumber: number;
  rawMarket: string;
  rawCommodity: string;
  rawDate: string;
  rawModal: string;
  rawUnit: string;
  reason: string;
};

export type OfficialImportParseResult = {
  format: "krama_html_xls" | "spreadsheetml_xls" | "csv_tsv";
  totalRows: number;
  validRecords: NormalizedOfficialPrice[];
  rejectedRows: RejectedImportRow[];
  unmatchedMarkets: string[];
  distinctDates: string[];
  latestReportingDate: string | null;
};

const COMMODITY_CANONICAL_MAP: Array<[RegExp, string]> = [
  [/\b(banana|yelakki|nendran|cavendish)\b/i, "Banana"],
  [/\btomato\b/i, "Tomato"],
  [/\b(tender coconut|coconut)\b/i, "Coconut"],
  [/\bcopra\b/i, "Copra"],
  [/\bonion\b/i, "Onion"],
  [/\bpotato\b/i, "Potato"],
  [/\b(ragi|finger millet)\b/i, "Ragi"],
  [/\b(paddy|rice)\b/i, "Paddy"],
  [/\bmaize\b/i, "Maize"],
  [/\bsugarcane\b/i, "Sugarcane"],
  [/\b(arecanut|betelnut)\b/i, "Arecanut"],
  [/\bgroundnut\b/i, "Groundnut"],
  [/\bcotton\b/i, "Cotton"],
  [/\b(tur|arhar|red gram)\b/i, "Tur Dal"],
  [/\b(chilli|chillies)\b/i, "Chilli"],
  [/\bjowar\b/i, "Jowar"],
  [/\bmango\b/i, "Mango"],
  [/\bgrapes\b/i, "Grapes"],
  [/\bpomegranate\b/i, "Pomegranate"],
  [/\bginger\b/i, "Ginger"],
];

export function canonicalCommodityName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  for (const [pattern, label] of COMMODITY_CANONICAL_MAP) {
    if (pattern.test(trimmed)) return label;
  }
  return trimmed.replace(/\s*\([^)]*\)\s*/g, " ").trim() || trimmed;
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "));
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/_x0020_/g, " ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function extractHtmlTableRows(html: string): { rows: string[][]; bannerText: string } {
  const rows: string[][] = [];
  const trMatches = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  for (const tr of trMatches) {
    const cellMatches = tr.match(/<t[hd]\b[^>]*>[\s\S]*?<\/t[hd]>/gi) ?? [];
    const cells = cellMatches.map(stripTags);
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  }
  const firstTableIdx = html.search(/<table\b/i);
  const bannerRaw = firstTableIdx > 0 ? html.slice(0, firstTableIdx) : "";
  return { rows, bannerText: stripTags(bannerRaw) };
}

function extractSpreadsheetMlRows(xml: string): { rows: string[][]; bannerText: string } {
  const rows: string[][] = [];
  const rowMatches = xml.match(/<Row\b[^>]*>[\s\S]*?<\/Row>/gi) ?? [];
  for (const r of rowMatches) {
    const cellMatches = r.match(/<Cell\b[^>]*>[\s\S]*?<\/Cell>/gi) ?? [];
    const cells = cellMatches.map((c) => {
      const dataMatch = /<Data\b[^>]*>([\s\S]*?)<\/Data>/i.exec(c);
      return decodeHtmlEntities(dataMatch ? dataMatch[1]! : c.replace(/<[^>]+>/g, " "));
    });
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  }
  return { rows, bannerText: "" };
}

function extractDelimitedRows(text: string): { rows: string[][]; bannerText: string } {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { rows: [], bannerText: "" };
  const tabCount = (lines[0]!.match(/\t/g) ?? []).length;
  const commaCount = (lines[0]!.match(/,/g) ?? []).length;
  const delimiter = tabCount > commaCount ? "\t" : ",";
  return {
    rows: lines.map((l) => splitDelimitedLine(l, delimiter)),
    bannerText: "",
  };
}

function findHeaderRowIndex(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const norm = rows[i]!.map(normalizeHeader);
    const hasModal = norm.some((c) => c === "modal" || c.startsWith("modal_price") || c === "model_price");
    const hasDate = norm.some((c) =>
      ["date", "arrival_date", "price_date", "reported_date", "reporting_date"].includes(c),
    );
    const hasMktOrComm = norm.some((c) => ["market", "market_name", "commodity"].includes(c));
    if (hasModal && (hasDate || hasMktOrComm)) {
      return i;
    }
  }
  return -1;
}

function extractBannerHint(bannerLines: string[], label: RegExp): string {
  for (const line of bannerLines) {
    const m = label.exec(line);
    if (m && m[1]?.trim()) return m[1].trim();
  }
  return "";
}

export type OfficialImportOptions = {
  sourceKind?: "krama_export" | "agmarknet_csv";
  commodityHint?: string;
  marketHint?: string;
  districtHint?: string;
  sourceName?: string;
  sourceUrl?: string;
  datasetId?: string;
  fetchedAt?: string;
  now?: Date;
};

/**
 * Parse and strictly validate an official KRAMA `.xls` (HTML table / SpreadsheetML)
 * or official `data.gov.in` / AGMARKNET CSV export.
 * Rejects invalid, unmatched, future-dated, negative, or zero-modal records explicitly.
 */
export function parseOfficialMarketExport(
  content: string,
  options: OfficialImportOptions = {},
): OfficialImportParseResult {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new Error("Uploaded file is empty.");
  }
  if (trimmed.startsWith("\uFFFD") || trimmed.slice(0, 4) === "\xD0\xCF\x11\xE0") {
    throw new Error(
      "Binary legacy BIFF8 .xls detected. Export HTML/SpreadsheetML .xls from KRAMA DateWiseReport or save as UTF-8 CSV.",
    );
  }
  if (trimmed.slice(0, 2) === "PK") {
    throw new Error("Compressed .xlsx binary detected. Please save the sheet as UTF-8 CSV or SpreadsheetML XML (.xls/.xml).");
  }

  let format: OfficialImportParseResult["format"] = "csv_tsv";
  let extracted: { rows: string[][]; bannerText: string };
  if (/<Workbook\b/i.test(trimmed) && /<Row\b/i.test(trimmed)) {
    format = "spreadsheetml_xls";
    extracted = extractSpreadsheetMlRows(trimmed);
  } else if (/<table\b/i.test(trimmed) || /<tr\b/i.test(trimmed)) {
    format = "krama_html_xls";
    extracted = extractHtmlTableRows(trimmed);
  } else {
    format = "csv_tsv";
    extracted = extractDelimitedRows(trimmed);
  }

  const headerIdx = findHeaderRowIndex(extracted.rows);
  if (headerIdx < 0) {
    throw new Error(
      "Could not detect official market price columns (expected Market/Date/Modal columns from KRAMA DateWiseReport or data.gov.in CSV).",
    );
  }

  const preHeaderLines = [
    extracted.bannerText,
    ...extracted.rows.slice(0, headerIdx).map((r) => r.join(" ")),
  ].filter(Boolean);

  const inferredCommodity =
    options.commodityHint?.trim() ||
    extractBannerHint(preHeaderLines, /commodity\s*[:-]\s*([A-Za-z0-9\s()/-]+?)(?:\s{2,}|$|Market|District|Date)/i);
  const inferredMarket =
    options.marketHint?.trim() ||
    extractBannerHint(preHeaderLines, /market\s*[:-]\s*([A-Za-z0-9\s().,/-]+?)(?:\s{2,}|$|Commodity|District|Date)/i);
  const inferredDistrict =
    options.districtHint?.trim() ||
    extractBannerHint(preHeaderLines, /district\s*[:-]\s*([A-Za-z\s]+?)(?:\s{2,}|$|Market|Commodity|Date)/i);

  const headers = extracted.rows[headerIdx]!.map(normalizeHeader);
  const col = (...candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headers.indexOf(c);
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const iState = col("state", "state_name");
  const iDist = col("district", "district_name");
  const iMkt = col("market", "market_name", "apmc", "market_yard");
  const iComm = col("commodity", "crop", "crop_name");
  const iVar = col("variety", "varity");
  const iGrade = col("grade");
  const iDate = col("arrival_date", "price_date", "date", "reported_date", "reporting_date");
  const iArr = col("arrivals", "arrival", "arrivals_qty", "total_arrival");
  const iUnit = col("unit", "uom", "arrivals_unit");
  const iSold = col("sold", "sold_qty");
  const iMin = col("min", "min_price", "min_price_rs_quintal");
  const iMax = col("max", "max_price", "max_price_rs_quintal");
  const iModal = col("modal", "modal_price", "model_price", "modal_price_rs_quintal");

  if (iDate < 0 || iModal < 0 || (iMkt < 0 && !inferredMarket) || (iComm < 0 && !inferredCommodity)) {
    throw new Error(
      "Import requires Market (column or hint), Commodity (column or hint), Date/Arrival_Date, and Modal price.",
    );
  }

  const isKrama =
    options.sourceKind === "krama_export" ||
    format === "krama_html_xls" ||
    format === "spreadsheetml_xls" ||
    headers.includes("arrivals") ||
    headers.includes("modal");

  const datasetId =
    options.datasetId ?? (isKrama ? KRAMA_DATASET_ID : "agmarknet-permitted-csv");
  const source =
    options.sourceName ??
    (isKrama ? KRAMA_SOURCE_NAME : "AGMARKNET · data.gov.in (Official CSV)");
  const sourceUrl =
    options.sourceUrl ?? (isKrama ? KRAMA_DATEWISE_SOURCE_URL : OFFICIAL_OGD_SOURCE_URL);
  const fetchedAt = options.fetchedAt ?? new Date().toISOString();
  const maxAllowedDate = new Date((options.now ?? new Date()).getTime() + 86_400_000)
    .toISOString()
    .slice(0, 10);

  const dedup = new Map<string, NormalizedOfficialPrice>();
  const rejectedRows: RejectedImportRow[] = [];
  const unmatched = new Set<string>();
  const dateSet = new Set<string>();
  let totalRows = 0;

  for (let r = headerIdx + 1; r < extracted.rows.length; r++) {
    const cells = extracted.rows[r]!;
    if (cells.every((c) => !c)) continue;
    const joined = cells.join(" ").toLowerCase();
    if (joined.includes("no records found") || joined.startsWith("total")) continue;

    totalRows++;
    const stateRaw = iState >= 0 ? (cells[iState] ?? "").trim() : "Karnataka";
    const marketRaw = (iMkt >= 0 ? (cells[iMkt] ?? "") : inferredMarket).trim();
    const districtRaw = (iDist >= 0 ? (cells[iDist] ?? "") : inferredDistrict).trim();
    const commodityRaw = (iComm >= 0 ? (cells[iComm] ?? "") : inferredCommodity).trim();
    const varietyRaw = iVar >= 0 ? (cells[iVar] ?? "").trim() : "";
    const gradeRaw = iGrade >= 0 ? (cells[iGrade] ?? "").trim() : "";
    const dateRaw = iDate >= 0 ? (cells[iDate] ?? "").trim() : "";
    const unitRaw = iUnit >= 0 ? (cells[iUnit] ?? "").trim() : "";
    const arrivalsRaw = iArr >= 0 ? (cells[iArr] ?? "").trim() : "";
    const soldRaw = iSold >= 0 ? (cells[iSold] ?? "").trim() : "";
    const minRaw = iMin >= 0 ? (cells[iMin] ?? "").trim() : "";
    const maxRaw = iMax >= 0 ? (cells[iMax] ?? "").trim() : "";
    const modalRaw = iModal >= 0 ? (cells[iModal] ?? "").trim() : "";

    const reject = (reason: string) => {
      rejectedRows.push({
        rowNumber: r + 1,
        rawMarket: marketRaw,
        rawCommodity: commodityRaw,
        rawDate: dateRaw,
        rawModal: modalRaw,
        rawUnit: unitRaw,
        reason,
      });
    };

    if (stateRaw && stateRaw.toLowerCase() !== "karnataka") {
      reject(`Non-Karnataka state "${stateRaw}" skipped`);
      continue;
    }

    if (!marketRaw || !commodityRaw) {
      reject("Missing market or commodity name");
      continue;
    }

    const priceDate = parseAgmarknetDate(dateRaw);
    if (!priceDate) {
      reject(`Invalid or unparseable reporting date "${dateRaw}"`);
      continue;
    }
    if (priceDate > maxAllowedDate) {
      reject(`Future reporting date "${priceDate}" rejected`);
      continue;
    }

    let arrivalsQty: number | null = null;
    if (arrivalsRaw) {
      const parsedArr = Number(arrivalsRaw.replace(/,/g, ""));
      if (!Number.isFinite(parsedArr) || parsedArr < 0) {
        reject(`Invalid arrivals quantity "${arrivalsRaw}"`);
        continue;
      }
      arrivalsQty = parsedArr;
    }

    const matched = matchKarnatakaMarket(marketRaw, districtRaw);
    if (!matched) {
      unmatched.add(`${marketRaw} (${districtRaw || "Karnataka"})`);
      reject(`Market "${marketRaw}" not matched in verified Karnataka catalogue`);
      continue;
    }

    const unitNorm = normalizeOfficialPriceByUnit({
      commodity: commodityRaw,
      unit: unitRaw,
      minPrice: minRaw || null,
      maxPrice: maxRaw || null,
      modalPrice: modalRaw,
      soldQty: soldRaw || null,
    });
    if (!unitNorm.valid) {
      reject(unitNorm.reason);
      continue;
    }

    const cropName = canonicalCommodityName(commodityRaw);
    const key = `${matched.slug}|${cropName.toLowerCase()}|${varietyRaw.toLowerCase()}|${gradeRaw.toLowerCase()}|${priceDate}|${datasetId}`;

    dedup.set(key, {
      marketSlug: matched.slug,
      marketName: matched.name,
      state: "Karnataka",
      district: matched.district || canonicalDistrict(districtRaw),
      cropName,
      commodity: commodityRaw,
      variety: varietyRaw,
      grade: gradeRaw,
      minPricePerKg: unitNorm.minNormalized,
      maxPricePerKg: unitNorm.maxNormalized,
      modalPricePerKg: unitNorm.modalNormalized,
      unit: unitNorm.normalizedUnit,
      originalUnit: unitNorm.originalUnit,
      originalMinPrice: unitNorm.originalMin,
      originalMaxPrice: unitNorm.originalMax,
      originalModalPrice: unitNorm.originalModal,
      rawModalQuintal: unitNorm.divisor === 100 ? unitNorm.originalModal : null,
      arrivalsQty,
      arrivalsUnit: unitRaw || (unitNorm.divisor === 100 ? "Quintal" : null),
      reportingType: "official_export",
      priceDate,
      datasetId,
      sourceUrl,
      source,
      fetchedAt,
    });

    dateSet.add(priceDate);
  }

  const distinctDates = Array.from(dateSet).sort((a, b) => b.localeCompare(a));
  return {
    format,
    totalRows,
    validRecords: Array.from(dedup.values()),
    rejectedRows,
    unmatchedMarkets: Array.from(unmatched).sort(),
    distinctDates,
    latestReportingDate: distinctDates[0] ?? null,
  };
}
