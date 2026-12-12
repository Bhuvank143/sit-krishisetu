import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { VoiceRecommendationAssistant } from "@/components/app/VoiceRecommendationAssistant";
import type { Market, MarketPrice } from "@/lib/data";
import type { RankedMarketRecommendation } from "@/lib/recommend";
import {
  buildMarketRecommendationAnnouncement,
  pickBestSpeechVoice,
} from "@/lib/voice-announcement";

function makeRec(
  index: number,
  overrides: Partial<RankedMarketRecommendation> = {},
): RankedMarketRecommendation {
  const names = [
    "APMC Yard, Tiptur",
    "APMC Yard, Huliyar",
    "APMC Yard, Turuvekere",
  ];
  const districts = ["Tumakuru", "Tumakuru", "Tumakuru"];
  const price = 297.18 - index * 4;
  const qty = 500;
  const gross = Math.round(qty * price);
  const transport = 900 + index * 300;
  const fees = Math.round(gross * 0.01);
  const handling = Math.round(qty * 0.5);
  const net = gross - transport - fees - handling;
  const priceDate = "2026-12-10";

  const market: Market = {
    id: `mkt-${index}`,
    slug: `mkt-${index}`,
    name: overrides.name ?? names[index] ?? `APMC Yard ${index}`,
    district: districts[index] ?? "Tumakuru",
    taluk: districts[index] ?? "Tumakuru",
    state: "Karnataka",
    market_type: "apmc",
    address: "Tumakuru",
    lat: 13.25 + index * 0.1,
    lng: 76.47 + index * 0.1,
    phone: null,
    website: null,
    demand_note: null,
    rating: 4.5,
    rating_count: 10,
    rating_source: null,
    photo_url: null,
    agmarknet_aliases: [],
    is_demo: false,
    created_at: "2026-12-12T08:00:00Z",
  };

  const priceRecord: MarketPrice = {
    id: `pr-${index}`,
    market_id: market.id,
    crop_name: "Copra",
    commodity: "Copra",
    variety: "COPRA",
    grade: "FAQ",
    state: "Karnataka",
    district: market.district,
    market_name: market.name,
    price_per_kg: price,
    modal_price_per_kg: price,
    min_price_per_kg: price - 10,
    max_price_per_kg: price + 8,
    price_date: overrides.priceDate ?? priceDate,
    source: overrides.priceSource ?? "KRAMA · Dept. of Agricultural Marketing, GoK",
    dataset_id: "krama",
    source_url: "https://krama.karnataka.gov.in",
    unit: overrides.priceUnit ?? "INR/kg",
    original_unit: "Quintal",
    original_min_price: null,
    original_max_price: null,
    original_modal_price: null,
    raw_modal_quintal: null,
    arrivals_qty: null,
    arrivals_unit: null,
    reporting_type: "official_export",
    is_demo: Boolean(overrides.priceIsDemo),
    last_updated_at: "2026-12-12T08:00:00Z",
    created_at: "2026-12-12T08:00:00Z",
  };

  return {
    id: market.id,
    name: market.name,
    pricePerKg: price,
    distanceKm: 25 + index * 15,
    rating: 4.5,
    gross,
    transport,
    handling,
    fees,
    net,
    trips: 1,
    market,
    priceRecord,
    priceDate: priceRecord.price_date,
    priceSource: priceRecord.source,
    priceUnit: priceRecord.unit,
    originalUnit: priceRecord.original_unit,
    originalModalPrice: null,
    arrivalsQty: null,
    arrivalsUnit: null,
    reportingType: priceRecord.reporting_type,
    otherExpenses: handling + fees,
    distanceSource: "estimated_road",
    ratePerKmUsed: 22,
    vehicleCapacityUsed: 1500,
    rateIsEstimated: false,
    feePctUsed: 0.01,
    demandCount: 1,
    demandKg: 500,
    priceIsDemo: Boolean(overrides.priceIsDemo),
    highlights: [],
    ...overrides,
  };
}

describe("Kannada AI Voice Announcement Builder", () => {
  it("builds Kannada-English mixed announcement matching Top 3 recommendation order, prices, dates and units", () => {
    const recs = [makeRec(0), makeRec(1), makeRec(2)];
    const out = buildMarketRecommendationAnnouncement(
      {
        cropName: "Copra",
        quantityKg: 500,
        recommendations: recs,
        todayIso: "2026-12-12",
      },
      "mixed",
    );

    expect(out.verifiedCount).toBe(3);
    expect(out.transcript).toContain("ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಬೆಳೆ ಯಶಸ್ವಿಯಾಗಿ ಲಿಸ್ಟ್ ಆಗಿದೆ.");
    expect(out.transcript).toContain("500 ಕೆ.ಜಿ. ಕೊಬ್ಬರಿ");
    expect(out.transcript).toContain("ಮೊದಲನೆಯದು, APMC Yard, Tiptur");
    expect(out.transcript).toContain("₹297.18");
    expect(out.transcript).toContain("ಎರಡನೆಯದು, APMC Yard, Huliyar");
    expect(out.transcript).toContain("₹293.18");
    expect(out.transcript).toContain("ಮೂರನೆಯದು, APMC Yard, Turuvekere");
    expect(out.transcript).toContain("₹289.18");
    expect(out.transcript).toContain("10 Dec 2026");
    expect(out.transcript).not.toContain("ಇಂದು (10 Dec 2026)");
    expect(out.speechChunks.length).toBeGreaterThanOrEqual(7);
    expect(out.chunkMarketIndices).toContain(0);
    expect(out.chunkMarketIndices).toContain(1);
    expect(out.chunkMarketIndices).toContain(2);
  });

  it("handles Coconut per-piece unit properly without saying kg", () => {
    const coconutRec = makeRec(0, {
      name: "APMC Yard, Sira",
      pricePerKg: 23.91,
      priceUnit: "INR/piece",
      priceDate: "2026-12-08",
    });
    const out = buildMarketRecommendationAnnouncement(
      {
        cropName: "Coconut",
        quantityKg: 1000,
        unit: "INR/piece",
        recommendations: [coconutRec],
        todayIso: "2026-12-12",
      },
      "mixed",
    );

    expect(out.transcript).toContain("1,000 ಕಾಯಿಗಳು ತೆಂಗಿನಕಾಯಿ");
    expect(out.transcript).toContain("ಪ್ರತಿ ಕಾಯಿಗೆ ₹23.91");
    expect(out.transcript).toContain("1 ದೃಢೀಕೃತ ಮಾರುಕಟ್ಟೆ ಶಿಫಾರಸುಗಳು ಮಾತ್ರ ಲಭ್ಯವಿವೆ");
  });

  it("explains clearly when no official price exists (0 recommendations) without inventing prices", () => {
    const out = buildMarketRecommendationAnnouncement(
      {
        cropName: "Banana",
        quantityKg: 1200,
        recommendations: [],
        todayIso: "2026-12-12",
      },
      "mixed",
    );

    expect(out.hasVerifiedPrices).toBe(false);
    expect(out.transcript).toContain("ಇತ್ತೀಚಿನ ಅಧಿಕೃತ ಬೆಲೆ ವರದಿಯಾಗಿಲ್ಲ");
    expect(out.transcript).not.toContain("ಮೊದಲನೆಯದು");
  });

  it("distinguishes unverified indicative estimates from verified official rates", () => {
    const indicative = makeRec(0, {
      name: "APMC Yard, Kunigal",
      priceIsDemo: true,
      priceSource: "Indicative presentation estimate",
      pricePerKg: 36,
    });
    const out = buildMarketRecommendationAnnouncement(
      {
        cropName: "Tomato",
        quantityKg: 400,
        recommendations: [indicative],
        todayIso: "2026-12-12",
      },
      "en",
    );

    expect(out.hasVerifiedPrices).toBe(false);
    expect(out.indicativeCount).toBe(1);
    expect(out.transcript).toContain("No recent verified official price is reported here");
    expect(out.transcript).toContain("indicative presentation estimate");
  });

  it("prefers kn-IN speech voices when available and falls back gracefully when absent", () => {
    const enVoice = { lang: "en-IN", name: "Google English India", localService: true, default: false } as SpeechSynthesisVoice;
    const knVoice = { lang: "kn-IN", name: "Google ಕನ್ನಡ", localService: false, default: false } as SpeechSynthesisVoice;

    const withKn = pickBestSpeechVoice([enVoice, knVoice], "mixed");
    expect(withKn.isKannadaVoice).toBe(true);
    expect(withKn.voice).toBe(knVoice);

    const withoutKn = pickBestSpeechVoice([enVoice], "kn");
    expect(withoutKn.isKannadaVoice).toBe(false);
    expect(withoutKn.voice).toBe(enVoice);
  });
});

describe("VoiceRecommendationAssistant Component", () => {
  type SpokenUtterance = {
    text: string;
    lang: string;
    voice: SpeechSynthesisVoice | null;
    volume: number;
    rate: number;
    pitch: number;
    onstart: (() => void) | null;
    onend: (() => void) | null;
    onerror: ((e: unknown) => void) | null;
  };

  let spokenUtterances: SpokenUtterance[] = [];
  const cancelSpy = vi.fn();
  const pauseSpy = vi.fn();
  const resumeSpy = vi.fn();
  let mockSpeaking = false;
  let mockPending = false;
  let mockPaused = false;

  beforeEach(() => {
    vi.useFakeTimers();
    spokenUtterances = [];
    cancelSpy.mockReset();
    pauseSpy.mockReset();
    resumeSpy.mockReset();
    mockSpeaking = false;
    mockPending = false;
    mockPaused = false;

    class MockUtterance {
      text: string;
      lang = "";
      voice: SpeechSynthesisVoice | null = null;
      volume = 1;
      rate = 1;
      pitch = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      writable: true,
      value: {
        speak: vi.fn((utt: SpokenUtterance) => {
          spokenUtterances.push(utt);
        }),
        cancel: cancelSpy,
        pause: pauseSpy,
        resume: resumeSpy,
        get speaking() {
          return mockSpeaking;
        },
        get pending() {
          return mockPending;
        },
        get paused() {
          return mockPaused;
        },
        getVoices: () => [
          { lang: "kn-IN", name: "Google ಕನ್ನಡ", localService: true, default: false } as SpeechSynthesisVoice,
        ],
        onvoiceschanged: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("never shows 'Speaking' until onstart fires, avoids unnecessary cancel on idle queue, and guards double triggers", () => {
    const recs = [makeRec(0), makeRec(1)];
    const { rerender } = render(
      <VoiceRecommendationAssistant
        cropName="Copra"
        quantityKg={500}
        recommendations={recs}
        readyToAnnounce={false}
        triggerKey="crop-1:100"
      />,
    );

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(spokenUtterances).toHaveLength(0);

    rerender(
      <VoiceRecommendationAssistant
        cropName="Copra"
        quantityKg={500}
        recommendations={recs}
        readyToAnnounce={true}
        triggerKey="crop-1:100"
      />,
    );

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(spokenUtterances).toHaveLength(1);
    // Do NOT cancel idle speechSynthesis queue before speak()
    expect(cancelSpy).not.toHaveBeenCalled();
    // Before onstart fires, badge must NOT claim "Speaking"
    expect(screen.getByTestId("voice-status-badge").textContent).toBe("Starting audio…");

    // When utterance onstart fires, status switches to "Speaking" and handlers exist on every utterance
    const first = spokenUtterances[0]!;
    expect(typeof first.onstart).toBe("function");
    expect(typeof first.onend).toBe("function");
    expect(typeof first.onerror).toBe("function");

    act(() => {
      mockSpeaking = true;
      first.onstart?.();
    });
    expect(screen.getByTestId("voice-status-badge").textContent).toBe("Speaking");

    // Re-render / query refetch with same triggerKey must NOT announce twice
    rerender(
      <VoiceRecommendationAssistant
        cropName="Copra"
        quantityKg={500}
        recommendations={[makeRec(0), makeRec(1)]}
        readyToAnnounce={true}
        triggerKey="crop-1:100"
      />,
    );

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(spokenUtterances).toHaveLength(1);
  });

  it("synchronously triggers playback on clicking Play recommendation and handles blocked/error states", () => {
    const recs = [makeRec(0)];
    render(
      <VoiceRecommendationAssistant
        cropName="Copra"
        quantityKg={500}
        recommendations={recs}
        readyToAnnounce={true}
        triggerKey="crop-2:200"
      />,
    );

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(spokenUtterances).toHaveLength(1);

    // Simulate browser autoplay block (onerror: not-allowed)
    act(() => {
      spokenUtterances[0]?.onerror?.({ error: "not-allowed" });
    });
    expect(screen.getByTestId("voice-status-badge").textContent).toBe("Click Play recommendation");
    expect(screen.getByText(/Browser blocked automatic speech playback/i)).toBeTruthy();

    // Direct user click on Play recommendation synchronously invokes speak()
    fireEvent.click(screen.getByRole("button", { name: /Play recommendation/i }));
    expect(spokenUtterances).toHaveLength(2);
    expect(typeof spokenUtterances[1]?.onstart).toBe("function");

    act(() => {
      mockSpeaking = true;
      spokenUtterances[1]?.onstart?.();
    });
    expect(screen.getByTestId("voice-status-badge").textContent).toBe("Speaking");

    // Mute stops active speech cleanly
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(cancelSpy).toHaveBeenCalled();
    expect(screen.getByTestId("voice-status-badge").textContent).toBe("Muted");

    // Direct Play click unmutes and initiates synchronous speak()
    fireEvent.click(screen.getByRole("button", { name: /Play recommendation/i }));
    expect(spokenUtterances).toHaveLength(3);

    // Switch to English while speaking -> clean transcript in English (cancel stops previous playback cleanly)
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByText(/Your crop listing has been published successfully\./)).toBeTruthy();

    // If browser fires onend without onstart ever firing, report honest error instead of claiming Speaking/Ready
    act(() => {
      mockSpeaking = false;
      spokenUtterances[spokenUtterances.length - 1]?.onend?.();
    });
    expect(screen.getByTestId("voice-status-badge").textContent).toBe("Audio unavailable");
    expect(screen.getByText(/ended without starting audio/i)).toBeTruthy();
  });
});
