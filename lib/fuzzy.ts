/**
 * Pencocokan nama mirip untuk peringatan duplikat saat menambah orang baru (rev 1.3).
 * Di produksi padanannya `find_similar_persons()` (pg_trgm); fungsi ini dipakai di klien sebagai saran cepat.
 */

/** Huruf kecil, tanpa diakritik/tanda baca/kutip, spasi tunggal. */
export function normalizeName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function bigrams(s: string): string[] {
  const t = ` ${s} `;
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

/** Koefisien Dice atas bigram karakter (0–1). */
export function diceSimilarity(a: string, b: string): number {
  const x = normalizeName(a), y = normalizeName(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const A = bigrams(x), B = bigrams(y);
  const count = new Map<string, number>();
  for (const g of A) count.set(g, (count.get(g) ?? 0) + 1);
  let hit = 0;
  for (const g of B) {
    const n = count.get(g) ?? 0;
    if (n > 0) { hit++; count.set(g, n - 1); }
  }
  return (2 * hit) / (A.length + B.length);
}

/** Skor kemiripan nama terhadap nama lengkap + alias; kecocokan sebagai bagian kata dinaikkan. */
export function nameScore(query: string, fullName: string, aliases: readonly string[] = []): number {
  const q = normalizeName(query);
  if (q.length < 3) return 0;
  let best = 0;
  for (const cand of [fullName, ...aliases]) {
    const c = normalizeName(cand);
    if (!c) continue;
    const contains = c.includes(q) || (q.includes(c) && c.length >= 4) ? 0.9 : 0;
    best = Math.max(best, contains, diceSimilarity(q, c));
  }
  return Math.round(best * 100) / 100;
}

export function similarNames<T extends { fullName: string; aliases: readonly string[] }>(query: string, list: readonly T[], threshold = 0.5, limit = 5) {
  return list
    .map((item) => ({ item, score: nameScore(query, item.fullName, item.aliases) }))
    .filter((x) => x.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
