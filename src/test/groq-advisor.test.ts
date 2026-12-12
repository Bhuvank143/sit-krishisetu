import { afterEach, describe, expect, it, vi } from "vitest";
import { generateUtilizationPlanWithGroq, parseUtilizationPlanJson } from "@/lib/groq.server";

describe("Groq crop utilization advisor", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("parses valid utilization plan JSON and filters empty entries", () => {
    const plan = parseUtilizationPlanJson(
      JSON.stringify({
        summary: "Use every part of the banana crop.",
        parts: [
          { part: "Leaves", uses: ["Food plates"], buyers: ["Caterers"] },
          { part: "", uses: ["Ignored"], buyers: ["Ignored"] },
        ],
        caution: "Verify local demand first.",
      }),
    );

    expect(plan.summary).toBe("Use every part of the banana crop.");
    expect(plan.parts).toHaveLength(1);
    expect(plan.parts[0]).toEqual({
      part: "Leaves",
      uses: ["Food plates"],
      buyers: ["Caterers"],
    });
    expect(plan.caution).toBe("Verify local demand first.");
  });

  it("calls Groq chat completions with server-side Bearer key", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test_dummy_key");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  summary: "Tomato by-products add value.",
                  parts: [
                    {
                      part: "Grade B fruit",
                      uses: ["Tomato puree", "Sun-dried flakes"],
                      buyers: ["Hotels", "Pickle makers"],
                    },
                  ],
                  caution: "Sort out spoiled produce before processing.",
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateUtilizationPlanWithGroq({ crop: "Tomato", location: "Mandya" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer gsk_test_dummy_key");
    expect(JSON.parse(String(init.body)).model).toBe("openai/gpt-oss-20b");
    expect(result.parts[0]?.part).toBe("Grade B fruit");
  });

  it("surfaces friendly error on rate limit without leaking secrets", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_test_dummy_key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));

    await expect(generateUtilizationPlanWithGroq({ crop: "Banana" })).rejects.toThrow(
      "The advisor is busy right now. Please try again in a minute.",
    );
  });
});
