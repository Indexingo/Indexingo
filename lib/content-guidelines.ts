export type EditorialGuide = {
  key: string;
  label: string;
  recommended: string;
  unit: "words" | "characters";
  min?: number;
  max?: number;
  note: string;
};

/**
 * Editorial recommendations, not Google ranking requirements.
 * Keep these as soft guidance; never reject an otherwise useful page only
 * because it falls outside a suggested length.
 */
export const EDITORIAL_GUIDELINES: EditorialGuide[] = [
  { key: "username", label: "Username", recommended: "3–30", unit: "characters", min: 3, max: 30, note: "Use a memorable, readable handle." },
  { key: "about", label: "About / profile bio", recommended: "50–150", unit: "words", min: 50, max: 150, note: "A short, accurate introduction; optional." },
  { key: "short_description", label: "Short description", recommended: "30–60", unit: "words", min: 30, max: 60, note: "Explain the page or service clearly." },
  { key: "seo_title", label: "SEO title", recommended: "50–60", unit: "characters", min: 50, max: 60, note: "A display guideline only; Google may truncate or rewrite title links." },
  { key: "meta_description", label: "Meta description", recommended: "140–160", unit: "characters", min: 140, max: 160, note: "Summarize the page accurately; Google may generate a different snippet." },
  { key: "article_title", label: "Article title / H1", recommended: "8–12", unit: "words", min: 8, max: 12, note: "Keep it specific and natural; not a fixed SEO rule." },
  { key: "introduction", label: "Article introduction", recommended: "80–120", unit: "words", min: 80, max: 120, note: "Answer the reader's main question early." },
  { key: "article_body", label: "Main article", recommended: "800–1,500", unit: "words", min: 800, max: 1500, note: "Use only the length needed to cover the topic thoroughly." },
  { key: "conclusion", label: "Conclusion", recommended: "60–100", unit: "words", min: 60, max: 100, note: "Summarize useful takeaways without repeating filler." },
  { key: "social_post", label: "Social post", recommended: "50–150", unit: "words", min: 50, max: 150, note: "Adapt length to the platform and audience." },
  { key: "image_alt", label: "Image alt text", recommended: "5–15", unit: "words", min: 5, max: 15, note: "Describe the image's purpose; leave decorative images empty." },
];

export function countWords(value: string): number {
  return value.trim() ? value.trim().split(/\\s+/u).length : 0;
}

export function getEditorialLengthStatus(value: string, guide: EditorialGuide) {
  const count = guide.unit === "words" ? countWords(value) : value.length;
  if (guide.min !== undefined && count < guide.min) return { count, status: "below" as const };
  if (guide.max !== undefined && count > guide.max) return { count, status: "above" as const };
  return { count, status: "within" as const };
}
