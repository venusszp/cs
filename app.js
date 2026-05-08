const catalog = Array.isArray(window.CS2_CATALOG) ? window.CS2_CATALOG : [];
const meta = window.CS2_CATALOG_META || { counts: { total: catalog.length } };

const state = {
  query: "",
  filter: "all",
  limit: 60,
};

const searchInput = document.getElementById("searchInput");
const clearSearchButton = document.getElementById("clearSearch");
const quickExamples = document.getElementById("quickExamples");
const filterChips = document.getElementById("filterChips");
const resultsGrid = document.getElementById("resultsGrid");
const resultsTitle = document.getElementById("resultsTitle");
const resultsMeta = document.getElementById("resultsMeta");
const totalCount = document.getElementById("totalCount");
const visibleCount = document.getElementById("visibleCount");
const loadMoreButton = document.getElementById("loadMoreButton");

const quickQueries = [
  "голосовой чат для всех",
  "выдать нож",
  "урон по своим",
  "бессмертие",
  "создать сервер",
  "noclip",
  "убрать ботов",
  "показать fps",
  "радар",
];

const filters = [
  { id: "all", label: "Все" },
  { id: "guide", label: "Гайды" },
  { id: "command", label: "Команды" },
  { id: "convar", label: "Convars" },
  { id: "Server & Match", label: "Сервер" },
  { id: "Practice & Debug", label: "Практика" },
  { id: "Bots", label: "Боты" },
  { id: "HUD & View", label: "HUD и вид" },
  { id: "Network & Performance", label: "FPS и сеть" },
  { id: "Audio & Voice", label: "Звук" },
  { id: "Demo & Spectator", label: "Демо" },
];

const queryAliases = {
  голосовой: [
    "voice",
    "voice_modenable",
    "sv_alltalk",
    "sv_full_alltalk",
    "микрофон",
    "чат",
    "слышать",
  ],
  микрофон: ["voice", "voice_modenable", "голосовой"],
  нож: ["weapon_knife", "give", "knife", "mp_drop_knife_enable"],
  ножи: ["weapon_knife", "knife", "mp_t_default_melee", "mp_ct_default_melee", "custom knife"],
  бабочка: ["butterfly", "knife", "weapon_butterfly", "weapon_knife_butterfly", "mp_t_default_melee", "mp_ct_default_melee"],
  кастомные: ["custom", "default", "melee", "knife"],
  айди: ["id", "defindex", "subclass", "weapon_butterfly", "weapon_knife_butterfly"],
  id: ["defindex", "subclass", "weapon_butterfly", "weapon_knife_butterfly"],
  defindex: ["id", "subclass", "weapon_butterfly", "weapon_knife_butterfly"],
  alias: ["bind", "subclass_create", "give_butterfly"],
  bind: ["alias", "subclass_create", "give_butterfly"],
  защита: ["god", "buddha", "бессмертие", "урон"],
  бессмертие: ["god", "buddha", "урон не проходит", "неуязвимость"],
  урон: ["damage", "friendlyfire", "mp_friendlyfire", "god", "buddha"],
  своим: ["friendlyfire", "mp_friendlyfire", "союзники", "тиммейты"],
  сервер: ["sv_lan", "map", "mp_", "server"],
  боты: ["bot_", "bot_add", "bot_kick", "bot_stop"],
  ботов: ["bot_", "bot_add", "bot_kick", "bot_stop"],
  fps: ["cl_showfps", "fps_max", "performance"],
  радар: ["radar", "cl_radar", "hud"],
  рестарт: ["mp_restartgame", "restart", "round"],
  чат: ["voice", "say", "say_team", "alltalk"],
  уронпосипим: ["mp_friendlyfire"],
};

const stopWords = new Set([
  "как",
  "включить",
  "выключить",
  "сделать",
  "убрать",
  "дать",
  "выдать",
  "чтобы",
  "для",
  "в",
  "на",
  "и",
  "по",
  "не",
  "ли",
  "мне",
  "там",
]);

function normalize(text) {
  return (text || "")
    .toString()
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}_+. -]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function scoreItem(item, queryParts) {
  const { baseTerms, expandedTerms, phrase } = queryParts;

  if (!expandedTerms.length) {
    const typeBonus = item.type === "guide" ? 500 : item.type === "command" ? 250 : 120;
    return typeBonus - item.title.length * 0.02;
  }

  const haystack = normalize(
    [
      item.title,
      item.name,
      item.description,
      item.commandText,
      item.category,
      item.flags.join(" "),
      item.keywords.join(" "),
      item.requirements.join(" "),
      item.notes.join(" "),
    ].join(" "),
  );
  const name = normalize(item.name);
  const title = normalize(item.title);
  const keywords = normalize(item.keywords.join(" "));
  const category = normalize(item.category);

  let score = 0;
  let matchedBase = 0;
  let matchedExpanded = 0;

  for (const term of baseTerms) {
    if (term.length < 2) continue;

    let termMatched = false;
    if (name === term || title === term) {
      score += 180;
      termMatched = true;
    }
    if (name.includes(term)) {
      score += 120;
      termMatched = true;
    }
    if (title.includes(term)) {
      score += 100;
      termMatched = true;
    }
    if (keywords.includes(term)) {
      score += 70;
      termMatched = true;
    }
    if (category.includes(term)) {
      score += 40;
      termMatched = true;
    }
    if (haystack.includes(term)) {
      score += 20;
      termMatched = true;
    }

    if (termMatched) {
      matchedBase += 1;
    }
  }

  for (const term of expandedTerms) {
    if (baseTerms.includes(term) || term.length < 2) continue;

    let termMatched = false;
    if (name === term || title === term) {
      score += 60;
      termMatched = true;
    }
    if (name.includes(term)) {
      score += 35;
      termMatched = true;
    }
    if (title.includes(term)) {
      score += 28;
      termMatched = true;
    }
    if (keywords.includes(term)) {
      score += 18;
      termMatched = true;
    }
    if (haystack.includes(term)) {
      score += 8;
      termMatched = true;
    }

    if (termMatched) {
      matchedExpanded += 1;
    }
  }

  if (baseTerms.length && !matchedBase) return -1;
  if (phrase && (title.includes(phrase) || keywords.includes(phrase) || haystack.includes(phrase))) {
    score += 180;
  }
  score += (matchedBase / Math.max(baseTerms.length, 1)) * 220;
  score += (matchedExpanded / Math.max(expandedTerms.length, 1)) * 50;
  if (item.type === "guide") score += 35;
  return score;
}

function passesFilter(item) {
  if (state.filter === "all") return true;
  return item.type === state.filter || item.category === state.filter;
}

function getFilteredResults() {
  const queryParts = buildQueryTerms(state.query);

  return catalog
    .filter(passesFilter)
    .map((item) => ({ item, score: scoreItem(item, queryParts) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .map((entry) => entry.item);
}

function buildQueryTerms(query) {
  const baseTerms = normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .filter((term) => !stopWords.has(term));

  const expanded = new Set(baseTerms);

  for (const term of baseTerms) {
    const compact = term.replace(/\s+/g, "");
    if (queryAliases[term]) {
      queryAliases[term].forEach((alias) => expanded.add(normalize(alias)));
    }
    if (queryAliases[compact]) {
      queryAliases[compact].forEach((alias) => expanded.add(normalize(alias)));
    }

    for (const [aliasKey, aliasValues] of Object.entries(queryAliases)) {
      if (term.includes(aliasKey) || aliasKey.includes(term)) {
        expanded.add(aliasKey);
        aliasValues.forEach((alias) => expanded.add(normalize(alias)));
      }
    }

    if (term.endsWith("овой")) expanded.add(term.slice(0, -4));
    if (term.endsWith("ами") || term.endsWith("ями")) expanded.add(term.slice(0, -3));
    if (term.endsWith("ов") || term.endsWith("ев")) expanded.add(term.slice(0, -2));
  }

  const queryText = normalize(query);
  if (queryText.includes("голосов")) {
    ["voice", "voice_modenable", "sv_alltalk", "sv_full_alltalk"].forEach((term) => expanded.add(term));
  }
  if (queryText.includes("нож")) {
    ["knife", "weapon_knife", "give"].forEach((term) => expanded.add(term));
  }
  if (queryText.includes("бабоч")) {
    ["butterfly", "knife", "weapon_butterfly", "weapon_knife_butterfly", "mp_t_default_melee", "mp_ct_default_melee", "custom knife", "subclass_create", "515", "give_butterfly"].forEach((term) =>
      expanded.add(term),
    );
  }
  if (queryText.includes("кастомн") && queryText.includes("нож")) {
    ["mp_t_default_melee", "mp_ct_default_melee", "custom knife", "default melee"].forEach((term) =>
      expanded.add(term),
    );
  }
  if (queryText.includes("айди") || queryText.includes("defindex") || queryText.includes(" id ")) {
    ["subclass", "subclass_create", "515", "weapon_butterfly", "weapon_knife_butterfly", "mp_t_default_melee", "mp_ct_default_melee"].forEach((term) =>
      expanded.add(term),
    );
  }
  if (queryText.includes("alias") || queryText.includes("bind")) {
    ["alias", "bind", "subclass_create", "515", "give_butterfly"].forEach((term) =>
      expanded.add(term),
    );
  }
  if (queryText.includes("урон по своим") || (queryText.includes("урон") && queryText.includes("своим"))) {
    ["mp_friendlyfire", "friendlyfire"].forEach((term) => expanded.add(term));
  }
  if (queryText.includes("не проходит урон") || queryText.includes("не получать урон")) {
    ["god", "buddha", "бессмертие"].forEach((term) => expanded.add(term));
  }

  return {
    phrase: queryText,
    baseTerms,
    expandedTerms: Array.from(expanded).filter(Boolean),
  };
}

function makeBadge(label, className = "") {
  return `<span class="badge ${className}">${escapeHtml(label)}</span>`;
}

function renderExamples() {
  quickExamples.innerHTML = quickQueries
    .map(
      (query) =>
        `<button type="button" class="example-pill" data-query="${escapeHtml(query)}">${escapeHtml(query)}</button>`,
    )
    .join("");
}

function renderFilters() {
  filterChips.innerHTML = filters
    .map((filter) => {
      const active = state.filter === filter.id ? "active" : "";
      return `<button type="button" class="chip ${active}" data-filter="${escapeHtml(filter.id)}">${escapeHtml(filter.label)}</button>`;
    })
    .join("");
}

function renderCard(item) {
  const requirementBlock = item.requirements.length
    ? `
      <div class="list-block">
        <span class="result-meta-label">Требования</span>
        <div class="requirements">${item.requirements
          .map((line) => `<span>${escapeHtml(line)}</span>`)
          .join("")}</div>
      </div>
    `
    : "";

  const notesBlock = item.notes.length
    ? `
      <div class="list-block">
        <span class="result-meta-label">Заметки</span>
        <div class="notes">${item.notes.map((line) => `<span>${escapeHtml(line)}</span>`).join("")}</div>
      </div>
    `
    : "";

  const defaultValue =
    item.defaultValue && item.type === "convar"
      ? `<span class="badge">default: ${escapeHtml(item.defaultValue)}</span>`
      : "";

  return `
    <article class="result-card">
      <div class="result-top">
        <div>
          <div class="result-badges">
            ${makeBadge(item.type === "guide" ? "Guide" : item.type === "command" ? "Command" : "ConVar", item.type)}
            ${makeBadge(item.category)}
            ${defaultValue}
          </div>
          <h3 class="result-title">${escapeHtml(item.title)}</h3>
          <p class="result-subtitle">${escapeHtml(item.description || "Описание не указано в источнике.")}</p>
        </div>
      </div>

      <div class="command-box"><code>${escapeHtml(item.commandText)}</code></div>

      <div class="result-badges">
        ${item.flags.slice(0, 6).map((flag) => makeBadge(flag)).join("")}
      </div>

      ${requirementBlock}
      ${notesBlock}

      <div class="card-actions">
        <button type="button" class="copy-button" data-copy="${escapeHtml(item.commandText)}">Копировать</button>
        <span class="result-meta-label">Источник: ${escapeHtml(item.source)}</span>
      </div>
    </article>
  `;
}

function renderResults() {
  const results = getFilteredResults();
  const visible = results.slice(0, state.limit);

  totalCount.textContent = `${meta.counts.total || catalog.length}`;
  visibleCount.textContent = `${results.length}`;

  resultsTitle.textContent = state.query ? `Результаты по запросу: ${state.query}` : "Все записи";
  resultsMeta.textContent = `${results.length} совпадений. Сначала идут готовые решения, потом точные команды и convars.`;

  if (!results.length) {
    resultsGrid.innerHTML = `
      <div class="empty-state">
        <h3>Ничего не найдено</h3>
        <p>Попробуй запросы вроде <code>создать сервер</code>, <code>bot_kick</code>, <code>fps</code> или <code>прицел</code>.</p>
      </div>
    `;
    loadMoreButton.hidden = true;
    return;
  }

  resultsGrid.innerHTML = visible.map(renderCard).join("");
  loadMoreButton.hidden = visible.length >= results.length;
}

function refresh() {
  renderFilters();
  renderResults();
}

searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  state.limit = 60;
  renderResults();
});

clearSearchButton.addEventListener("click", () => {
  state.query = "";
  state.limit = 60;
  searchInput.value = "";
  renderResults();
  searchInput.focus();
});

quickExamples.addEventListener("click", (event) => {
  const button = event.target.closest("[data-query]");
  if (!button) return;
  state.query = button.dataset.query || "";
  state.limit = 60;
  searchInput.value = state.query;
  renderResults();
});

filterChips.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  state.filter = button.dataset.filter || "all";
  state.limit = 60;
  refresh();
});

loadMoreButton.addEventListener("click", () => {
  state.limit += 60;
  renderResults();
});

resultsGrid.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy]");
  if (!button) return;

  try {
    await navigator.clipboard.writeText(button.dataset.copy || "");
    button.classList.add("copied");
    button.textContent = "Скопировано";
    setTimeout(() => {
      button.classList.remove("copied");
      button.textContent = "Копировать";
    }, 1500);
  } catch {
    button.textContent = "Не удалось";
  }
});

renderExamples();
refresh();
