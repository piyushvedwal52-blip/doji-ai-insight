import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  getBriefSearchConfig,
  getCategorySummaryRule,
  TRADING_INVESTING_DOMAINS,
} from "./daily-brief-live.server";

describe("Trading & Investing Daily Brief configuration", () => {
  test("uses the India-focused query and the requested finance domains", () => {
    assert.deepEqual(getBriefSearchConfig("Trading & Investing"), {
      query: "India stock market Sensex Nifty trading investing crypto bonds news today",
      includeDomains: [
        "economictimes.indiatimes.com",
        "moneycontrol.com",
        "livemint.com",
        "business-standard.com",
        "financialexpress.com",
        "ndtvprofit.com",
        "cnbctv18.com",
      ],
    });
    assert.deepEqual(getBriefSearchConfig("India"), { query: "most important India news today" });
    assert.equal(TRADING_INVESTING_DOMAINS.length, 7);
  });

  test("applies market relevance filtering to this category only", () => {
    assert.equal(
      getCategorySummaryRule("Trading & Investing"),
      "Keep only India-relevant market news about the stock market, trading, investing, mutual funds, crypto, bonds, or RBI/rate decisions that move markets. Drop unrelated stories.",
    );
    assert.equal(getCategorySummaryRule("Economic News"), undefined);
  });
});