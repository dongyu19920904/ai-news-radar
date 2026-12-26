(function initCore(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.AINewsRadarCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function buildCore() {
  "use strict";

  const MAX_TAKEAWAY_LENGTH = 180;

  function snapshotFreshness(generatedAt, nowMs = Date.now()) {
    const generatedMs = Date.parse(generatedAt || "");
    const valid = Number.isFinite(generatedMs) && Number.isFinite(nowMs)
      && generatedMs <= nowMs + 5 * 60 * 1000;
    const ageHours = valid ? Math.max(0, (nowMs - generatedMs) / 3600000) : null;
    return { stale: !valid || ageHours > 6, ageHours };
  }

  function safeHttpUrl(value) {
    if (typeof value !== "string" || !value.trim()) return "";
    try {
      const parsed = new URL(value.trim());
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function finiteNumber(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  // Some publishers put an entire newsletter in the headline field.
  // Only shorten the display copy; keep the source text for search and disclosure.
  function headlinePreview(text) {
    if (text.length <= 180) return text;
    const points = Array.from(text);
    if (points.length <= 180) return text;
    const lead = points.slice(0, 80).join("");
    const end = lead.search(/[。！？!?\n]|\.\s/u);
    return (end >= 8 ? lead.slice(0, end + 1) : lead).trimEnd() + "…";
  }

  function itemIdentity(item) {
    const safeUrl = safeHttpUrl(item?.url);
    if (safeUrl) return safeUrl;
    return [
      item?.site_id || "",
      item?.source || "",
      item?.title || item?.title_zh || item?.title_en || "",
      item?.published_at || item?.first_seen_at || "",
    ].join("|");
  }

  function activityDate(item) {
    if (item?.site_id === "producthunt" && item?.recency_basis === "updated_at") return item.updated_at;
    if (item?.site_id === "github_trending") return item.observed_at;
    return item?.published_at || item?.first_seen_at;
  }

  function timestampOf(item) {
    const raw = activityDate(item);
    const timestamp = Date.parse(raw || "");
    return Number.isFinite(timestamp) ? timestamp : 0;
  }

  function itemScore(item, nowMs = Date.now()) {
    const relevance = Math.max(
      0,
      Math.min(1, finiteNumber(item?.ai_relevance_score ?? item?.ai_score ?? item?.score, 0))
    );
    const publishedAt = timestampOf(item);
    const ageHours = publishedAt ? Math.max(0, (nowMs - publishedAt) / 3600000) : 48;
    const freshness = Math.max(0, 24 - Math.min(ageHours, 24));
    const official = item?.site_id === "official_ai" ? 28 : 0;
    const bilingual = item?.title_zh && item?.title_en ? 3 : 0;
    return relevance * 100 + freshness + official + bilingual;
  }

  function compareItems(a, b, nowMs) {
    const scoreDelta = itemScore(b, nowMs) - itemScore(a, nowMs);
    if (scoreDelta) return scoreDelta;
    const timeDelta = timestampOf(b) - timestampOf(a);
    if (timeDelta) return timeDelta;
    return itemIdentity(a).localeCompare(itemIdentity(b));
  }

  function selectBriefingItems(items, limit = 3, nowMs = Date.now()) {
    if (!Array.isArray(items) || limit <= 0) return [];
    const unique = [];
    const seenIds = new Set();
    items.forEach((item) => {
      const id = itemIdentity(item);
      if (!id || seenIds.has(id) || !safeHttpUrl(item?.url)) return;
      seenIds.add(id);
      unique.push(item);
    });
    unique.sort((a, b) => compareItems(a, b, nowMs));

    const selected = [];
    const seenSites = new Set();
    for (const item of unique) {
      const siteKey = item.site_id || item.site_name || item.source || itemIdentity(item);
      if (seenSites.has(siteKey)) continue;
      selected.push(item);
      seenSites.add(siteKey);
      if (selected.length === limit) return selected;
    }
    for (const item of unique) {
      if (selected.includes(item)) continue;
      selected.push(item);
      if (selected.length === limit) break;
    }
    return selected;
  }

  function pickSurprise(items, previousIdentity = "", randomValue = Math.random()) {
    if (!Array.isArray(items)) return null;
    const candidates = items.filter((item) => safeHttpUrl(item?.url));
    if (!candidates.length) return null;
    const withoutPrevious = candidates.filter((item) => itemIdentity(item) !== previousIdentity);
    const pool = withoutPrevious.length ? withoutPrevious : candidates;
    const normalizedRandom = Math.max(0, Math.min(0.999999, finiteNumber(randomValue, 0)));
    return pool[Math.floor(normalizedRandom * pool.length)] || null;
  }

  function sanitizeTakeaway(value) {
    if (typeof value !== "string") return "";
    return value.replace(/\s+/g, " ").trim().slice(0, MAX_TAKEAWAY_LENGTH);
  }

  function normalizeSavedEntry(value) {
    if (!value || typeof value !== "object") return null;
    const url = safeHttpUrl(value.url);
    const title = typeof value.title === "string" ? value.title.trim().slice(0, 300) : "";
    if (!url || !title) return null;
    return {
      id: url,
      url,
      title,
      siteName: typeof value.siteName === "string" ? value.siteName.trim().slice(0, 120) : "",
      takeaway: sanitizeTakeaway(value.takeaway),
      savedAt: Number.isFinite(Number(value.savedAt)) ? Number(value.savedAt) : Date.now(),
    };
  }

  function parseSavedEntries(raw) {
    if (typeof raw !== "string" || !raw.trim()) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      return parsed
        .map(normalizeSavedEntry)
        .filter((entry) => {
          if (!entry || seen.has(entry.id)) return false;
          seen.add(entry.id);
          return true;
        });
    } catch {
      return [];
    }
  }

  function dailyProgress(entries, target = 3) {
    const learned = Array.isArray(entries)
      ? entries.filter((entry) => sanitizeTakeaway(entry?.takeaway)).length
      : 0;
    return {
      learned,
      target: Math.max(1, finiteNumber(target, 3)),
      complete: learned >= Math.max(1, finiteNumber(target, 3)),
    };
  }

  return {
    MAX_TAKEAWAY_LENGTH,
    activityDate,
    dailyProgress,
    headlinePreview,
    itemIdentity,
    itemScore,
    parseSavedEntries,
    pickSurprise,
    safeHttpUrl,
    snapshotFreshness,
    sanitizeTakeaway,
    selectBriefingItems,
  };
});
