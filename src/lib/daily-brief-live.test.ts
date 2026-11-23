import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  getBriefSearchConfig,
  getCategorySummaryRule,
  isTradingInvestingResultRelevant,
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

  test("drops a finance-site result that is not India market news", () => {
    assert.equal(
      isTradingInvestingResultRelevant({
        title: "Cognizant wins a UK rail support contract",
        content: "The contract covers support for a UK railway data centre.",
      }),
      false,
    );
    assert.equal(
      isTradingInvestingResultRelevant({
        title: "Indian stock market: Sensex and Nifty rise",
        content: "Investors tracked shares and market movement on the NSE.",
      }),
      true,
    );
  });
});