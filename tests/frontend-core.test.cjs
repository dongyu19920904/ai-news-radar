const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../assets/core.js");

const now = Date.parse("2026-07-31T12:00:00Z");

test("headline previews preserve ordinary titles and stop before pasted newsletter text", () => {
  for (const title of ["智谱开源 GLM-5.4", "Kimi K3.2 Flash 上线 OpenRouter", "文".repeat(180)]) {
    assert.equal(core.headlinePreview(title), title);
  }
  const lead = "第 127 期：睡个好觉。";
  assert.equal(core.headlinePreview(lead + "后续正文".repeat(610)), lead + "…");
  const english = "BestBlogs.dev Issue #127: Sleeping on It.";
  assert.equal(core.headlinePreview(english + " Extended text.".repeat(450)), english + "…");
});

test("headline previews bound unbroken text without splitting supplementary characters", () => {
  assert.equal(core.headlinePreview("字".repeat(79) + "🚀" + "a".repeat(200)), "字".repeat(79) + "🚀…");
  assert.equal(core.headlinePreview("🚀".repeat(100)), "🚀".repeat(100));
});

test("snapshot freshness uses the reader clock and warns after six hours", () => {
  assert.deepEqual(core.snapshotFreshness("2026-07-31T11:00:00Z", now), { stale: false, ageHours: 1 });
  assert.equal(core.snapshotFreshness("2026-07-31T06:00:00Z", now).stale, false);
  assert.equal(core.snapshotFreshness("2026-07-31T05:59:59Z", now).stale, true);
  assert.equal(core.snapshotFreshness("2026-07-01T00:00:00Z", now).stale, true);
});

test("invalid and future snapshot dates cannot appear healthy", () => {
  for (const date of [null, "", "invalid", "2026-08-01T00:00:00Z"]) {
    assert.deepEqual(core.snapshotFreshness(date, now), { stale: true, ageHours: null });
  }
});

function item(overrides = {}) {
  return {
    site_id: "official_ai",
    site_name: "Official AI",
    source: "OpenAI",
    title: "A real update",
    url: "https://example.com/update",
    published_at: "2026-07-31T11:00:00Z",
    ai_relevance_score: 0.9,
    ...overrides,
  };
}

test("safeHttpUrl accepts only http and https", () => {
  assert.equal(core.safeHttpUrl("https://example.com/a"), "https://example.com/a");
  assert.equal(core.safeHttpUrl("http://example.com/a"), "http://example.com/a");
  assert.equal(core.safeHttpUrl("javascript:alert(1)"), "");
  assert.equal(core.safeHttpUrl("data:text/html,hi"), "");
  assert.equal(core.safeHttpUrl("not a url"), "");
});

test("project timestamps retain the difference between updates and publication", () => {
  assert.equal(core.activityDate({ site_id: "producthunt", recency_basis: "updated_at",
    published_at: "2026-09-01T00:00:00Z", updated_at: "2026-10-16T05:00:00Z" }), "2026-10-16T05:00:00Z");
  assert.equal(core.activityDate({ site_id: "github_trending", published_at: null,
    observed_at: "2026-10-16T05:00:00Z" }), "2026-10-16T05:00:00Z");
});

test("briefing selection is deterministic, fresh, and source-diverse", () => {
  const items = [
    item({ url: "https://a.example/1", site_id: "official_ai", ai_relevance_score: 0.95 }),
    item({ url: "https://a.example/2", site_id: "official_ai", ai_relevance_score: 0.94 }),
    item({ url: "https://b.example/1", site_id: "followbuilders", ai_relevance_score: 0.9 }),
    item({ url: "https://c.example/1", site_id: "aibreakfast", ai_relevance_score: 0.85 }),
  ];
  const first = core.selectBriefingItems(items, 3, now);
  const second = core.selectBriefingItems(items, 3, now);
  assert.deepEqual(first.map(core.itemIdentity), second.map(core.itemIdentity));
  assert.equal(new Set(first.map((entry) => entry.site_id)).size, 3);
});

test("briefing ignores unsafe and duplicate URLs", () => {
  const duplicate = item({ url: "https://example.com/update" });
  const unsafe = item({ url: "javascript:alert(1)", title: "Unsafe" });
  const selected = core.selectBriefingItems([duplicate, duplicate, unsafe], 3, now);
  assert.equal(selected.length, 1);
});

test("surprise avoids the previous story when possible", () => {
  const first = item({ url: "https://example.com/first" });
  const second = item({ url: "https://example.com/second" });
  const picked = core.pickSurprise([first, second], core.itemIdentity(first), 0);
  assert.equal(core.itemIdentity(picked), core.itemIdentity(second));
});

test("saved-entry parsing recovers from corrupt storage and sanitizes notes", () => {
  assert.deepEqual(core.parseSavedEntries("{broken"), []);
  const parsed = core.parseSavedEntries(
    JSON.stringify([
      {
        url: "https://example.com/saved",
        title: " Saved story ",
        siteName: " Site ",
        takeaway: "  one   useful   thought  ",
        savedAt: now,
      },
      { url: "javascript:alert(1)", title: "Unsafe" },
    ])
  );
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].takeaway, "one useful thought");
});

test("progress counts only entries with a takeaway", () => {
  const progress = core.dailyProgress([
    { takeaway: "learned" },
    { takeaway: "" },
    { takeaway: "another" },
  ]);
  assert.deepEqual(progress, { learned: 2, target: 3, complete: false });
});
