import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { newsMemoryCategory, newsMemoryContent } from "./brain-news";

describe("Daily Brief memories", () => {
  test("trading and economic news belong to Investments", () => {
    assert.equal(newsMemoryCategory("Trading & Investing"), "Investments");
    assert.equal(newsMemoryCategory("Economic News"), "Investments");
  });
  test("startup news belongs to Business Ideas", () => {
    assert.equal(newsMemoryCategory("Startup"), "Business Ideas");
  });
  test("other categories belong to Interests", () => {
    for (const category of ["AI", "Defence & Weapons", "Science & Discoveries", "India"]) {
      assert.equal(newsMemoryCategory(category), "Interests");
    }
  });
  test("preserves displayed language and blank-line source format", () => {
    assert.equal(newsMemoryContent("नई खोज", "वैज्ञानिकों की खोज।", "Science", "https://example.com/story"),
      "नई खोज\n\nवैज्ञानिकों की खोज।\n\nSource: Science - https://example.com/story");
  });
});