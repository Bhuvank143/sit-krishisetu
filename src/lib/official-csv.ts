import {
  parseOfficialMarketExport,
  type NormalizedOfficialPrice,
} from "@/lib/krama-importer";
import { OFFICIAL_OGD_SOURCE_URL } from "@/lib/pricing";

/**
 * Parse a permitted official CSV download from data.gov.in or AGMARKNET
 * into normalized unit-aware historical records via the central official parser.
 */
export function parseOfficialAgmarknetCsv(csvText: string): {
  records: NormalizedOfficialPrice[];
  unmatchedMarkets: string[];
  latestArrivalDate: string | null;
} {
  const parsed = parseOfficialMarketExport(csvText, {
    sourceKind: "agmarknet_csv",
    datasetId: "agmarknet-permitted-csv",
    sourceName: "AGMARKNET · data.gov.in (Official CSV)",
    sourceUrl: OFFICIAL_OGD_SOURCE_URL,
  });
  return {
    records: parsed.validRecords,
    unmatchedMarkets: parsed.unmatchedMarkets,
    latestArrivalDate: parsed.latestReportingDate,
  };
}
