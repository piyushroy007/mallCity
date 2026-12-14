import { normalizeCityText, normalizeSlug } from './city.utils';

export function buildSlugAndAliases(input: {
  name: string;
  slug?: string;
  aliases?: string[];
}): {
  slug: string;
  aliases: string[];
  normalizedAliases: string[];
} {
  const cleanName = input.name.trim();
  const slug = input.slug ? normalizeSlug(input.slug) : normalizeSlug(cleanName);
  const aliases: string[] = [];
  const seen = new Set<string>();

  for (const term of [cleanName, ...(input.aliases ?? [])]) {
    const clean = typeof term === 'string' ? term.trim() : '';
    if (!clean) continue;
    const key = normalizeCityText(clean);
    if (!seen.has(key)) {
      seen.add(key);
      aliases.push(clean);
    }
  }

  const normalizedAliases = Array.from(
    new Set([...seen, ...(slug ? [normalizeCityText(slug)] : [])]),
  );

  return { slug, aliases, normalizedAliases };
}
