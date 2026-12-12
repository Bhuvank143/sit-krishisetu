import type { RankedMarketRecommendation } from "@/lib/recommend";

export type VoiceLangMode = "mixed" | "kn" | "en";

export type PublishedCropSummary = {
  id: string;
  name: string;
  quantity_kg: number;
  price_per_kg: number;
  district: string;
  location: string;
  lat: number | null;
  lng: number | null;
  unit?: string | undefined;
  publishNonce: number;
};

export type AnnouncementInput = {
  cropName: string;
  quantityKg: number;
  listedPricePerKg?: number | undefined;
  unit?: string | undefined;
  district?: string | undefined;
  location?: string | undefined;
  recommendations: RankedMarketRecommendation[];
  todayIso?: string | undefined;
};

export type GeneratedAnnouncement = {
  lang: VoiceLangMode;
  transcript: string;
  /** Sentence-by-sentence chunks matching the selected display script. */
  speechChunks: string[];
  /** Natural English spoken fallback when the device lacks a `kn-IN` speech synthesis voice. */
  fallbackEnglishChunks: string[];
  /** Recommendation index (0..2) corresponding to each chunk, or null for intro/outro. */
  chunkMarketIndices: (number | null)[];
  hasVerifiedPrices: boolean;
  verifiedCount: number;
  indicativeCount: number;
};

export type VoicePickResult = {
  voice: SpeechSynthesisVoice | null;
  langTag: string;
  isKannadaVoice: boolean;
};

const KANNADA_CROP_NAMES: Record<string, string> = {
  tomato: "ಟೊಮೇಟೊ",
  banana: "ಬಾಳೆಹಣ್ಣು",
  "yelakki banana": "ಯಲಕ್ಕಿ ಬಾಳೆಹಣ್ಣು",
  potato: "ಆಲೂಗಡ್ಡೆ",
  onion: "ಈರುಳ್ಳಿ",
  coconut: "ತೆಂಗಿನಕಾಯಿ",
  copra: "ಕೊಬ್ಬರಿ",
  arecanut: "ಅಡಿಕೆ",
  ragi: "ರಾಗಿ",
  maize: "ಮೆಕ್ಕೆಜೋಳ",
  paddy: "ಭತ್ತ",
  rice: "ಅಕ್ಕಿ",
  groundnut: "ಶೇಂಗಾ",
  sugarcane: "ಕಬ್ಬು",
  chilli: "ಮೆಣಸಿನಕಾಯಿ",
  ginger: "ಶುಂಠಿ",
  turmeric: "ಅರಿಶಿನ",
};

const ORDINAL_KN = ["ಮೊದಲನೆಯದು", "ಎರಡನೆಯದು", "ಮೂರನೆಯದು"] as const;
const ORDINAL_EN = ["First", "Second", "Third"] as const;

export function cropNameInKannada(cropName: string): string {
  const key = cropName.trim().toLowerCase();
  if (KANNADA_CROP_NAMES[key]) return KANNADA_CROP_NAMES[key];
  for (const [k, v] of Object.entries(KANNADA_CROP_NAMES)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  return cropName.trim();
}

export function formatRupeeNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded)
    ? rounded.toLocaleString("en-IN")
    : rounded.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPriceForDisplay(value: number): string {
  return `₹${formatRupeeNumber(value)}`;
}

export function formatQtyAndUnit(qty: number, unit: string | undefined, mode: VoiceLangMode): string {
  const formattedQty = Math.round(qty).toLocaleString("en-IN");
  if (unit === "INR/piece") {
    return mode === "en" ? `${formattedQty} pieces` : `${formattedQty} ಕಾಯಿಗಳು`;
  }
  if (unit === "INR/quintal") {
    return mode === "en" ? `${formattedQty} quintals` : `${formattedQty} ಕ್ವಿಂಟಲ್`;
  }
  return mode === "en" ? `${formattedQty} kg` : `${formattedQty} ಕೆ.ಜಿ.`;
}

export function formatPerUnitLabel(unit: string | undefined, mode: VoiceLangMode): string {
  if (unit === "INR/piece") {
    if (mode === "kn") return "ಪ್ರತಿ ಕಾಯಿಗೆ";
    if (mode === "mixed") return "ಪ್ರತಿ ಕಾಯಿಗೆ";
    return "per piece";
  }
  if (unit === "INR/quintal") {
    if (mode === "kn" || mode === "mixed") return "ಪ್ರತಿ ಕ್ವಿಂಟಲ್‌ಗೆ";
    return "per quintal";
  }
  if (mode === "kn" || mode === "mixed") return "ಪ್ರತಿ ಕೆ.ಜಿ.ಗೆ";
  return "per kg";
}

export function formatAnnouncementDate(
  isoDate: string | undefined | null,
  mode: VoiceLangMode,
  todayIso = new Date().toISOString().slice(0, 10),
): { label: string; isToday: boolean } {
  if (!isoDate) {
    return {
      label: mode === "en" ? "no official reporting date" : "ಅಧಿಕೃತ ವರದಿ ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ",
      isToday: false,
    };
  }
  const dt = new Date(`${isoDate}T00:00:00`);
  const formatted = Number.isNaN(dt.getTime())
    ? isoDate
    : dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const isToday = isoDate === todayIso;
  if (isToday) {
    return {
      label: mode === "en" ? `today (${formatted})` : `ಇಂದು (${formatted})`,
      isToday: true,
    };
  }
  return { label: formatted, isToday: false };
}

/**
 * Cleanly formats Kannada/Mixed sentences for `speechSynthesis` so currency signs
 * and abbreviations like `ಕೆ.ಜಿ.` sound clear instead of literal punctuation.
 */
export function prepareLineForSpeech(line: string, lang: VoiceLangMode): string {
  let out = line.replace(/₹\s*([0-9,]+(?:\.[0-9]+)?)/g, (_m, num: string) =>
    lang === "en" ? `${num} rupees` : `${num} ರೂಪಾಯಿ`,
  );
  if (lang !== "en") {
    out = out.replace(/ಕೆ\.ಜಿ\.ಗೆ/g, "ಕೆ ಜಿ ಗೆ").replace(/ಕೆ\.ಜಿ\./g, "ಕೆ ಜಿ");
  }
  return out;
}

function buildEnglishLines(
  input: AnnouncementInput,
  todayIso: string,
): { lines: string[]; marketIndices: (number | null)[] } {
  const { cropName, quantityKg, unit, recommendations } = input;
  const primaryUnit = recommendations[0]?.priceUnit ?? unit ?? "INR/kg";
  const qtyText = formatQtyAndUnit(quantityKg, primaryUnit, "en");

  const lines: string[] = [
    `Namaskara! Your crop listing has been published successfully.`,
    `You listed ${qtyText} of ${cropName} for sale.`,
  ];
  const marketIndices: (number | null)[] = [null, null];

  const verifiedRecs = recommendations.filter((r) => !r.priceIsDemo);
  const indicativeRecs = recommendations.filter((r) => r.priceIsDemo);

  if (recommendations.length === 0) {
    lines.push(
      `Right now, recent verified official market prices are unavailable for ${cropName}.`,
      `No invented or fallback prices are shown. Top 3 profit recommendations will appear automatically once verified government prices are reported.`,
      `Thank you!`,
    );
    marketIndices.push(null, null, null);
    return { lines, marketIndices };
  }

  if (verifiedRecs.length === 0) {
    lines.push(
      `No recent verified government market price was reported for ${cropName}.`,
      `Showing ${recommendations.length} indicative presentation estimate${recommendations.length > 1 ? "s" : ""} only — please note these are not verified official rates.`,
    );
    marketIndices.push(null, null);
  } else {
    lines.push(
      `Here ${recommendations.length === 1 ? "is the top" : `are the Top ${recommendations.length}`} market recommendation${recommendations.length > 1 ? "s" : ""} for your crop.`,
    );
    marketIndices.push(null);
    if (verifiedRecs.length < 3) {
      lines.push(
        verifiedRecs.length === recommendations.length
          ? `Only ${verifiedRecs.length} market${verifiedRecs.length > 1 ? "s have" : " has"} recent verified official prices reported for ${cropName}; other markets currently have no verified price reports.`
          : `${verifiedRecs.length} recommendation${verifiedRecs.length > 1 ? "s use" : " uses"} verified official prices, while the remaining ${indicativeRecs.length > 1 ? "entries use" : "entry uses"} indicative estimates because verified prices were unavailable elsewhere.`,
      );
      marketIndices.push(null);
    }
  }

  recommendations.forEach((rec, idx) => {
    const ordinal = ORDINAL_EN[idx] ?? `Option ${idx + 1}`;
    const perUnit = formatPerUnitLabel(rec.priceUnit, "en");
    const modalStr = formatPriceForDisplay(rec.pricePerKg);
    const transportStr = formatPriceForDisplay(rec.transport);
    const netStr = formatPriceForDisplay(rec.net);
    const { label: dateLabel } = formatAnnouncementDate(rec.priceDate, "en", todayIso);

    if (rec.priceIsDemo) {
      lines.push(
        `${ordinal}, ${rec.name}. No recent verified official price is reported here; the indicative estimate is ${modalStr} ${perUnit}. Estimated transport cost is ${transportStr}, with an estimated net return of ${netStr}.`,
      );
    } else {
      lines.push(
        `${ordinal}, ${rec.name}. Official price from ${rec.priceSource}, reported on ${dateLabel}, is ${modalStr} ${perUnit}. Estimated transport expense is ${transportStr}, and your estimated net return is ${netStr}.`,
      );
    }
    marketIndices.push(idx);
  });

  lines.push(
    `KrishiSetu compares transport charges, market fees, and total net profit to help you choose the best market.`,
    `Thank you!`,
  );
  marketIndices.push(null, null);

  return { lines, marketIndices };
}

function buildMixedOrKannadaLines(
  input: AnnouncementInput,
  mode: "mixed" | "kn",
  todayIso: string,
): { lines: string[]; marketIndices: (number | null)[] } {
  const { cropName, quantityKg, unit, recommendations } = input;
  const primaryUnit = recommendations[0]?.priceUnit ?? unit ?? "INR/kg";
  const qtyText = formatQtyAndUnit(quantityKg, primaryUnit, mode);
  const spokenCrop = cropNameInKannada(cropName);

  const lines: string[] =
    mode === "mixed"
      ? [
          `ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಬೆಳೆ ಯಶಸ್ವಿಯಾಗಿ ಲಿಸ್ಟ್ ಆಗಿದೆ.`,
          `ನೀವು ${qtyText} ${spokenCrop} ಮಾರಾಟಕ್ಕೆ ಲಿಸ್ಟ್ ಮಾಡಿದ್ದೀರಿ.`,
        ]
      : [
          `ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಬೆಳೆ ಯಶಸ್ವಿಯಾಗಿ ಪಟ್ಟಿಯಾಗಿದೆ.`,
          `ನೀವು ${qtyText} ${spokenCrop} ಮಾರಾಟಕ್ಕೆ ಪಟ್ಟಿ ಮಾಡಿದ್ದೀರಿ.`,
        ];
  const marketIndices: (number | null)[] = [null, null];

  const verifiedRecs = recommendations.filter((r) => !r.priceIsDemo);
  const indicativeRecs = recommendations.filter((r) => r.priceIsDemo);

  if (recommendations.length === 0) {
    lines.push(
      `ಸದ್ಯಕ್ಕೆ ${spokenCrop} ಬೆಳೆಗೆ ಯಾವುದೇ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾಗಿಲ್ಲ.`,
      mode === "mixed"
        ? `ದೃಢೀಕೃತ ಸರ್ಕಾರಿ ಬೆಲೆ ಇಲ್ಲದೆ KrishiSetu ಕಾಲ್ಪನಿಕ ಬೆಲೆಯನ್ನು ತೋರಿಸುವುದಿಲ್ಲ. ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾದ ತಕ್ಷಣ Top 3 market recommendations ಕಾಣಿಸುತ್ತವೆ.`
        : `ದೃಢೀಕೃತ ಸರ್ಕಾರಿ ಬೆಲೆ ಇಲ್ಲದೆ ಕೃಷಿಸೇತು ಕಾಲ್ಪನಿಕ ಬೆಲೆಯನ್ನು ತೋರಿಸುವುದಿಲ್ಲ. ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾದ ತಕ್ಷಣ ಅಗ್ರ 3 ಮಾರುಕಟ್ಟೆ ಶಿಫಾರಸುಗಳು ಕಾಣಿಸುತ್ತವೆ.`,
      `ಧನ್ಯವಾದಗಳು!`,
    );
    marketIndices.push(null, null, null);
    return { lines, marketIndices };
  }

  if (verifiedRecs.length === 0) {
    lines.push(
      `${spokenCrop} ಬೆಳೆಗೆ ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಬೆಲೆ ಲಭ್ಯವಾಗಿಲ್ಲ. ಕೆಳಗೆ ಕೇವಲ ಅಂದಾಜು ಮಾದರಿ ಮಾರುಕಟ್ಟೆ ಮಾಹಿತಿ ನೀಡಲಾಗಿದೆ; ಇವು ಅಧಿಕೃತ ದರಗಳಲ್ಲ.`,
    );
    marketIndices.push(null);
  } else {
    lines.push(
      mode === "mixed"
        ? `ನಿಮ್ಮ ಬೆಳೆಗೆ ಉತ್ತಮ ಲಾಭ ಸಿಗಬಹುದಾದ Top ${recommendations.length} market recommendations ಇಲ್ಲಿವೆ.`
        : `ನಿಮ್ಮ ಬೆಳೆಗೆ ಉತ್ತಮ ಲಾಭ ಸಿಗಬಹುದಾದ ಅಗ್ರ ${recommendations.length} ಮಾರುಕಟ್ಟೆ ಶಿಫಾರಸುಗಳು ಇಲ್ಲಿವೆ.`,
    );
    marketIndices.push(null);
    if (verifiedRecs.length < 3) {
      lines.push(
        verifiedRecs.length === recommendations.length
          ? mode === "mixed"
            ? `ಇತರ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾಗಿಲ್ಲದ ಕಾರಣ ಸದ್ಯಕ್ಕೆ ${verifiedRecs.length} ದೃಢೀಕೃತ ಮಾರುಕಟ್ಟೆ ಶಿಫಾರಸುಗಳು ಮಾತ್ರ ಲಭ್ಯವಿವೆ.`
            : `ಇತರ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾಗಿಲ್ಲದ ಕಾರಣ ಸದ್ಯಕ್ಕೆ ${verifiedRecs.length} ದೃಢೀಕೃತ ಮಾರುಕಟ್ಟೆಗಳು ಮಾತ್ರ ಲಭ್ಯವಿವೆ.`
          : `${verifiedRecs.length} ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಅಧಿಕೃತ ಬೆಲೆ ಲಭ್ಯವಿದೆ; ಉಳಿದ ${indicativeRecs.length} ಮಾರುಕಟ್ಟೆಗೆ ಅಧಿಕೃತ ದರ ಲಭ್ಯವಿಲ್ಲದ ಕಾರಣ ಅಂದಾಜು ಮಾಹಿತಿ ತೋರಿಸಲಾಗಿದೆ.`,
      );
      marketIndices.push(null);
    }
  }

  recommendations.forEach((rec, idx) => {
    const ordinal = ORDINAL_KN[idx] ?? `${idx + 1}ನೆಯದು`;
    const perUnit = formatPerUnitLabel(rec.priceUnit, mode);
    const modalStr = formatPriceForDisplay(rec.pricePerKg);
    const transportStr = formatPriceForDisplay(rec.transport);
    const netStr = formatPriceForDisplay(rec.net);
    const { label: dateLabel } = formatAnnouncementDate(rec.priceDate, mode, todayIso);

    if (rec.priceIsDemo) {
      lines.push(
        mode === "mixed"
          ? `${ordinal}, ${rec.name}. ಇಲ್ಲಿ ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾಗಿಲ್ಲ; ಅಂದಾಜು ಬೆಲೆ ${perUnit} ${modalStr}. ಅಂದಾಜು transport ವೆಚ್ಚ ${transportStr} ಕಳೆದು ನಿವ್ವಳ ಆದಾಯ ${netStr}.`
          : `${ordinal}, ${rec.name}. ಇಲ್ಲಿ ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾಗಿಲ್ಲ; ಅಂದಾಜು ಬೆಲೆ ${perUnit} ${modalStr}. ಸಾರಿಗೆ ವೆಚ್ಚ ${transportStr} ಕಳೆದು ನಿವ್ವಳ ಆದಾಯ ${netStr}.`,
      );
    } else {
      lines.push(
        mode === "mixed"
          ? `${ordinal}, ${rec.name}. ${rec.priceSource} ಮೂಲದ ವರದಿ ದಿನಾಂಕ ${dateLabel} ರಂತೆ ಬೆಲೆ ${perUnit} ${modalStr}. ಅಂದಾಜು transport ವೆಚ್ಚ ${transportStr}, ಮತ್ತು ಅಂದಾಜು ನಿವ್ವಳ ಲಾಭ ${netStr}.`
          : `${ordinal}, ${rec.name}. ${rec.priceSource} ವರದಿ ದಿನಾಂಕ ${dateLabel} ರಂತೆ ಬೆಲೆ ${perUnit} ${modalStr}. ಸಾರಿಗೆ ವೆಚ್ಚ ${transportStr}, ಮತ್ತು ಅಂದಾಜು ನಿವ್ವಳ ಲಾಭ ${netStr}.`,
      );
    }
    marketIndices.push(idx);
  });

  lines.push(
    mode === "mixed"
      ? `Transport charges, ಮಾರುಕಟ್ಟೆ ಶುಲ್ಕ ಮತ್ತು ನಿಮ್ಮ ಒಟ್ಟು ನಿವ್ವಳ ಲಾಭವನ್ನು ಹೋಲಿಸಿ ನಿಮಗೆ ಯಾವ market ಉತ್ತಮ ಅಂತ KrishiSetu ತೋರಿಸುತ್ತದೆ.`
      : `ಸಾರಿಗೆ ವೆಚ್ಚ, ಮಾರುಕಟ್ಟೆ ಶುಲ್ಕ ಮತ್ತು ನಿಮ್ಮ ಒಟ್ಟು ನಿವ್ವಳ ಲಾಭವನ್ನು ಹೋಲಿಸಿ ನಿಮಗೆ ಯಾವ ಮಾರುಕಟ್ಟೆ ಉತ್ತಮ ಎಂದು ಕೃಷಿಸೇತು ತೋರಿಸುತ್ತದೆ.`,
    `ಧನ್ಯವಾದಗಳು!`,
  );
  marketIndices.push(null, null);

  return { lines, marketIndices };
}

export function buildMarketRecommendationAnnouncement(
  input: AnnouncementInput,
  mode: VoiceLangMode = "mixed",
): GeneratedAnnouncement {
  const todayIso = input.todayIso ?? new Date().toISOString().slice(0, 10);
  const verifiedCount = input.recommendations.filter((r) => !r.priceIsDemo).length;
  const indicativeCount = input.recommendations.filter((r) => r.priceIsDemo).length;

  const englishResult = buildEnglishLines(input, todayIso);
  const displayResult =
    mode === "en" ? englishResult : buildMixedOrKannadaLines(input, mode, todayIso);

  return {
    lang: mode,
    transcript: displayResult.lines.join("\n\n"),
    speechChunks: displayResult.lines.map((line) => prepareLineForSpeech(line, mode)),
    fallbackEnglishChunks: englishResult.lines.map((line) => prepareLineForSpeech(line, "en")),
    chunkMarketIndices: displayResult.marketIndices,
    hasVerifiedPrices: verifiedCount > 0,
    verifiedCount,
    indicativeCount,
  };
}

/**
 * Picks the highest-quality voice from browser speech synthesis voices.
 * For `mixed` and `kn`, strongly prefers `kn-IN` / `kn` voices; if none exist,
 * returns an `en-IN` or default voice with `isKannadaVoice = false` so callers
 * can play an understandable English audio fallback while retaining Kannada text on screen.
 */
export function pickBestSpeechVoice(
  voices: SpeechSynthesisVoice[],
  mode: VoiceLangMode,
): VoicePickResult {
  const rankVoice = (v: SpeechSynthesisVoice): number => {
    const name = v.name.toLowerCase();
    let score = 0;
    if (name.includes("google")) score += 30;
    if (name.includes("natural") || name.includes("online")) score += 20;
    if (v.localService) score += 5;
    if (v.default) score += 2;
    return score;
  };

  if (mode !== "en") {
    const kannadaVoices = voices
      .filter((v) => v.lang.toLowerCase().startsWith("kn"))
      .sort((a, b) => {
        const aExact = a.lang.toLowerCase() === "kn-in" ? 10 : 0;
        const bExact = b.lang.toLowerCase() === "kn-in" ? 10 : 0;
        return bExact + rankVoice(b) - (aExact + rankVoice(a));
      });

    if (kannadaVoices.length > 0) {
      const chosen = kannadaVoices[0]!;
      return { voice: chosen, langTag: chosen.lang || "kn-IN", isKannadaVoice: true };
    }
  }

  const indianEnglish = voices
    .filter((v) => v.lang.toLowerCase() === "en-in")
    .sort((a, b) => rankVoice(b) - rankVoice(a));
  if (indianEnglish.length > 0) {
    const chosen = indianEnglish[0]!;
    return { voice: chosen, langTag: chosen.lang || "en-IN", isKannadaVoice: false };
  }

  const anyEnglish = voices
    .filter((v) => v.lang.toLowerCase().startsWith("en"))
    .sort((a, b) => rankVoice(b) - rankVoice(a));
  if (anyEnglish.length > 0) {
    const chosen = anyEnglish[0]!;
    return { voice: chosen, langTag: chosen.lang || "en-US", isKannadaVoice: false };
  }

  const fallback = voices[0] ?? null;
  return {
    voice: fallback,
    langTag: mode === "en" ? "en-IN" : "kn-IN",
    isKannadaVoice: false,
  };
}

let primerInstalled = false;

/**
 * Synchronously warms up `window.speechSynthesis` on a user gesture so browser
 * voice lists populate and any paused queue resumes before crop-listing callbacks run.
 */
export function primeSpeechEngine(): SpeechSynthesisVoice[] {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    typeof SpeechSynthesisUtterance === "undefined"
  ) {
    return [];
  }
  const synth = window.speechSynthesis;
  let list: SpeechSynthesisVoice[] = [];
  try {
    list = synth.getVoices();
    if (synth.paused) {
      synth.resume();
    }
  } catch {
    /* ignore hardware/policy restrictions */
  }
  return list;
}

/**
 * Registers one-time global user interaction listeners to initialize the browser's
 * speech engine after the farmer's first click/tap/keypress anywhere in the app.
 */
export function installFirstInteractionSpeechPrimer(): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    primeSpeechEngine();
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
    window.removeEventListener("touchstart", handler);
  };
  if (!primerInstalled) {
    primerInstalled = true;
    window.addEventListener("pointerdown", handler, { passive: true });
    window.addEventListener("keydown", handler, { passive: true });
    window.addEventListener("touchstart", handler, { passive: true });
  }
  return () => {
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
    window.removeEventListener("touchstart", handler);
    primerInstalled = false;
  };
}
