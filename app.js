const topics = [
  {
    name: "Air Fryer & Ninja Kitchen Deals",
    aliases: ["home & kitchen", "kitchen", "appliance", "appliances"],
    keywords: ["air fryer", "air fryers", "ninja", "ninja slushi", "slushi", "ice maker", "cookware", "blender", "toaster", "lunch box", "coffee"],
    noteKeywords: ["air fryer", "ninja", "ice maker", "cookware", "kitchen"],
    fit: 12
  },
  {
    name: "Summer Cooling: Fans & Portable AC",
    aliases: ["summer cooling", "cooling"],
    keywords: ["fan", "portable fan", "neck fan", "air conditioner", "portable ac", "ventilador", "cooler", "ice maker"],
    noteKeywords: ["fan", "air conditioner", "cooling", "portable ac", "neck fan"],
    fit: 11
  },
  {
    name: "Pool & Backyard Water Fun",
    aliases: ["summer outdoor", "outdoor", "4th of july party prep", "party prep"],
    keywords: ["pool", "swimming", "paddle board", "sprinkler", "water slide", "goggles"],
    noteKeywords: ["pool", "paddle board", "swimming", "water"],
    fit: 11
  },
  {
    name: "Back to School Tech & Study Essentials",
    aliases: ["back to school", "school"],
    keywords: ["backpack", "school", "stationery", "laptop", "ipad", "desk", "pc", "keyboard", "monitor", "earbuds", "airpods", "headphones"],
    noteKeywords: ["back to school", "school supplies", "backpacks", "stationery", "electronics"],
    seasonalBoostMonths: [7, 8],
    fit: 10
  },
  {
    name: "Home Organization & Small Space Refresh",
    aliases: ["household stockup", "home & kitchen", "home"],
    keywords: ["organizer", "storage", "vanity", "dresser", "sofa", "couch", "trash can", "shower head", "desk", "shelf", "cabinet"],
    noteKeywords: ["organizer", "storage", "vanity", "trash can", "sofa", "couch"],
    fit: 10
  },
  {
    name: "K-Beauty & Summer Skincare",
    aliases: ["summer beauty", "beauty"],
    keywords: ["biodance", "medicube", "anua", "celimax", "makeup", "perfume", "skincare", "sunscreen", "beauty", "toner", "serum"],
    noteKeywords: ["beauty", "skincare", "makeup", "sunscreen"],
    fit: 10
  },
  {
    name: "Outdoor Power: Solar Lights & E-Bikes",
    aliases: ["summer outdoor", "outdoor", "solar"],
    keywords: ["solar lights", "solar", "e bike", "electric bike", "ebike", "electric scooter", "camping", "fishing", "patio", "garden", "bug zapper"],
    noteKeywords: ["solar", "e-bike", "electric bike", "scooter", "camping", "patio", "garden"],
    fit: 9
  },
  {
    name: "Baby & Kids Deals",
    aliases: ["baby", "kids", "toys"],
    keywords: ["baby", "diaper", "toys", "toy", "lego", "squishy", "kids", "toddler", "stroller"],
    noteKeywords: ["baby", "toys", "little ones", "kids"],
    fit: 8
  },
  {
    name: "Summer Fashion & Shoes",
    aliases: ["summer fashion picks", "fashion"],
    keywords: ["shoes", "nike", "adidas", "dress", "crocs", "new balance", "sandals", "underwear", "leggings", "bra"],
    noteKeywords: ["fashion", "shoes", "sandals", "clothing"],
    fit: 8
  },
  {
    name: "Gaming & Entertainment Deals",
    aliases: ["gaming"],
    keywords: ["ps5", "xbox", "gaming pc", "gaming", "tv", "controller", "headset"],
    noteKeywords: ["gaming", "game on", "ps5", "xbox"],
    fit: 8
  }
];

let lastReport = "";

const byId = id => document.getElementById(id);
const clean = value => String(value ?? "").trim();
const normalize = value => clean(value).toLowerCase();

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    const next = input[i + 1];
    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i++;
      row.push(cell);
      if (row.some(v => clean(v) !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some(v => clean(v) !== "")) rows.push(row);
  if (rows.length === 0) return [];
  const headers = rows[0].map(h => clean(h));
  return rows.slice(1).map(values => {
    const record = {};
    headers.forEach((header, index) => {
      record[header] = values[index] ?? "";
    });
    return record;
  });
}

function numberValue(value) {
  const text = clean(value).replace(/[$,%]/g, "");
  if (text === "" || text === "-") return 0;
  const n = Number(text);
  return Number.isFinite(n) ? n : 0;
}

function splitTopics(text) {
  return normalize(text)
    .split(/\n|,/)
    .map(item => item.trim())
    .filter(Boolean);
}

function topicMatchesText(topic, text) {
  const value = normalize(text);
  return [topic.name, ...topic.aliases].some(alias => value.includes(normalize(alias)));
}

function keywordMatches(topic, text) {
  const value = normalize(text);
  return topic.keywords.some(keyword => value.includes(keyword));
}

function marketMatches(topic, text) {
  const value = normalize(text);
  return topic.noteKeywords.some(keyword => value.includes(keyword));
}

async function readFile(file) {
  if (!file) return "";
  return file.text();
}

async function readCsvFile(file) {
  const text = await readFile(file);
  return parseCsv(text);
}

function buildSearchSignals(currentRows, previousRows) {
  const previousByQuery = new Map();
  previousRows.forEach((row, index) => {
    previousByQuery.set(normalize(row.search_query), { row, rank: index + 1 });
  });

  const merged = currentRows.map((row, index) => {
    const query = normalize(row.search_query);
    const previous = previousByQuery.get(query);
    const rank = index + 1;
    const previousRank = previous ? previous.rank : null;
    return {
      query: clean(row.search_query),
      rank,
      previousRank,
      rankDelta: previousRank ? previousRank - rank : 0,
      searchCount: numberValue(row.search_count),
      uv: numberValue(row.search_uv_count)
    };
  });

  return topics.map(topic => {
    const matches = merged.filter(item => keywordMatches(topic, item.query));
    const top80 = matches.filter(item => item.rank <= 80);
    const top20 = matches.filter(item => item.rank <= 20);
    const bestRank = matches.reduce((best, item) => Math.min(best, item.rank), Infinity);
    const positiveRisers = top80.filter(item => item.rankDelta > 0).sort((a, b) => b.rankDelta - a.rankDelta);
    const score =
      top20.length * 16 +
      top80.length * 6 +
      positiveRisers.reduce((sum, item) => sum + Math.min(item.rankDelta, 180) / 8, 0) +
      top80.reduce((sum, item) => sum + Math.min(item.searchCount, 1200) / 180, 0) +
      (Number.isFinite(bestRank) ? Math.max(0, 30 - bestRank) : 0);

    return {
      topic: topic.name,
      searchScore: score,
      bestRank: Number.isFinite(bestRank) ? bestRank : null,
      topTerms: top20.sort((a, b) => a.rank - b.rank).slice(0, 6),
      risers: positiveRisers.slice(0, 5),
      searchCount: top80.reduce((sum, item) => sum + item.searchCount, 0)
    };
  });
}

function buildOrderSignals(orderRows) {
  return topics.map(topic => {
    const matches = orderRows.filter(row => keywordMatches(topic, `${row.Category} ${row["Product Title"]}`));
    const clicks = matches.reduce((sum, row) => sum + numberValue(row.Clicks), 0);
    const items = matches.reduce((sum, row) => sum + numberValue(row["Items Ordered"]), 0);
    const revenue = matches.reduce((sum, row) => sum + numberValue(row["Ordered Revenue"]), 0);
    const topProducts = matches
      .filter(row => clean(row["Product Title"]))
      .sort((a, b) => numberValue(b["Items Ordered"]) - numberValue(a["Items Ordered"]))
      .slice(0, 3)
      .map(row => clean(row["Product Title"]).slice(0, 92));

    return {
      topic: topic.name,
      orderScore: Math.min(items / 18, 40) + Math.min(revenue / 1200, 20) + Math.min(clicks / 500, 10),
      clicks,
      items,
      revenue,
      topProducts
    };
  });
}

function buildMarketSignals(kouponNotes, competitorNotes) {
  const combined = `${kouponNotes}\n${competitorNotes}`;
  return topics.map(topic => {
    const noteHits = topic.noteKeywords.filter(keyword => normalize(combined).includes(keyword));
    return {
      topic: topic.name,
      marketScore: noteHits.length * 8,
      noteHits
    };
  });
}

function buildRotationSignals(lastWeek, twoWeeks, older) {
  return topics.map(topic => {
    const last = lastWeek.some(item => topicMatchesText(topic, item));
    const recent = twoWeeks.some(item => topicMatchesText(topic, item));
    const olderHit = older.some(item => topicMatchesText(topic, item));
    let penalty = 0;
    let status = "eligible";
    let message = "No recent conflict found.";
    if (last) {
      penalty = 65;
      status = "blocked";
      message = "Used last week. Keep out of final 4 unless there is a hard seasonal reason.";
    } else if (recent) {
      penalty = 24;
      status = "watch";
      message = "Used two weeks ago. Use only if the data signal is strong.";
    } else if (olderHit) {
      penalty = 8;
      status = "soft";
      message = "Appeared in recent history, but not an immediate repeat.";
    }
    return { topic: topic.name, penalty, status, message };
  });
}

function combineSignals(search, orders, market, rotation) {
  const month = new Date().getMonth() + 1;
  return topics.map(topic => {
    const s = search.find(item => item.topic === topic.name);
    const o = orders.find(item => item.topic === topic.name);
    const m = market.find(item => item.topic === topic.name);
    const r = rotation.find(item => item.topic === topic.name);
    const seasonalScore = topic.seasonalBoostMonths?.includes(month) ? 12 : 0;
    const score = topic.fit + s.searchScore + o.orderScore + m.marketScore + seasonalScore - r.penalty;
    const evidence = [];
    if (s.topTerms.length) evidence.push(`Top search terms: ${s.topTerms.map(t => `${t.query} #${t.rank}`).join(", ")}.`);
    if (s.risers.length) evidence.push(`Risers: ${s.risers.map(t => `${t.query} ${t.previousRank}->${t.rank}`).join(", ")}.`);
    if (o.items > 0) evidence.push(`Orders: ${Math.round(o.items)} items, $${Math.round(o.revenue).toLocaleString()} revenue signal.`);
    if (o.topProducts.length) evidence.push(`Top order examples: ${o.topProducts.join("; ")}.`);
    if (m.noteHits.length) evidence.push(`Market notes matched: ${m.noteHits.join(", ")}.`);
    if (seasonalScore) evidence.push("Seasonal timing supports July/August ramp.");
    if (!evidence.length) evidence.push("Limited direct evidence this week.");

    return {
      name: topic.name,
      score,
      search: s,
      orders: o,
      market: m,
      rotation: r,
      evidence
    };
  }).sort((a, b) => b.score - a.score);
}

function pickFinalTopics(scored) {
  const final = [];
  const backups = [];
  scored.forEach(item => {
    if (final.length < 4 && item.rotation.status !== "blocked") {
      final.push(item);
    } else {
      backups.push(item);
    }
  });
  return { final, backups: backups.slice(0, 6) };
}

function renderMetrics(currentRows, previousRows, orderRows, scored) {
  byId("summary").innerHTML = [
    ["Current keywords", currentRows.length.toLocaleString()],
    ["Previous keywords", previousRows.length.toLocaleString()],
    ["Order rows", orderRows.length.toLocaleString()],
    ["Candidate topics", scored.length.toLocaleString()]
  ].map(([label, value]) => `<div class="metric"><strong>${value}</strong><span>${label}</span></div>`).join("");
}

function renderTopicList(elementId, items) {
  const container = byId(elementId);
  container.className = "topic-list";
  container.innerHTML = items.map((item, index) => {
    const riskClass = item.rotation.status === "blocked" ? "risk blocked" : "risk";
    return `
      <article class="topic-card">
        <header>
          <div>
            <h3>${index + 1}. ${item.name}</h3>
            <p>Score ${item.score.toFixed(1)}</p>
          </div>
          <div class="score">${Math.round(item.score)}</div>
        </header>
        <ul class="evidence">${item.evidence.slice(0, 5).map(line => `<li>${line}</li>`).join("")}</ul>
        <div class="${riskClass}">${item.rotation.message}</div>
      </article>
    `;
  }).join("");
}

function buildReport(final, backups) {
  const lines = [];
  lines.push("# Weekly Koupon Collection Topic Recommendations");
  lines.push("");
  lines.push("## Final 4");
  final.forEach((item, index) => {
    lines.push("");
    lines.push(`${index + 1}. ${item.name}`);
    lines.push(`   Score: ${item.score.toFixed(1)}`);
    item.evidence.slice(0, 5).forEach(evidence => lines.push(`   - ${evidence}`));
    lines.push(`   - Rotation: ${item.rotation.message}`);
  });
  lines.push("");
  lines.push("## Backups");
  backups.slice(0, 4).forEach((item, index) => {
    lines.push("");
    lines.push(`${index + 1}. ${item.name}`);
    lines.push(`   Score: ${item.score.toFixed(1)}`);
    item.evidence.slice(0, 3).forEach(evidence => lines.push(`   - ${evidence}`));
    lines.push(`   - Rotation: ${item.rotation.message}`);
  });
  lines.push("");
  lines.push("## Review Questions");
  lines.push("- Did any final topic run last week under a different name?");
  lines.push("- Should broad Home & Kitchen block narrow appliance topics this week?");
  lines.push("- Are there any brand/seller commitments that should override the score?");
  return lines.join("\n");
}

async function run() {
  const currentFile = byId("currentSearch").files[0];
  const previousFile = byId("previousSearch").files[0];
  const orderFiles = Array.from(byId("orderFiles").files);
  if (!currentFile || !previousFile) {
    byId("statusText").textContent = "Please upload both current and previous search reports.";
    return;
  }

  byId("statusText").textContent = "Reading files...";
  const currentRows = await readCsvFile(currentFile);
  const previousRows = await readCsvFile(previousFile);
  const orderSets = await Promise.all(orderFiles.map(readCsvFile));
  const orderRows = orderSets.flat();

  byId("statusText").textContent = "Scoring topics...";
  const search = buildSearchSignals(currentRows, previousRows);
  const orders = buildOrderSignals(orderRows);
  const market = buildMarketSignals(byId("kouponNotes").value, byId("competitorNotes").value);
  const rotation = buildRotationSignals(
    splitTopics(byId("lastWeekTopics").value),
    splitTopics(byId("twoWeeksTopics").value),
    splitTopics(byId("olderTopics").value)
  );
  const scored = combineSignals(search, orders, market, rotation);
  const { final, backups } = pickFinalTopics(scored);

  renderMetrics(currentRows, previousRows, orderRows, scored);
  renderTopicList("finalTopics", final);
  renderTopicList("backupTopics", backups);
  lastReport = buildReport(final, backups);
  byId("reportDraft").textContent = lastReport;
  byId("copyButton").disabled = false;
  byId("statusText").textContent = "Recommendations ready.";
}

byId("runButton").addEventListener("click", () => {
  run().catch(error => {
    byId("statusText").textContent = `Could not run: ${error.message}`;
  });
});

byId("copyButton").addEventListener("click", async () => {
  await navigator.clipboard.writeText(lastReport);
  byId("statusText").textContent = "Report copied.";
});
