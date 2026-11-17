export function newsMemoryCategory(category: string) {
  if (category === "Trading & Investing" || category === "Economic News") return "Investments";
  if (category === "Startup") return "Business Ideas";
  return "Interests";
}

export function newsMemoryContent(headline: string, summary: string, sourceName: string, sourceUrl: string) {
  return `${headline}\n\n${summary}\n\nSource: ${sourceName} - ${sourceUrl}`;
}