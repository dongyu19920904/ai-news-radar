(() => {
  "use strict";

  const core = window.AINewsRadarCore;
  if (!core) throw new Error("AI News Radar 核心模块未加载");

  const STORAGE_KEY = "ai-news-radar.takeaways.v1";
  const INITIAL_LIMIT = 80;
  const LOAD_STEP = 80;
  const PALETTE_LIMIT = 12;

  const state = {
    itemsAi: [],
    itemsAll: [],
    itemsAllRaw: [],
    statsAi: [],
    totalAi: 0,
    totalRaw: 0,
    totalAllMode: 0,
    allDedup: true,
    allDataLoaded: false,
    allDataUrl: "data/latest-24h-all.json",
    allDataPromise: null,
    siteFilter: "",
    query: "",
    mode: "ai",
    waytoagiMode: "today",
    waytoagiData: null,
    sourceStatus: null,
    generatedAt: null,
    briefingItems: [],
    savedEntries: [],
    currentStory: null,
    previousSurprise: "",
    visibleLimit: INITIAL_LIMIT,
    storageAvailable: true,
    paletteItems: [],
    paletteIndex: 0,
  };

  const byId = (id) => document.getElementById(id);
  const els = {
    advancedSummary: byId("advancedSummary"),
    advancedToggle: byId("advancedToggle"),
    allDedupeLabel: byId("allDedupeLabel"),
    allDedupeToggle: byId("allDedupeToggle"),
    allDedupeWrap: byId("allDedupeWrap"),
    briefingList: byId("briefingList"),
    briefingStatus: byId("briefingStatus"),
    coverageStrip: byId("coverageStrip"),
    freshnessNotice: byId("freshnessNotice"),
    heroRadarButton: byId("heroRadarButton"),
    heroSignalCount: byId("heroSignalCount"),
    issueDate: byId("issueDate"),
    itemTpl: byId("itemTpl"),
    listTitle: byId("listTitle"),
    loadMoreButton: byId("loadMoreButton"),
    modeAiBtn: byId("modeAiBtn"),
    modeAllBtn: byId("modeAllBtn"),
    modeHint: byId("modeHint"),
    navStatus: byId("navStatus"),
    newsList: byId("newsList"),
    paletteResults: byId("paletteResults"),
    paletteSearchInput: byId("paletteSearchInput"),
    radarButton: byId("radarButton"),
    radarCreature: byId("radarCreature"),
    radarStatus: byId("radarStatus"),
    removeTakeawayButton: byId("removeTakeawayButton"),
    resultCount: byId("resultCount"),
    saveTakeawayButton: byId("saveTakeawayButton"),
    savedList: byId("savedList"),
    searchDialog: byId("searchDialog"),
    searchDialogClose: byId("searchDialogClose"),
    searchInput: byId("searchInput"),
    searchTrigger: byId("searchTrigger"),
    sitePills: byId("sitePills"),
    siteSelect: byId("siteSelect"),
    sourceDetails: byId("sourceDetails"),
    sourceHealth: byId("sourceHealth"),
    stats: byId("stats"),
    storageNotice: byId("storageNotice"),
    storyDialog: byId("storyDialog"),
    storyDialogClose: byId("storyDialogClose"),
    storyDialogHint: byId("storyDialogHint"),
    storyDialogLink: byId("storyDialogLink"),
    storyDialogMeta: byId("storyDialogMeta"),
    storyDialogTitle: byId("storyDialogTitle"),
    takeawayHelper: byId("takeawayHelper"),
    takeawayInput: byId("takeawayInput"),
    takeawayProgress: byId("takeawayProgress"),
    updatedAt: byId("updatedAt"),
    waytoagi7dBtn: byId("waytoagi7dBtn"),
    waytoagiList: byId("waytoagiList"),
    waytoagiMeta: byId("waytoagiMeta"),
    waytoagiTodayBtn: byId("waytoagiTodayBtn"),
    waytoagiUpdatedAt: byId("waytoagiUpdatedAt"),
  };

  const SOURCE_KINDS = {
    official_ai: { label: "官方", tone: "official" },
    curated_media: { label: "AI 媒体", tone: "newsletter" },
    hackernews: { label: "开发者讨论", tone: "builders" },
    github_trending: { label: "开源项目", tone: "builders" },
    producthunt: { label: "新产品动态", tone: "blogs" },
    aibreakfast: { label: "日报", tone: "newsletter" },
    followbuilders: { label: "Builders/X", tone: "builders" },
    xapi: { label: "X API", tone: "builders" },
    bestblogs: { label: "博客", tone: "blogs" },
    aihubtoday: { label: "AI 站点", tone: "aihub" },
    aibase: { label: "AI 站点", tone: "aihub" },
  };

  const fmtNumber = (value) => new Intl.NumberFormat("zh-CN").format(Number(value) || 0);

  function fmtTime(value) {
    const date = new Date(value || "");
    if (Number.isNaN(date.getTime())) return "时间未知";
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  }

  function fmtDate(value) {
    const date = new Date(value?.length === 10 ? `${value}T00:00:00` : value || "");
    if (Number.isNaN(date.getTime())) return value || "未知日期";
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  }

  function itemTitle(item) {
    return (item?.title_zh || item?.title || item?.title_en || "未命名信号").trim();
  }

  function itemSubTitle(item) {
    const primary = itemTitle(item);
    const secondary = (item?.title_en || "").trim();
    return secondary && secondary !== primary ? secondary : "";
  }

  function renderHeadline(link, primary, secondary = "") {
    const heading = core.headlinePreview(primary);
    const subtitle = core.headlinePreview(secondary);
    const main = document.createElement("span");
    main.textContent = heading;
    link.replaceChildren(main);
    if (subtitle) {
      const sub = document.createElement("span");
      sub.className = "title-sub";
      sub.lang = "en";
      sub.textContent = subtitle;
      link.appendChild(sub);
    }
    if (heading === primary && subtitle === secondary) return;

    const details = document.createElement("details");
    details.className = "headline-full";
    const summary = document.createElement("summary");
    summary.textContent = "完整标题与附文";
    details.appendChild(summary);
    for (const [text, lang] of [[primary, ""], [secondary, "en"]]) {
      if (!text) continue;
      const paragraph = document.createElement("p");
      if (lang) paragraph.lang = lang;
      paragraph.textContent = text;
      details.appendChild(paragraph);
    }
    link.after(details);
  }

  function itemHaystack(item) {
    return [
      itemTitle(item),
      item?.title_en,
      item?.site_name,
      item?.source,
      item?.ai_label,
    ].filter(Boolean).join(" ").toLocaleLowerCase("zh-CN");
  }

  function sourceKind(siteId) {
    return SOURCE_KINDS[siteId] || { label: "来源", tone: "default" };
  }

  function randomValue() {
    if (!window.crypto?.getRandomValues) return Math.random();
    const value = new Uint32Array(1);
    window.crypto.getRandomValues(value);
    return value[0] / 4294967296;
  }

  function emptyNode(message, className = "empty") {
    const node = document.createElement("div");
    node.className = className;
    node.textContent = message;
    return node;
  }

  function safeLink(anchor, value) {
    const url = core.safeHttpUrl(value);
    if (url) {
      anchor.href = url;
      anchor.removeAttribute("aria-disabled");
      return true;
    }
    anchor.removeAttribute("href");
    anchor.setAttribute("aria-disabled", "true");
    return false;
  }

  function setPressed(button, active) {
    if (!button) return;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }

  function setIssueDate() {
    const now = new Date();
    const readable = new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "short",
    }).format(now);
    els.issueDate.textContent = `${readable} · AI SIGNALS`;
  }

  function readSavedEntries() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      state.savedEntries = core.parseSavedEntries(raw);
      state.storageAvailable = true;
    } catch {
      state.savedEntries = [];
      state.storageAvailable = false;
    }
  }

  function persistSavedEntries() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.savedEntries));
      state.storageAvailable = true;
    } catch {
      state.storageAvailable = false;
    }
    renderSaved();
  }

  function savedEntryFor(item) {
    const id = core.itemIdentity(item);
    return state.savedEntries.find((entry) => entry.id === id) || null;
  }

  function upsertSaved(item, takeaway = "") {
    const url = core.safeHttpUrl(item?.url);
    if (!url) return;
    const entry = {
      id: url,
      url,
      title: itemTitle(item),
      siteName: (item?.site_name || item?.source || "").slice(0, 120),
      takeaway: core.sanitizeTakeaway(takeaway),
      savedAt: Date.now(),
    };
    state.savedEntries = [entry, ...state.savedEntries.filter((saved) => saved.id !== entry.id)].slice(0, 50);
    persistSavedEntries();
  }

  function removeSaved(item) {
    const id = core.itemIdentity(item);
    state.savedEntries = state.savedEntries.filter((entry) => entry.id !== id);
    persistSavedEntries();
  }

  function renderSaved() {
    const progress = core.dailyProgress(state.savedEntries);
    els.takeawayProgress.textContent = `${progress.learned} / ${progress.target}`;
    els.takeawayProgress.classList.toggle("complete", progress.complete);
    els.storageNotice.hidden = state.storageAvailable;
    els.storageNotice.textContent = state.storageAvailable
      ? ""
      : "浏览器已阻止本地存储；本次内容关闭页面后不会保留。";

    els.savedList.replaceChildren();
    if (!state.savedEntries.length) {
      els.savedList.appendChild(emptyNode("还没有收藏。看到值得记住的内容，点“记一句”。", "saved-empty"));
      renderListSaveStates();
      return;
    }

    const fragment = document.createDocumentFragment();
    state.savedEntries.slice(0, 8).forEach((entry) => {
      const article = document.createElement("div");
      article.className = "saved-item";

      const copy = document.createElement("div");
      const meta = document.createElement("p");
      meta.className = "saved-item__meta";
      meta.textContent = entry.siteName || "已收藏";
      const link = document.createElement("a");
      link.className = "saved-item__title";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = entry.title;
      safeLink(link, entry.url);
      copy.append(meta, link);

      if (entry.takeaway) {
        const takeaway = document.createElement("p");
        takeaway.className = "saved-item__takeaway";
        takeaway.textContent = entry.takeaway;
        copy.appendChild(takeaway);
      }

      const remove = document.createElement("button");
      remove.className = "icon-button icon-button--small";
      remove.type = "button";
      remove.setAttribute("aria-label", `移除收藏：${entry.title}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        state.savedEntries = state.savedEntries.filter((saved) => saved.id !== entry.id);
        persistSavedEntries();
      });

      article.append(copy, remove);
      fragment.appendChild(article);
    });
    els.savedList.appendChild(fragment);
    renderListSaveStates();
  }

  function renderListSaveStates() {
    document.querySelectorAll("[data-story-id]").forEach((button) => {
      const saved = state.savedEntries.some((entry) => entry.id === button.dataset.storyId);
      button.classList.toggle("is-saved", saved);
      button.setAttribute("aria-pressed", String(saved));
      if (button.classList.contains("save-button")) {
        button.textContent = saved ? "已收藏" : "收藏";
      }
    });
    if (state.currentStory) updateStoryDialogState(state.currentStory);
  }

  function updateStoryDialogState(item) {
    const saved = savedEntryFor(item);
    els.removeTakeawayButton.hidden = !saved;
    els.saveTakeawayButton.textContent = saved ? "更新我的收获" : "收藏并保存";
  }

  function openStoryDialog(item, prompt = "读原文，再留下自己的判断。") {
    if (!item || !core.safeHttpUrl(item.url)) return;
    state.currentStory = item;
    const saved = savedEntryFor(item);
    els.storyDialogTitle.textContent = core.headlinePreview(itemTitle(item));
    els.storyDialogMeta.textContent = [item.site_name, item.source, itemTimeLabel(item)]
      .filter(Boolean)
      .join(" · ");
    els.storyDialogHint.textContent = prompt;
    els.takeawayInput.value = saved?.takeaway || "";
    safeLink(els.storyDialogLink, item.url);
    updateStoryDialogState(item);
    if (!els.storyDialog.open) els.storyDialog.showModal();
  }

  function closeOnBackdrop(dialog, event) {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const outside = (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
    if (outside) dialog.close();
  }

  function setStats(payload) {
    const cards = [
      ["AI 信号", fmtNumber(payload.total_items)],
      ["站点", fmtNumber(payload.site_count)],
      ["来源分组", fmtNumber(payload.source_count)],
      ["历史归档", fmtNumber(payload.archive_total)],
    ];
    els.stats.replaceChildren();
    cards.forEach(([label, value]) => {
      const card = document.createElement("div");
      card.className = "stat";
      const key = document.createElement("span");
      key.className = "k";
      key.textContent = label;
      const metric = document.createElement("strong");
      metric.className = "v";
      metric.textContent = value;
      card.append(key, metric);
      els.stats.appendChild(card);
    });
  }

  function siteRows() {
    return Array.isArray(state.sourceStatus?.sites) ? state.sourceStatus.sites : [];
  }

  function renderCoverageCard(label, value, meta, tone = "") {
    const card = document.createElement("article");
    card.className = `coverage-card ${tone}`.trim();
    const labelNode = document.createElement("span");
    labelNode.className = "coverage-label";
    labelNode.textContent = label;
    const valueNode = document.createElement("strong");
    valueNode.textContent = value;
    const metaNode = document.createElement("span");
    metaNode.className = "coverage-meta";
    metaNode.textContent = meta;
    card.append(labelNode, valueNode, metaNode);
    return card;
  }

  function renderCoverageStrip(errorMessage = "") {
    els.coverageStrip.replaceChildren();
    const rows = siteRows();
    const failed = Array.isArray(state.sourceStatus?.failed_sites) ? state.sourceStatus.failed_sites : [];
    const rss = state.sourceStatus?.rss_opml || {};
    const allCount = Number(state.sourceStatus?.items_before_topic_filter || state.totalAllMode || 0);
    const rawCount = Number(state.sourceStatus?.fetched_raw_items || state.totalRaw || allCount);
    const official = Number(rows.find((row) => row.site_id === "official_ai")?.item_count || 0);
    const okSites = Number(state.sourceStatus?.successful_sites || rows.filter((row) => row.ok).length);
    const freshness = core.snapshotFreshness(state.generatedAt);

    const cards = [
      ["源健康", freshness.stale ? "待更新" : (rows.length ? `${fmtNumber(okSites)}/${fmtNumber(rows.length)}` : "加载中"), freshness.stale ? "历史快照，不代表当前源状态" : (failed.length ? `${failed.length} 个失败源` : (errorMessage || "公开源状态")), freshness.stale || failed.length ? "warn" : "ok"],
      ["抓取信号", `${fmtNumber(rawCount)} 条`, "24 小时原始覆盖池", "signal"],
      ["AI 精选", `${fmtNumber(state.totalAi)} 条`, "规则筛选的强相关条目", "signal"],
      ["官方节点", `${fmtNumber(official)} 条`, "模型公司与开发者官方更新", "official"],
      ["RSS / OPML", rss.enabled ? `${fmtNumber(rss.ok_feeds || 0)}/${fmtNumber(rss.effective_feed_total || 0)}` : "可扩展", rss.enabled ? "自定义公开订阅已接入" : "默认不加载私有订阅", "private"],
      ["全量视图", `${fmtNumber(allCount)} 条`, "按需加载，默认去重", "aggregate"],
    ];
    cards.forEach((card) => els.coverageStrip.appendChild(renderCoverageCard(...card)));
  }

  function computeSiteStats(items) {
    const map = new Map();
    items.forEach((item) => {
      const id = item.site_id || "unknown";
      if (!map.has(id)) map.set(id, { site_id: id, site_name: item.site_name || id, count: 0, raw_count: 0 });
      const row = map.get(id);
      row.count += 1;
      row.raw_count += 1;
    });
    return [...map.values()].sort((a, b) => b.count - a.count || a.site_name.localeCompare(b.site_name, "zh-CN"));
  }

  function currentItems() {
    if (state.mode === "ai") return state.itemsAi;
    return state.allDedup ? state.itemsAll : state.itemsAllRaw;
  }

  function currentSiteStats() {
    return state.mode === "ai" ? state.statsAi : computeSiteStats(currentItems());
  }

  function getFilteredItems(queryOverride = null) {
    const query = (queryOverride === null ? state.query : queryOverride).trim().toLocaleLowerCase("zh-CN");
    return currentItems().filter((item) => {
      if (state.siteFilter && item.site_id !== state.siteFilter) return false;
      return !query || itemHaystack(item).includes(query);
    });
  }

  function renderAdvancedSummary() {
    const allCount = state.allDedup ? state.totalAllMode : state.totalRaw;
    const okSites = Number(state.sourceStatus?.successful_sites || siteRows().filter((row) => row.ok).length);
    const totalSites = siteRows().length;
    els.advancedSummary.textContent = core.snapshotFreshness(state.generatedAt).stale
      ? `历史快照 · 全量 ${fmtNumber(allCount)} 条`
      : totalSites
      ? `${okSites}/${totalSites} 源可用 · 全量 ${fmtNumber(allCount)} 条`
      : `全量 ${fmtNumber(allCount)} 条`;
  }

  function renderModeSwitch() {
    setPressed(els.modeAiBtn, state.mode === "ai");
    setPressed(els.modeAllBtn, state.mode === "all");
    els.allDedupeWrap.classList.toggle("show", state.mode === "all");
    els.allDedupeToggle.checked = state.allDedup;
    els.allDedupeLabel.textContent = state.allDedup ? "去重开" : "去重关";
    const count = state.mode === "ai" ? state.totalAi : (state.allDedup ? state.totalAllMode : state.totalRaw);
    els.listTitle.textContent = state.mode === "ai" ? "AI 信号流" : "全量更新";
    els.modeHint.textContent = state.mode === "ai"
      ? `AI 强相关 · ${fmtNumber(count)} 条`
      : `全量 · ${state.allDedup ? "去重开" : "去重关"} · ${fmtNumber(count)} 条`;
    renderAdvancedSummary();
  }

  function chooseSite(value) {
    state.siteFilter = value;
    state.visibleLimit = INITIAL_LIMIT;
    renderSiteFilters();
    renderList();
  }

  function renderSiteFilters() {
    const stats = currentSiteStats();
    const options = document.createDocumentFragment();
    const all = document.createElement("option");
    all.value = "";
    all.textContent = "全部站点";
    options.appendChild(all);
    stats.forEach((row) => {
      const option = document.createElement("option");
      option.value = row.site_id;
      option.textContent = `${row.site_name} (${fmtNumber(row.count)}/${fmtNumber(row.raw_count ?? row.count)})`;
      options.appendChild(option);
    });
    els.siteSelect.replaceChildren(options);
    if (!stats.some((row) => row.site_id === state.siteFilter)) state.siteFilter = "";
    els.siteSelect.value = state.siteFilter;

    const pills = document.createDocumentFragment();
    [{ site_id: "", site_name: "全部", count: currentItems().length }, ...stats].forEach((row) => {
      const button = document.createElement("button");
      button.className = "pill";
      button.type = "button";
      button.classList.toggle("active", state.siteFilter === row.site_id);
      button.setAttribute("aria-pressed", String(state.siteFilter === row.site_id));
      button.textContent = `${row.site_name} ${fmtNumber(row.count)}`;
      button.addEventListener("click", () => chooseSite(row.site_id));
      pills.appendChild(button);
    });
    els.sitePills.replaceChildren(pills);
  }

  function itemMeta(item) {
    return [item.site_name, item.source, itemTimeLabel(item)].filter(Boolean).join(" · ");
  }

  function itemTimeLabel(item) {
    const prefix = item.site_id === "github_trending" ? "收录于 "
      : item.site_id === "producthunt" && item.recency_basis === "updated_at" ? "更新于 " : "";
    return `${prefix}${fmtTime(core.activityDate(item))}`;
  }

  function bindStoryButton(button, item, prompt) {
    button.dataset.storyId = core.itemIdentity(item);
    button.addEventListener("click", () => openStoryDialog(item, prompt));
  }

  function renderItemNode(item) {
    const node = els.itemTpl.content.firstElementChild.cloneNode(true);
    const kind = sourceKind(item.site_id);
    node.querySelector(".site").textContent = item.site_name || "未知站点";
    const category = node.querySelector(".category");
    category.textContent = kind.label;
    category.classList.add(`kind-${kind.tone}`);
    node.querySelector(".source").textContent = item.source || "未分区";
    const time = node.querySelector(".time");
    const timeValue = core.activityDate(item);
    time.textContent = itemTimeLabel(item);
    if (timeValue) time.dateTime = timeValue;

    const title = node.querySelector(".title");
    renderHeadline(title, itemTitle(item), itemSubTitle(item));
    safeLink(title, item.url);

    const save = node.querySelector(".save-button");
    const note = node.querySelector(".note-button");
    bindStoryButton(save, item, "可以直接收藏，也可以先读原文再回来写下判断。");
    bindStoryButton(note, item, "写下一句话，把刷到的信息变成自己的收获。");
    return node;
  }

  function groupBy(items, keyFn) {
    const map = new Map();
    items.forEach((item) => {
      const key = keyFn(item);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "zh-CN"));
  }

  function renderSourceGroup(source, items) {
    const section = document.createElement("section");
    section.className = "source-group";
    const header = document.createElement("header");
    header.className = "source-group-head";
    const title = document.createElement("h3");
    title.textContent = source;
    const count = document.createElement("span");
    count.textContent = `${fmtNumber(items.length)} 条`;
    header.append(title, count);
    const list = document.createElement("div");
    list.className = "source-group-list";
    items.forEach((item) => list.appendChild(renderItemNode(item)));
    section.append(header, list);
    return section;
  }

  function renderList() {
    const filtered = getFilteredItems();
    const visible = filtered.slice(0, state.visibleLimit);
    els.resultCount.textContent = state.query
      ? `找到 ${fmtNumber(filtered.length)} 条`
      : `${fmtNumber(filtered.length)} 条`;
    els.newsList.replaceChildren();

    if (!filtered.length) {
      els.newsList.appendChild(emptyNode("没有匹配的信号。换个关键词，或清空站点筛选试试。"));
      els.loadMoreButton.hidden = true;
      return;
    }

    const fragment = document.createDocumentFragment();
    if (state.siteFilter) {
      groupBy(visible, (item) => item.source || "未分区")
        .forEach(([source, items]) => fragment.appendChild(renderSourceGroup(source, items)));
    } else {
      groupBy(visible, (item) => item.site_id || "unknown").forEach(([, siteItems]) => {
        const section = document.createElement("section");
        section.className = "site-group";
        const header = document.createElement("header");
        header.className = "site-group-head";
        const title = document.createElement("h3");
        title.textContent = siteItems[0]?.site_name || "未知站点";
        const count = document.createElement("span");
        count.textContent = `${fmtNumber(siteItems.length)} 条已显示`;
        header.append(title, count);
        const sources = document.createElement("div");
        sources.className = "site-group-list";
        groupBy(siteItems, (item) => item.source || "未分区")
          .forEach(([source, items]) => sources.appendChild(renderSourceGroup(source, items)));
        section.append(header, sources);
        fragment.appendChild(section);
      });
    }
    els.newsList.appendChild(fragment);
    els.loadMoreButton.hidden = visible.length >= filtered.length;
    els.loadMoreButton.textContent = `再看一些（还有 ${fmtNumber(filtered.length - visible.length)} 条）`;
    renderListSaveStates();
  }

  function renderBriefing() {
    const now = Date.parse(state.generatedAt || "") || Date.now();
    state.briefingItems = core.selectBriefingItems(state.itemsAi, 3, now);
    els.briefingList.replaceChildren();
    if (!state.briefingItems.length) {
      els.briefingList.appendChild(emptyNode("今天还没有可用的简报信号。", "briefing-empty"));
      els.briefingStatus.textContent = "暂无条目";
      return;
    }

    const fragment = document.createDocumentFragment();
    state.briefingItems.forEach((item, index) => {
      const article = document.createElement("article");
      article.className = "briefing-card";
      const number = document.createElement("span");
      number.className = "briefing-card__number";
      number.textContent = String(index + 1).padStart(2, "0");
      const copy = document.createElement("div");
      const meta = document.createElement("p");
      meta.className = "briefing-card__meta";
      meta.textContent = itemMeta(item);
      const title = document.createElement("a");
      title.className = "briefing-card__title";
      title.target = "_blank";
      title.rel = "noopener noreferrer";
      safeLink(title, item.url);
      const action = document.createElement("button");
      action.className = "note-button";
      action.type = "button";
      action.textContent = "读后记一句";
      bindStoryButton(action, item, `三分钟简报第 ${index + 1} 条：先读，再留下自己的判断。`);
      copy.append(meta, title, action);
      renderHeadline(title, itemTitle(item));
      article.append(number, copy);
      fragment.appendChild(article);
    });
    els.briefingList.appendChild(fragment);
    els.briefingStatus.textContent = "按新鲜度、相关度和来源多样性选取";
    renderListSaveStates();
  }

  function surprise() {
    const candidates = getFilteredItems();
    const item = core.pickSurprise(candidates, state.previousSurprise, randomValue());
    if (!item) {
      els.radarStatus.textContent = "当前筛选没有可扫描的链接。";
      return;
    }
    state.previousSurprise = core.itemIdentity(item);
    els.radarStatus.textContent = `捕捉到：${core.headlinePreview(itemTitle(item))}`;
    openStoryDialog(item, "这是雷达从当前结果中随机挑出的信号。决定权仍在你手里。");
  }

  function renderPalette(query = "") {
    state.paletteItems = getFilteredItems(query).filter((item) => core.safeHttpUrl(item.url)).slice(0, PALETTE_LIMIT);
    state.paletteIndex = Math.min(state.paletteIndex, Math.max(0, state.paletteItems.length - 1));
    els.paletteResults.replaceChildren();
    if (!state.paletteItems.length) {
      els.paletteResults.appendChild(emptyNode(query ? "没有匹配结果。" : "今天还没有可搜索的信号。", "palette-empty"));
      return;
    }
    const fragment = document.createDocumentFragment();
    state.paletteItems.forEach((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "palette-result";
      button.classList.toggle("active", index === state.paletteIndex);
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(index === state.paletteIndex));
      const title = document.createElement("strong");
      title.textContent = itemTitle(item);
      const meta = document.createElement("span");
      meta.textContent = itemMeta(item);
      button.append(title, meta);
      button.addEventListener("mouseenter", () => {
        state.paletteIndex = index;
        renderPalette(els.paletteSearchInput.value);
      });
      button.addEventListener("click", () => {
        els.searchDialog.close();
        openStoryDialog(item, "从搜索结果中找到的信号。");
      });
      fragment.appendChild(button);
    });
    els.paletteResults.appendChild(fragment);
  }

  function openPalette() {
    if (!els.searchDialog.open) els.searchDialog.showModal();
    els.paletteSearchInput.value = state.query;
    state.paletteIndex = 0;
    renderPalette(state.query);
    window.requestAnimationFrame(() => els.paletteSearchInput.focus());
  }

  function renderMetric(label, value, tone = "") {
    const metric = document.createElement("div");
    metric.className = `health-metric ${tone}`.trim();
    const key = document.createElement("span");
    key.className = "health-label";
    key.textContent = label;
    const result = document.createElement("strong");
    result.textContent = value;
    metric.append(key, result);
    return metric;
  }

  function issueList(title, items) {
    const wrap = document.createElement("div");
    wrap.className = "health-issue";
    const heading = document.createElement("h4");
    heading.textContent = title;
    const list = document.createElement("ul");
    items.slice(0, 6).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = typeof item === "string" ? item : (item.site_name || item.feed_url || item.error || "未知问题");
      list.appendChild(li);
    });
    wrap.append(heading, list);
    return wrap;
  }

  function renderSourceHealth(errorMessage = "") {
    els.sourceHealth.replaceChildren();
    const status = state.sourceStatus;
    if (!status) {
      els.sourceHealth.appendChild(emptyNode(errorMessage || "源状态未生成", "health-empty"));
      renderAdvancedSummary();
      return;
    }
    const sites = Array.isArray(status.sites) ? status.sites : [];
    const failedSites = Array.isArray(status.failed_sites) ? status.failed_sites : [];
    const zeroSites = Array.isArray(status.zero_item_sites) ? status.zero_item_sites : [];
    const rss = status.rss_opml || {};
    const failedFeeds = Array.isArray(rss.failed_feeds) ? rss.failed_feeds : [];
    const stale = core.snapshotFreshness(state.generatedAt).stale;
    if (stale) els.sourceHealth.appendChild(emptyNode("快照已过期或时间无效，以下是上次抓取状态，不代表当前状态。", "health-issue"));
    const grid = document.createElement("div");
    grid.className = "health-grid";
    grid.append(
      renderMetric("内置源", `${fmtNumber(status.successful_sites || 0)}/${fmtNumber(sites.length)}`, failedSites.length ? "warn" : "ok"),
      renderMetric("RSS", rss.enabled ? `${fmtNumber(rss.ok_feeds || 0)}/${fmtNumber(rss.effective_feed_total || 0)}` : "未启用"),
      renderMetric("失败", fmtNumber(failedSites.length + failedFeeds.length), failedSites.length || failedFeeds.length ? "bad" : "ok"),
      renderMetric("生成时间", fmtTime(status.generated_at))
    );
    els.sourceHealth.appendChild(grid);
    if (failedSites.length || zeroSites.length || failedFeeds.length) {
      const issues = document.createElement("div");
      issues.className = "health-issues";
      if (failedSites.length) issues.appendChild(issueList("失败站点", failedSites));
      if (zeroSites.length) issues.appendChild(issueList("零结果站点", zeroSites));
      if (failedFeeds.length) issues.appendChild(issueList("失败 RSS", failedFeeds));
      els.sourceHealth.appendChild(issues);
    } else if (!stale) {
      els.sourceHealth.appendChild(emptyNode("本轮公开源状态正常。", "health-ok"));
    }
    renderAdvancedSummary();
  }

  function waytoagiViews(data) {
    const updates7d = Array.isArray(data?.updates_7d) ? data.updates_7d : [];
    const latestDate = data?.latest_date || updates7d[0]?.date || null;
    const updatesToday = Array.isArray(data?.updates_today) && data.updates_today.length
      ? data.updates_today
      : updates7d.filter((item) => item.date === latestDate);
    return { updates7d, updatesToday, latestDate };
  }

  function renderWaytoagi(data) {
    const { updates7d, updatesToday, latestDate } = waytoagiViews(data);
    setPressed(els.waytoagiTodayBtn, state.waytoagiMode === "today");
    setPressed(els.waytoagi7dBtn, state.waytoagiMode === "7d");
    els.waytoagiUpdatedAt.textContent = `更新时间：${fmtTime(data.generated_at)}`;
    els.waytoagiMeta.replaceChildren();
    [
      ["主页面", data.root_url],
      ["历史更新页", data.history_url],
    ].forEach(([label, url]) => {
      const link = document.createElement("a");
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = label;
      safeLink(link, url);
      els.waytoagiMeta.appendChild(link);
    });
    const counts = document.createElement("span");
    counts.textContent = `最近更新日 ${latestDate || "--"} · ${fmtNumber(updatesToday.length)} 条 / 近 7 日 ${fmtNumber(updates7d.length)} 条`;
    els.waytoagiMeta.appendChild(counts);

    els.waytoagiList.replaceChildren();
    if (data.has_error) {
      els.waytoagiList.appendChild(emptyNode(data.error || "WaytoAGI 数据加载失败", "waytoagi-error"));
      return;
    }
    const updates = state.waytoagiMode === "today" ? updatesToday : updates7d;
    if (!updates.length) {
      els.waytoagiList.appendChild(emptyNode(
        state.waytoagiMode === "today" ? "最近更新日没有条目，可切换到近 7 日。" : (data.warning || "近 7 日没有条目"),
        "waytoagi-empty"
      ));
      return;
    }
    const fragment = document.createDocumentFragment();
    updates.forEach((update) => {
      const row = document.createElement("a");
      row.className = "waytoagi-item";
      row.target = "_blank";
      row.rel = "noopener noreferrer";
      safeLink(row, update.url);
      const date = document.createElement("span");
      date.className = "d";
      date.textContent = fmtDate(update.date);
      const title = document.createElement("span");
      title.className = "t";
      title.textContent = update.title || "未命名更新";
      row.append(date, title);
      fragment.appendChild(row);
    });
    els.waytoagiList.appendChild(fragment);
  }

  async function fetchJson(url, label) {
    const response = await fetch(`${url}?t=${Date.now()}`);
    if (!response.ok) throw new Error(`${label}加载失败（HTTP ${response.status}）`);
    return response.json();
  }

  function loadNewsData() {
    return fetchJson("./data/latest-24h.json", "新闻数据");
  }

  async function loadAllModeData() {
    if (state.allDataLoaded) return;
    if (!state.allDataPromise) {
      state.allDataPromise = fetchJson(`./${state.allDataUrl}`, "全量数据")
        .then((payload) => {
          state.itemsAllRaw = payload.items_all_raw || payload.items_all || state.itemsAi;
          state.itemsAll = payload.items_all || state.itemsAi;
          state.totalRaw = payload.total_items_raw || state.itemsAllRaw.length;
          state.totalAllMode = payload.total_items_all_mode || state.itemsAll.length;
          state.allDataLoaded = true;
        })
        .catch((error) => {
          state.allDataPromise = null;
          throw error;
        });
    }
    await state.allDataPromise;
  }

  function loadWaytoagiData() {
    return fetchJson("./data/waytoagi-7d.json", "WaytoAGI 数据");
  }

  function loadSourceStatusData() {
    return fetchJson("./data/source-status.json", "源状态");
  }

  function showNewsError(error) {
    els.updatedAt.textContent = "新闻数据加载失败";
    els.navStatus.textContent = "信号离线";
    els.heroSignalCount.textContent = "0";
    els.newsList.replaceChildren(emptyNode(error.message));
    els.briefingList.replaceChildren(emptyNode("数据暂不可用，请稍后刷新。", "briefing-empty"));
    renderCoverageStrip(error.message);
  }

  async function init() {
    setIssueDate();
    readSavedEntries();
    renderSaved();
    renderModeSwitch();

    const [newsResult, waytoagiResult, statusResult] = await Promise.allSettled([
      loadNewsData(),
      loadWaytoagiData(),
      loadSourceStatusData(),
    ]);

    if (newsResult.status === "fulfilled") {
      const payload = newsResult.value;
      state.itemsAi = payload.items_ai || payload.items || [];
      state.itemsAllRaw = payload.items_all_raw || payload.items_all || [];
      state.itemsAll = payload.items_all || [];
      state.statsAi = Array.isArray(payload.site_stats) ? payload.site_stats : computeSiteStats(state.itemsAi);
      state.totalAi = payload.total_items || state.itemsAi.length;
      state.totalRaw = payload.total_items_raw || state.itemsAllRaw.length;
      state.totalAllMode = payload.total_items_all_mode || state.itemsAll.length;
      state.allDataUrl = payload.all_mode_data_url || state.allDataUrl;
      state.allDataLoaded = Boolean(payload.items_all || payload.items_all_raw);
      state.generatedAt = payload.generated_at;

      setStats(payload);
      renderModeSwitch();
      renderSiteFilters();
      renderList();
      renderBriefing();
      renderCoverageStrip();
      els.heroSignalCount.textContent = fmtNumber(state.totalAi);
      renderFreshness();
      els.briefingStatus.textContent = state.briefingItems.length ? els.briefingStatus.textContent : "暂无条目";
    } else {
      showNewsError(newsResult.reason);
    }

    if (statusResult.status === "fulfilled") {
      state.sourceStatus = statusResult.value;
      renderSourceHealth();
      renderCoverageStrip();
    } else {
      renderSourceHealth(statusResult.reason.message);
      renderCoverageStrip(statusResult.reason.message);
    }

    if (waytoagiResult.status === "fulfilled") {
      state.waytoagiData = waytoagiResult.value;
      renderWaytoagi(state.waytoagiData);
    } else {
      els.waytoagiUpdatedAt.textContent = "加载失败";
      els.waytoagiList.replaceChildren(emptyNode(waytoagiResult.reason.message, "waytoagi-error"));
    }
  }

  function renderFreshness() {
    const freshness = core.snapshotFreshness(state.generatedAt);
    els.freshnessNotice.hidden = !freshness.stale;
    els.freshnessNotice.textContent = freshness.stale
      ? (freshness.ageHours === null ? "快照时间无效，不能确认数据是否最新。请刷新页面后重试。"
        : `数据已超过 6 小时未更新（约 ${Math.floor(freshness.ageHours)} 小时）。当前显示历史快照，请刷新页面或查看任务状态。`)
      : "";
    els.updatedAt.textContent = `${fmtTime(state.generatedAt)}${freshness.stale ? " · 已过期" : ""}`;
    els.navStatus.textContent = freshness.stale ? "历史快照 · 待更新" : `${fmtNumber(state.totalAi)} 条信号在线`;
  }

  // Local clock only: no extra fetches or background deployment triggers.
  window.setInterval(() => {
    if (!state.generatedAt) return;
    renderFreshness();
    renderCoverageStrip();
    renderSourceHealth();
  }, 60000);

  function debounce(callback, delay) {
    let timer = null;
    return (...args) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => callback(...args), delay);
    };
  }

  els.searchInput.addEventListener("input", debounce((event) => {
    state.query = event.target.value;
    state.visibleLimit = INITIAL_LIMIT;
    renderList();
  }, 220));

  els.siteSelect.addEventListener("change", (event) => chooseSite(event.target.value));

  els.modeAiBtn.addEventListener("click", () => {
    state.mode = "ai";
    state.visibleLimit = INITIAL_LIMIT;
    renderModeSwitch();
    renderSiteFilters();
    renderList();
  });

  els.modeAllBtn.addEventListener("click", async () => {
    state.mode = "all";
    state.visibleLimit = INITIAL_LIMIT;
    renderModeSwitch();
    els.newsList.replaceChildren(emptyNode("正在加载全量更新…"));
    try {
      await loadAllModeData();
      renderModeSwitch();
      renderSiteFilters();
      renderList();
    } catch (error) {
      els.newsList.replaceChildren(emptyNode(error.message));
    }
  });

  els.allDedupeToggle.addEventListener("change", (event) => {
    state.allDedup = Boolean(event.target.checked);
    state.visibleLimit = INITIAL_LIMIT;
    renderModeSwitch();
    renderSiteFilters();
    renderList();
  });

  els.loadMoreButton.addEventListener("click", () => {
    state.visibleLimit += LOAD_STEP;
    renderList();
  });

  els.advancedToggle.addEventListener("click", () => {
    els.sourceDetails.open = true;
    els.sourceDetails.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => els.sourceDetails.querySelector("summary")?.focus(), 350);
  });

  [els.radarButton, els.heroRadarButton, els.radarCreature].forEach((button) => {
    button.addEventListener("click", surprise);
  });

  els.saveTakeawayButton.addEventListener("click", () => {
    if (!state.currentStory) return;
    upsertSaved(state.currentStory, els.takeawayInput.value);
    els.takeawayHelper.textContent = state.storageAvailable
      ? "已保存在这台设备。"
      : "浏览器阻止了本地保存。";
    updateStoryDialogState(state.currentStory);
  });

  els.removeTakeawayButton.addEventListener("click", () => {
    if (!state.currentStory) return;
    removeSaved(state.currentStory);
    els.takeawayInput.value = "";
    els.takeawayHelper.textContent = "已移除。最多 180 字，只保存在本机。";
  });

  els.takeawayInput.addEventListener("input", () => {
    const length = [...els.takeawayInput.value].length;
    els.takeawayHelper.textContent = `${length} / ${core.MAX_TAKEAWAY_LENGTH} 字，只保存在本机。`;
  });

  els.storyDialogClose.addEventListener("click", () => els.storyDialog.close());
  els.storyDialog.addEventListener("click", (event) => closeOnBackdrop(els.storyDialog, event));
  els.storyDialog.addEventListener("close", () => {
    state.currentStory = null;
    els.takeawayHelper.textContent = "最多 180 字，只保存在本机。";
  });

  els.searchTrigger.addEventListener("click", openPalette);
  els.searchDialogClose.addEventListener("click", () => els.searchDialog.close());
  els.searchDialog.addEventListener("click", (event) => closeOnBackdrop(els.searchDialog, event));
  els.paletteSearchInput.addEventListener("input", (event) => {
    state.paletteIndex = 0;
    renderPalette(event.target.value);
  });
  els.paletteSearchInput.addEventListener("keydown", (event) => {
    if (!state.paletteItems.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      state.paletteIndex = (state.paletteIndex + 1) % state.paletteItems.length;
      renderPalette(event.currentTarget.value);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      state.paletteIndex = (state.paletteIndex - 1 + state.paletteItems.length) % state.paletteItems.length;
      renderPalette(event.currentTarget.value);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = state.paletteItems[state.paletteIndex];
      els.searchDialog.close();
      openStoryDialog(item, "从搜索结果中找到的信号。");
    }
  });

  window.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === "k") {
      event.preventDefault();
      openPalette();
    }
  });

  els.waytoagiTodayBtn.addEventListener("click", () => {
    state.waytoagiMode = "today";
    if (state.waytoagiData) renderWaytoagi(state.waytoagiData);
  });
  els.waytoagi7dBtn.addEventListener("click", () => {
    state.waytoagiMode = "7d";
    if (state.waytoagiData) renderWaytoagi(state.waytoagiData);
  });

  init();
})();
