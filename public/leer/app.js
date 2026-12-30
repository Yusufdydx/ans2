(function () {
  "use strict";

  const STORAGE_KEY = "leer_academy_progress_v1";
  const BASE_PATH = (window.LEER_BASE_PATH || ".").replace(/\/+$/, "");
  const appEl = document.getElementById("app");
  const printBtn = document.getElementById("btn-print-view");

  function resolveAsset(relPath) {
    if (!relPath) return "";
    if (/^https?:\/\//i.test(relPath)) return relPath;
    return BASE_PATH + "/" + String(relPath).replace(/^\.\//, "");
  }

  let catalogueCache = null;
  const courseCache = new Map();
  const voiceAuditCache = new Map();
  const voiceScenarioCache = new Map();
  const VOICE_SCENARIO_BY_LESSON = {
    "C03-L2": "VT-C03-L2-COLDCALL",
    "C04-L2": "VT-C04-L2-DISCOVERY",
    "C05-L2": "VT-C05-L2-OBJECTION-NEG",
    "C06-L2": "VT-C06-L2-PRESENTATION",
    "C06-L4": "VT-C06-L4-NEGOTIATION",
    "C09-L5": "VT-C09-L5-CAPSTONE",
    "C01-L2": "VT-C01-L2-VALUE",
    "C01-L3": "VT-C01-L3-COMMITTEE",
    "C02-L4": "VT-C02-L4-EXEC",
    "C03-L1": "VT-C03-L1-PLAN",
    "C04-L1": "VT-C04-L1-STRUCTURE",
    "C04-L4": "VT-C04-L4-QUALIFY",
    "C05-L1": "VT-C05-L1-UNSPOKEN",
    "C05-L3": "VT-C05-L3-FOLLOWUP",
    "C05-L4": "VT-C05-L4-MOMENTUM",
    "C05-L5": "VT-C05-L5-RECOVERY",
    "C06-L1": "VT-C06-L1-VALUE",
    "C06-L5": "VT-C06-L5-CLOSE",
    "C07-L5": "VT-C07-L5-ACCOUNT",
    "C08-L2": "VT-C08-L2-PARTNER"
  };

  const F2_PART1_LESSONS = new Set(["C01-L2", "C01-L3", "C02-L4", "C03-L1", "C04-L1", "C04-L4", "C05-L1"]);

  async function getVoiceScenarioForLesson(lessonId, tier) {
    const scenarioId = VOICE_SCENARIO_BY_LESSON[lessonId];
    if (!scenarioId) return null;
    const file = tier === "core_voice"
      ? "deliverable-f1-core-scenarios.json"
      : F2_PART1_LESSONS.has(lessonId)
        ? "deliverable-f2-supporting-part1.json"
        : "deliverable-f3-supporting-part2.json";
    try {
      let pack = voiceScenarioCache.get(file);
      if (!pack) {
        const res = await fetch(resolveAsset("voice-training/" + file));
        if (!res.ok) return null;
        pack = await res.json();
        voiceScenarioCache.set(file, pack);
      }
      return (pack.scenarios || []).find((s) => s.scenarioId === scenarioId) || null;
    } catch (_err) {
      return null;
    }
  }

  async function hydrateLessonVoicePanel(courseId, lessonNumber, targetEl) {
    if (!targetEl) return;
    const cid = String(courseId).padStart(2, "0");
    try {
      let audit = voiceAuditCache.get(cid);
      if (!audit) {
        const res = await fetch(resolveAsset("voice-training/course-" + cid + "-audit.json"));
        if (!res.ok) return;
        audit = await res.json();
        voiceAuditCache.set(cid, audit);
      }
      const entry = (audit.lessons || []).find((l) => Number(l.lessonNumber) === Number(lessonNumber));
      if (!entry || !entry.voicePlacement) return;
      const vp = entry.voicePlacement;
      const tier = vp.tier || "written_only";
      const scenarioId = VOICE_SCENARIO_BY_LESSON[entry.lessonId] || null;
      const scenario = scenarioId ? await getVoiceScenarioForLesson(entry.lessonId, tier) : null;

      const tierLabel = tier === "core_voice"
        ? "Required Voice Call"
        : tier === "supporting_voice"
          ? "Optional Voice Practice"
          : "Written Lesson Only";
      const tierCls = tier === "core_voice" ? "vt-tier-core" : tier === "supporting_voice" ? "vt-tier-supporting" : "vt-tier-written";
      const studioBase = resolveAsset("voice-training/index.html");
      const simHref = scenarioId ? studioBase + "?scenario=" + encodeURIComponent(scenarioId) + "#simulator" : null;
      const auditHref = studioBase + "?audit=" + encodeURIComponent(cid) + "#audits";
      const durationMin = scenario && scenario.learnerPublicBriefing && scenario.learnerPublicBriefing.targetDurationMinutes
        ? scenario.learnerPublicBriefing.targetDurationMinutes
        : null;
      const passPct = scenario && scenario.learnerPublicBriefing && scenario.learnerPublicBriefing.passmark
        ? scenario.learnerPublicBriefing.passmark
        : (entry.assessmentFramework && entry.assessmentFramework.overallPassmark ? entry.assessmentFramework.overallPassmark : null);
      const metaBits = [durationMin ? durationMin + " min call" : null, passPct ? "Passmark " + passPct + "%" : null].filter(Boolean).join(" · ");

      const rawTitle = (scenario && scenario.titleCategoryDirection && scenario.titleCategoryDirection.title)
        || (entry.proposedVoiceScenario && entry.proposedVoiceScenario.title)
        || "";
      const scenarioTitle = rawTitle
        ? '<p class="vt-lesson-scenario"><strong>Call scenario:</strong> ' + escapeHtml(rawTitle) + "</p>"
        : "";
      const description = scenario && scenario.learnerPublicBriefing && scenario.learnerPublicBriefing.objective
        ? scenario.learnerPublicBriefing.objective
        : tier === "written_only"
          ? "This lesson builds your thinking and written skills, so there is no live voice call needed here. Complete the reading and quiz above to move on."
          : "Practise handling this situation out loud in a realistic buyer call before moving to the next lesson.";
      const btnLabel = tier === "core_voice" ? "Start Voice Call" : "Practise This Call";

      targetEl.innerHTML =
        '<div class="vt-lesson-card">' +
        '<div class="vt-lesson-meta">' +
        '<span class="mono">' + escapeHtml(entry.lessonId) + "</span>" +
        '<span class="sep" aria-hidden="true">·</span>' +
        '<span class="' + tierCls + '">' + escapeHtml(tierLabel) + (vp.stars ? " " + escapeHtml(vp.stars) : "") + "</span>" +
        (metaBits ? '<span class="sep" aria-hidden="true">·</span><span>' + escapeHtml(metaBits) + "</span>" : "") +
        "</div>" +
        '<h3 class="vt-lesson-title">Voice Practice</h3>' +
        scenarioTitle +
        '<p class="vt-lesson-desc">' + escapeHtml(description) + "</p>" +
        '<div class="vt-lesson-actions">' +
        (simHref ? '<a class="btn-primary" href="' + escapeHtml(simHref) + '">' + escapeHtml(btnLabel) + "</a>" : "") +
        '<a class="btn-secondary" href="' + escapeHtml(auditHref) + '">View Course ' + escapeHtml(cid) + " Plan</a>" +
        "</div></div>";
      targetEl.hidden = false;
    } catch (_err) {
      targetEl.hidden = true;
    }
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { completed: {}, quizAnswers: {} };
    } catch (_err) {
      return { completed: {}, quizAnswers: {} };
    }
  }

  function saveProgress(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      // Ignore storage errors inside restricted contexts
    }
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseRoute() {
    const hash = window.location.hash.replace(/^#/, "") || "/";
    const parts = hash.split("/").filter(Boolean);
    if (parts.length === 0) return { view: "catalogue" };
    if (parts[0] === "certifications") {
      return { view: "certifications", certId: parts[1] || null };
    }
    if (parts[0] === "toolkit") {
      return { view: "toolkit", tab: parts[1] === "coach" ? "coach" : "field" };
    }
    if (parts[0] === "json-files") return { view: "json" };
    if (parts[0] === "course" && parts[1]) {
      const courseId = parts[1].padStart(2, "0");
      if (parts[2] === "resources") return { view: "resources", courseId };
      const lessonNum = parts[2] === "lesson" && parts[3] ? Number(parts[3]) : 1;
      return {
        view: "lesson",
        courseId,
        lessonNum: Number.isFinite(lessonNum) && lessonNum >= 1 ? lessonNum : 1,
      };
    }
    return { view: "catalogue" };
  }

  function updateNavHighlight(view, courseId) {
    document.querySelectorAll(".topnav a").forEach((link) => {
      const navKey = link.getAttribute("data-nav");
      const active =
        (view === "catalogue" && navKey === "catalogue") ||
        (view === "certifications" && navKey === "certifications") ||
        (view === "resources" && navKey === "resources") ||
        (view === "toolkit" && navKey === "toolkit") ||
        (view === "json" && navKey === "json");
      link.classList.toggle("is-active", active);
      if (navKey === "resources") {
        link.setAttribute("href", "#/course/" + (courseId || "01") + "/resources");
      }
    });
  }

  async function fetchJson(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Could not load " + url + " (status " + res.status + ")");
    }
    return res.json();
  }

  async function getCatalogue() {
    if (catalogueCache) return catalogueCache;
    catalogueCache = await fetchJson(resolveAsset("./courses/catalogue.json"));
    return catalogueCache;
  }

  async function getCourse(courseId, meta) {
    if (courseCache.has(courseId)) return courseCache.get(courseId);
    const data = await fetchJson(resolveAsset(meta.jsonFile));
    courseCache.set(courseId, data);
    return data;
  }

  function completedCountForCourse(progress, courseId) {
    const bucket = progress.completed[courseId] || {};
    return Object.keys(bucket).filter((k) => Boolean(bucket[k])).length;
  }

  function renderError(message) {
    const fileProtocolNote =
      window.location.protocol === "file:"
        ? '<p class="muted">Modern browsers block JSON fetching from local file paths. Open this folder with any static web server to browse all courses.</p>'
        : "";
    appEl.innerHTML =
      '<div class="state-box">' +
      '<h2 class="section-heading">Unable to load this page</h2>' +
      "<p>" + escapeHtml(message) + "</p>" +
      fileProtocolNote +
      '<p><a class="btn-secondary" href="#/">Return to Courses</a></p>' +
      "</div>";
  }

  /* -------------------------------------------------------------
     Pure-JSON SVG & HTML diagram builders (zero raw SVG in JSON!)
     ------------------------------------------------------------- */

  function buildHorizontalBarSvg(visual) {
    const items = visual.items || [];
    const maxVal = visual.maxValue || 100;
    const unit = visual.unit || "%";
    const rowH = 38;
    const topPad = 24;
    const maxLabelLen = items.reduce((m, it) => Math.max(m, String(it.label || "").length), 16);
    const maxDisplayLen = items.reduce((m, it) => Math.max(m, String(it.display || (it.value + unit)).length), 6);
    const labelW = Math.min(280, Math.max(200, Math.ceil(maxLabelLen * 6.8 + 20)));
    const rightPad = Math.max(76, Math.ceil(maxDisplayLen * 7.6 + 22));
    const barAreaW = 360;
    const svgW = labelW + barAreaW + rightPad;
    const height = topPad + items.length * rowH + 34;
    const colours = ["#1E3A8A", "#2A4C9F", "#3B5DB0", "#4C6FC1", "#14532D", "#8A3A18"];

    const ticks = [0, 0.25, 0.5, 0.75, 1]
      .map((frac) => {
        const x = labelW + frac * barAreaW;
        const val = Math.round(maxVal * frac);
        return (
          '<line x1="' + x + '" y1="' + topPad + '" x2="' + x + '" y2="' + (height - 32) + '" stroke="' + (frac === 0 || frac === 1 ? "#E5E0D8" : "#F0ECE4") + '" />' +
          '<text x="' + x + '" y="' + (height - 14) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" fill="#6B655D">' + val + escapeHtml(unit) + "</text>"
        );
      })
      .join("");

    const bars = items
      .map((item, idx) => {
        const y = topPad + idx * rowH + 8;
        const w = Math.max(4, Math.min(barAreaW, (item.value / maxVal) * barAreaW));
        const fill = item.tone === "forest" ? "#14532D" : item.tone === "rust" ? "#8A3A18" : colours[idx % colours.length];
        return (
          '<text x="' + (labelW - 14) + '" y="' + (y + 15) + '" text-anchor="end" font-family="DM Sans, sans-serif" font-size="12.5" fill="#1F1C19">' + escapeHtml(item.label) + "</text>" +
          '<rect x="' + labelW + '" y="' + y + '" width="' + w.toFixed(1) + '" height="22" rx="3" fill="' + fill + '" />' +
          '<text x="' + (labelW + w + 8).toFixed(1) + '" y="' + (y + 16) + '" font-family="IBM Plex Mono, monospace" font-size="12" fill="#1F1C19">' + escapeHtml(item.display || (item.value + unit)) + "</text>"
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 ' + svgW + " " + height + '" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Bar chart") + '">' +
      '<rect x="0" y="0" width="' + svgW + '" height="' + height + '" fill="#FFFFFF" />' +
      ticks + bars + "</svg>"
    );
  }

  function buildGroupedBarSvg(visual) {
    const groups = visual.groups || [];
    const maxVal = visual.maxValue || 100;
    const unit = visual.unit || "%";
    const seriesA = visual.seriesLabels ? visual.seriesLabels[0] : "Top Performers";
    const seriesB = visual.seriesLabels ? visual.seriesLabels[1] : "The Rest";
    const colourA = visual.colourA || "#1E3A8A";
    const colourB = visual.colourB || "#CFC7BA";
    const maxLabelLen = groups.reduce((m, g) => Math.max(m, String(g.label || "").length), 18);
    const maxValLen = groups.reduce(
      (m, g) => Math.max(m, String(g.aLabel || (g.a + unit)).length, String(g.bLabel || (g.b + unit)).length),
      8
    );
    const labelW = Math.min(280, Math.max(212, Math.ceil(maxLabelLen * 6.8 + 20)));
    const rightPad = Math.max(96, Math.ceil(maxValLen * 7.4 + 22));
    const barAreaW = 350;
    const svgW = labelW + barAreaW + rightPad;
    const rowH = 52;
    const topPad = 42;
    const height = topPad + groups.length * rowH + 34;

    const legend =
      '<g font-family="DM Sans, sans-serif" font-size="12" fill="#443F39">' +
      '<rect x="' + labelW + '" y="14" width="12" height="12" rx="2" fill="' + colourA + '" />' +
      '<text x="' + (labelW + 18) + '" y="24">' + escapeHtml(seriesA) + "</text>" +
      '<rect x="' + (labelW + 210) + '" y="14" width="12" height="12" rx="2" fill="' + colourB + '" />' +
      '<text x="' + (labelW + 228) + '" y="24">' + escapeHtml(seriesB) + "</text>" +
      "</g>";

    const ticks = [0, 0.25, 0.5, 0.75, 1]
      .map((frac) => {
        const x = labelW + frac * barAreaW;
        const val = maxVal === 5 ? (maxVal * frac).toFixed(1) : Math.round(maxVal * frac);
        return (
          '<line x1="' + x + '" y1="' + topPad + '" x2="' + x + '" y2="' + (height - 32) + '" stroke="' + (frac === 0 || frac === 1 ? "#E5E0D8" : "#F0ECE4") + '" />' +
          '<text x="' + x + '" y="' + (height - 14) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" fill="#6B655D">' + val + escapeHtml(unit) + "</text>"
        );
      })
      .join("");

    const rows = groups
      .map((g, idx) => {
        const y = topPad + idx * rowH + 10;
        const wA = Math.max(4, Math.min(barAreaW, (g.a / maxVal) * barAreaW));
        const wB = Math.max(4, Math.min(barAreaW, (g.b / maxVal) * barAreaW));
        return (
          '<text x="' + (labelW - 14) + '" y="' + (y + 20) + '" text-anchor="end" font-family="DM Sans, sans-serif" font-size="12.5" fill="#1F1C19">' + escapeHtml(g.label) + "</text>" +
          '<rect x="' + labelW + '" y="' + y + '" width="' + wA.toFixed(1) + '" height="16" rx="2" fill="' + colourA + '" />' +
          '<text x="' + (labelW + wA + 7).toFixed(1) + '" y="' + (y + 13) + '" font-family="IBM Plex Mono, monospace" font-size="11.5" fill="#1F1C19">' + escapeHtml(g.aLabel || (g.a + unit)) + "</text>" +
          '<rect x="' + labelW + '" y="' + (y + 19) + '" width="' + wB.toFixed(1) + '" height="16" rx="2" fill="' + colourB + '" />' +
          '<text x="' + (labelW + wB + 7).toFixed(1) + '" y="' + (y + 32) + '" font-family="IBM Plex Mono, monospace" font-size="11.5" fill="#443F39">' + escapeHtml(g.bLabel || (g.b + unit)) + "</text>"
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 ' + svgW + " " + height + '" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Comparison chart") + '">' +
      '<rect x="0" y="0" width="' + svgW + '" height="' + height + '" fill="#FFFFFF" />' +
      legend + ticks + rows + "</svg>"
    );
  }

  function buildVennSvg(visual) {
    const circles = visual.circles || [];
    const positions = [
      { cx: 245, cy: 145, fill: "#1E3A8A" },
      { cx: 435, cy: 145, fill: "#14532D" },
      { cx: 340, cy: 235, fill: "#8A3A18" },
    ];
    const items = circles
      .slice(0, 3)
      .map((c, i) => {
        const p = positions[i];
        const textX = i === 0 ? 186 : i === 1 ? 494 : 340;
        const textY = i === 2 ? 268 : 130;
        return (
          '<circle cx="' + p.cx + '" cy="' + p.cy + '" r="108" fill="' + p.fill + '" fill-opacity="0.14" stroke="' + p.fill + '" stroke-width="1.8" />' +
          '<text x="' + textX + '" y="' + textY + '" text-anchor="middle" font-family="Fraunces, serif" font-size="15" font-weight="600" fill="' + p.fill + '">' + escapeHtml(c.title) + "</text>" +
          '<text x="' + textX + '" y="' + (textY + 19) + '" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.2" fill="#443F39">' + escapeHtml(c.line1 || "") + "</text>" +
          '<text x="' + textX + '" y="' + (textY + 34) + '" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.2" fill="#443F39">' + escapeHtml(c.line2 || "") + "</text>"
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 680 365" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Relationship diagram") + '">' +
      '<rect x="0" y="0" width="680" height="365" fill="#FFFFFF" />' +
      items +
      '<circle cx="340" cy="176" r="44" fill="#FFFFFF" stroke="#CFC7BA" stroke-width="1.2" />' +
      '<text x="340" y="172" text-anchor="middle" font-family="Fraunces, serif" font-size="12.5" font-weight="600" fill="#1F1C19">' + escapeHtml(visual.centreTop || "Shared") + "</text>" +
      '<text x="340" y="188" text-anchor="middle" font-family="Fraunces, serif" font-size="12.5" font-weight="600" fill="#1F1C19">' + escapeHtml(visual.centreBottom || "Revenue") + "</text>" +
      "</svg>"
    );
  }

  function buildConcentricModelSvg(visual) {
    const core = visual.core || "Value";
    const env = visual.environment || ["Sales Training", "Sales Management and Coaching"];
    const outer = visual.outerRing || ["Productivity", "Influences", "Conversations", "Relationships"];
    const middle = visual.middleRing || "Account Management";
    const inner = visual.innerCycle || ["Prospecting", "Discover needs", "Solution crafting", "Presenting", "Negotiating", "Winning"];

    return (
      '<svg viewBox="0 0 640 468" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Concentric model") + '">' +
      '<rect x="0" y="0" width="640" height="468" fill="#FFFFFF" />' +
      '<g transform="translate(320,236)" font-family="DM Sans, sans-serif" text-anchor="middle">' +
      '<circle r="212" fill="none" stroke="#CFC7BA" stroke-width="1" stroke-dasharray="4 4" />' +
      '<circle r="186" fill="#1F2D4A" stroke="#FFFFFF" stroke-width="2" />' +
      '<circle r="149" fill="#3B5683" stroke="#FFFFFF" stroke-width="2" />' +
      '<circle r="115" fill="#7D96BC" stroke="#FFFFFF" stroke-width="2" />' +
      '<circle r="83" fill="#B8C8DF" stroke="#FFFFFF" stroke-width="2" />' +
      '<circle r="42" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="2" />' +
      '<text y="5" font-family="Fraunces, serif" font-size="15.5" font-weight="600" fill="#1F1C19">' + escapeHtml(core) + "</text>" +
      '<text y="-164" font-size="11.5" font-weight="600" fill="#FFFFFF">' + escapeHtml(outer[0]) + "</text>" +
      '<text y="172" font-size="11.5" font-weight="600" fill="#FFFFFF">' + escapeHtml(outer[2]) + "</text>" +
      '<text x="-167" y="4" font-size="11.2" font-weight="600" fill="#FFFFFF" transform="rotate(-90 -167 4)">' + escapeHtml(outer[3]) + "</text>" +
      '<text x="167" y="4" font-size="11.2" font-weight="600" fill="#FFFFFF" transform="rotate(90 167 4)">' + escapeHtml(outer[1]) + "</text>" +
      '<text y="-128" font-size="11.2" font-weight="600" fill="#FFFFFF">' + escapeHtml(middle) + "</text>" +
      '<text y="-95" font-size="10.5" font-weight="600" fill="#1F2D4A">' + escapeHtml(visual.innerTitle || "Opportunity Management") + "</text>" +
      '<text y="-58" font-size="10" font-weight="600" fill="#1F1C19">' + escapeHtml(inner[0]) + "</text>" +
      '<text x="56" y="-18" font-size="9.5" font-weight="600" fill="#1F1C19">' + escapeHtml(inner[1]) + "</text>" +
      '<text x="54" y="34" font-size="9.5" font-weight="600" fill="#1F1C19">' + escapeHtml(inner[2]) + "</text>" +
      '<text y="67" font-size="10" font-weight="600" fill="#1F1C19">' + escapeHtml(inner[3]) + "</text>" +
      '<text x="-56" y="34" font-size="9.5" font-weight="600" fill="#1F1C19">' + escapeHtml(inner[4]) + "</text>" +
      '<text x="-56" y="-18" font-size="10" font-weight="600" fill="#1F1C19">' + escapeHtml(inner[5]) + "</text>" +
      '<text y="-205" font-size="10.8" fill="#6B655D">' + escapeHtml(env[0]) + "</text>" +
      '<text y="220" font-size="10.8" fill="#6B655D">' + escapeHtml(env[1]) + "</text>" +
      '<text x="-226" y="4" font-size="10.5" fill="#6B655D" transform="rotate(-90 -226 4)">Sales Performance</text>' +
      '<text x="226" y="4" font-size="10.5" fill="#6B655D" transform="rotate(90 226 4)">Environment</text>' +
      "</g></svg>"
    );
  }

  function buildWheelModelSvg(visual) {
    const keys = visual.keys || [];
    const colours = ["#8A3A18", "#1E3A8A", "#14532D"];
    const paths = [
      "M 0,0 L 0,-152 A 152,152 0 0,1 131.6,76 Z",
      "M 0,0 L 131.6,76 A 152,152 0 0,1 -131.6,76 Z",
      "M 0,0 L -131.6,76 A 152,152 0 0,1 0,-152 Z",
    ];
    const wedgeLabels = [
      { x: 64, y: -76 },
      { x: 0, y: 112 },
      { x: -64, y: -76 },
    ];

    const wedges = keys
      .slice(0, 3)
      .map((k, idx) => {
        const wl = wedgeLabels[idx];
        const parts = (k.shortLabel || k.title).split("|");
        return (
          '<path d="' + paths[idx] + '" fill="' + colours[idx] + '" />' +
          '<text x="' + wl.x + '" y="' + wl.y + '" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="600" fill="#FFFFFF">' + escapeHtml(parts[0]) + "</text>" +
          (parts[1] ? '<text x="' + wl.x + '" y="' + (wl.y + 15) + '" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="600" fill="#FFFFFF">' + escapeHtml(parts[1]) + "</text>" : "")
        );
      })
      .join("");

    let listY = 48;
    const keyList = keys
      .map((k, idx) => {
        let block =
          '<text y="' + listY + '" font-weight="700" font-size="12.5" fill="' + colours[idx] + '">' + escapeHtml(k.title) + "</text>";
        listY += 20;
        (k.habits || []).forEach((h) => {
          block += '<text y="' + listY + '" font-size="12" fill="#1F1C19">' + escapeHtml(h) + "</text>";
          listY += 19;
        });
        listY += 18;
        return block;
      })
      .join("");

    return (
      '<svg viewBox="0 0 680 398" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Three key wheel diagram") + '">' +
      '<rect x="0" y="0" width="680" height="398" fill="#FFFFFF" />' +
      '<g transform="translate(210,198)">' +
      '<circle r="172" fill="#F3EFE7" stroke="#E5E0D8" />' +
      wedges +
      '<circle r="72" fill="#FFFFFF" stroke="#E5E0D8" stroke-width="1.5" />' +
      '<text y="-8" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" fill="#6B655D">' + escapeHtml(visual.centreTop || "The") + "</text>" +
      '<text y="11" text-anchor="middle" font-family="Fraunces, serif" font-size="15" font-weight="600" fill="#1F1C19">' + escapeHtml(visual.centreLine1 || "Productivity") + "</text>" +
      '<text y="28" text-anchor="middle" font-family="Fraunces, serif" font-size="15" font-weight="600" fill="#1F1C19">' + escapeHtml(visual.centreLine2 || "Code Model") + "</text>" +
      "</g>" +
      '<g transform="translate(418,0)" font-family="DM Sans, sans-serif">' +
      keyList +
      (visual.footnote ? '<line x1="0" y1="336" x2="232" y2="336" stroke="#E5E0D8" /><text y="356" font-size="11.2" fill="#6B655D">' + escapeHtml(visual.footnote) + "</text>" : "") +
      "</g></svg>"
    );
  }

  function buildLoopDiagramSvg(visual) {
    const nodes = visual.nodes || [];
    const xs = [18, 186, 354, 522];
    const fills = ["#F3EFE7", "#EEF2FB", "#F3EFE7", "#ECF5EF"];
    const strokes = ["#CFC7BA", "#1E3A8A", "#CFC7BA", "#14532D"];
    const titleColours = ["#1F1C19", "#1E3A8A", "#1F1C19", "#14532D"];

    const boxes = nodes
      .slice(0, 4)
      .map((n, i) => {
        const x = xs[i];
        const arrow = i < 3 ? '<line x1="' + (x + 142) + '" y1="76" x2="' + (xs[i + 1] - 4) + '" y2="76" stroke="#1E3A8A" stroke-width="1.8" marker-end="url(#loopArr)" />' : "";
        return (
          '<rect x="' + x + '" y="40" width="142" height="72" rx="6" fill="' + fills[i] + '" stroke="' + strokes[i] + '" />' +
          '<text x="' + (x + 71) + '" y="65" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="13" font-weight="600" fill="' + titleColours[i] + '">' + escapeHtml(n.title) + "</text>" +
          '<text x="' + (x + 71) + '" y="84" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" fill="#443F39">' + escapeHtml(n.detail || "") + "</text>" +
          '<text x="' + (x + 71) + '" y="99" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="10.2" fill="#6B655D">' + escapeHtml(n.note || "") + "</text>" +
          arrow
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 680 186" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Loop diagram") + '">' +
      '<rect x="0" y="0" width="680" height="186" fill="#FFFFFF" />' +
      '<defs><marker id="loopArr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#1E3A8A" /></marker>' +
      '<marker id="loopSoft" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#6B655D" /></marker></defs>' +
      boxes +
      '<path d="M 593,112 C 593,156 257,156 257,116" fill="none" stroke="#6B655D" stroke-width="1.3" stroke-dasharray="4 4" marker-end="url(#loopSoft)" />' +
      '<text x="425" y="166" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" fill="#6B655D">' + escapeHtml(visual.feedbackLabel || "Feedback loop") + "</text>" +
      "</svg>"
    );
  }

  function buildCurveCompareSvg(visual) {
    return (
      '<svg viewBox="0 0 680 206" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Activation curve comparison") + '">' +
      '<rect x="0" y="0" width="680" height="206" fill="#FFFFFF" />' +
      '<g transform="translate(36,22)" font-family="DM Sans, sans-serif">' +
      '<text x="135" y="12" text-anchor="middle" font-size="13" font-weight="600" fill="#8A3A18">' + escapeHtml(visual.leftTitle || "Without a catalyst") + "</text>" +
      '<line x1="26" y1="142" x2="265" y2="142" stroke="#CFC7BA" stroke-width="1.2" />' +
      '<line x1="26" y1="26" x2="26" y2="142" stroke="#CFC7BA" stroke-width="1.2" />' +
      '<path d="M 32,124 C 72,124 98,36 134,36 C 170,36 190,114 258,114" fill="none" stroke="#8A3A18" stroke-width="2.5" />' +
      '<text x="134" y="29" text-anchor="middle" font-size="10.5" fill="#8A3A18">' + escapeHtml(visual.leftPeak || "High effort to start") + "</text>" +
      '<text x="218" y="106" text-anchor="middle" font-size="10.5" fill="#6B655D">' + escapeHtml(visual.continueLabel || "Work continues") + "</text>" +
      '<text x="145" y="164" text-anchor="middle" font-size="11" fill="#6B655D">Progress</text>' +
      "</g>" +
      '<line x1="340" y1="24" x2="340" y2="180" stroke="#E5E0D8" />' +
      '<g transform="translate(372,22)" font-family="DM Sans, sans-serif">' +
      '<text x="135" y="12" text-anchor="middle" font-size="13" font-weight="600" fill="#14532D">' + escapeHtml(visual.rightTitle || "With a catalyst") + "</text>" +
      '<line x1="26" y1="142" x2="265" y2="142" stroke="#CFC7BA" stroke-width="1.2" />' +
      '<line x1="26" y1="26" x2="26" y2="142" stroke="#CFC7BA" stroke-width="1.2" />' +
      '<path d="M 32,124 C 72,124 98,82 134,82 C 170,82 190,114 258,114" fill="none" stroke="#14532D" stroke-width="2.5" />' +
      '<text x="134" y="73" text-anchor="middle" font-size="10.5" fill="#14532D">' + escapeHtml(visual.rightPeak || "Lower start barrier") + "</text>" +
      '<text x="218" y="106" text-anchor="middle" font-size="10.5" fill="#6B655D">' + escapeHtml(visual.continueLabel || "Work continues") + "</text>" +
      '<text x="145" y="164" text-anchor="middle" font-size="11" fill="#6B655D">Progress</text>' +
      "</g></svg>"
    );
  }

  function buildArchModelSvg(visual) {
    const items = (visual.items || []).slice(0, 9);
    const cx = 340;
    const cy = 278;
    const outerR = 216;
    const innerR = 96;
    const badgeR = 236;
    const count = items.length || 9;
    const step = Math.PI / count;
    const fills = ["#1A4D62", "#1E5B70", "#22687C", "#257587", "#216A78", "#1E5E6F", "#1B5265", "#19485C", "#163F53"];

    const wedges = items
      .map((item, i) => {
        const a0 = Math.PI - i * step;
        const a1 = Math.PI - (i + 1) * step;
        const aMid = (a0 + a1) / 2;

        const x0o = cx + outerR * Math.cos(a0);
        const y0o = cy - outerR * Math.sin(a0);
        const x1o = cx + outerR * Math.cos(a1);
        const y1o = cy - outerR * Math.sin(a1);
        const x1i = cx + innerR * Math.cos(a1);
        const y1i = cy - innerR * Math.sin(a1);
        const x0i = cx + innerR * Math.cos(a0);
        const y0i = cy - innerR * Math.sin(a0);

        const d =
          "M " + x0i.toFixed(1) + "," + y0i.toFixed(1) +
          " L " + x0o.toFixed(1) + "," + y0o.toFixed(1) +
          " A " + outerR + "," + outerR + " 0 0,1 " + x1o.toFixed(1) + "," + y1o.toFixed(1) +
          " L " + x1i.toFixed(1) + "," + y1i.toFixed(1) +
          " A " + innerR + "," + innerR + " 0 0,0 " + x0i.toFixed(1) + "," + y0i.toFixed(1) + " Z";

        const bx = cx + badgeR * Math.cos(aMid);
        const by = cy - badgeR * Math.sin(aMid);

        const tx = cx + 156 * Math.cos(aMid);
        const ty = cy - 156 * Math.sin(aMid);
        let deg = -(aMid * 180) / Math.PI;
        if (deg < -90) deg += 180;
        if (deg > 90) deg -= 180;

        return (
          '<path d="' + d + '" fill="' + fills[i % fills.length] + '" stroke="#FFFFFF" stroke-width="2" />' +
          '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" font-family="DM Sans, sans-serif" font-size="10.5" font-weight="600" fill="#FFFFFF" transform="rotate(' + deg.toFixed(1) + " " + tx.toFixed(1) + " " + ty.toFixed(1) + ')">' + escapeHtml(item.label) + "</text>" +
          '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="18" fill="#1E3A8A" stroke="#FFFFFF" stroke-width="2.5" />' +
          '<text x="' + bx.toFixed(1) + '" y="' + (by + 4).toFixed(1) + '" text-anchor="middle" font-family="Fraunces, serif" font-size="13.5" font-weight="600" fill="#FFFFFF">' + escapeHtml(item.code) + "</text>"
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 680 302" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Arch framework diagram") + '">' +
      '<rect x="0" y="0" width="680" height="302" fill="#FFFFFF" />' +
      wedges +
      '<text x="' + cx + '" y="' + (cy - 44) + '" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="600" fill="#1F1C19">' + escapeHtml(visual.centreLine1 || "Principles of") + "</text>" +
      '<text x="' + cx + '" y="' + (cy - 26) + '" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="600" fill="#1F1C19">' + escapeHtml(visual.centreLine2 || "Executive") + "</text>" +
      '<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" font-family="Fraunces, serif" font-size="14" font-weight="600" fill="#1E3A8A">' + escapeHtml(visual.centreLine3 || "Engagement") + "</text>" +
      '<line x1="90" y1="' + cy + '" x2="590" y2="' + cy + '" stroke="#E5E0D8" stroke-width="1.2" />' +
      "</svg>"
    );
  }

  function buildZoneRingsSvg(visual) {
    const inner = visual.inner || { title: "Comfort Zone", sub: "No fear", note: "Buyers resistant to change" };
    const middle = visual.middle || { title: "Learning Zone", sub: "Open curiosity", note: "Buyers most open to insight" };
    const outer = visual.outer || { title: "Paralysis Zone", sub: "Debilitating fear", note: "Buyers shut down everything" };
    const steps = visual.steps || ["Disrupt", "Reframe", "Direct"];
    const stepColours = ["#8A3A18", "#1E3A8A", "#14532D"];
    const stepBoxes = steps
      .slice(0, 3)
      .map((label, idx) => {
        const bx = 66 + idx * 144;
        return (
          '<rect x="' + bx + '" y="306" width="122" height="32" rx="4" fill="' + stepColours[idx % stepColours.length] + '" />' +
          '<text x="' + (bx + 61) + '" y="326" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="12" font-weight="600" fill="#FFFFFF">' + escapeHtml(label) + "</text>" +
          (idx < 2 ? '<line x1="' + (bx + 124) + '" y1="322" x2="' + (bx + 142) + '" y2="322" stroke="#6B655D" stroke-width="1.6" />' : "")
        );
      })
      .join("");

    return (
      '<svg viewBox="0 0 680 356" role="img" aria-label="' + escapeHtml(visual.ariaLabel || visual.title || "Zone diagram") + '">' +
      '<rect x="0" y="0" width="680" height="356" fill="#FFFFFF" />' +
      '<circle cx="240" cy="148" r="132" fill="#1F4E5F" stroke="#FFFFFF" stroke-width="2" />' +
      '<circle cx="240" cy="148" r="96" fill="#4D8A99" stroke="#FFFFFF" stroke-width="2" />' +
      '<circle cx="240" cy="148" r="60" fill="#CBE0E4" stroke="#FFFFFF" stroke-width="2" />' +
      '<text x="240" y="42" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.2" font-weight="700" fill="#FFFFFF">' + escapeHtml(outer.title) + "</text>" +
      '<text x="240" y="266" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="10.2" fill="#E6F2F4">' + escapeHtml(outer.sub) + "</text>" +
      '<text x="240" y="76" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">' + escapeHtml(middle.title) + "</text>" +
      '<text x="240" y="229" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="10" fill="#EEF6F8">' + escapeHtml(middle.sub) + "</text>" +
      '<text x="240" y="143" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11" font-weight="700" fill="#1F1C19">' + escapeHtml(inner.title) + "</text>" +
      '<text x="240" y="160" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="10" fill="#3C3731">' + escapeHtml(inner.sub) + "</text>" +
      '<line x1="340" y1="60" x2="424" y2="60" stroke="#8A3A18" stroke-width="1.5" />' +
      '<rect x="424" y="42" width="218" height="36" rx="4" fill="#FBF1EC" stroke="#8A3A18" stroke-width="1.2" />' +
      '<text x="533" y="64" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.2" font-weight="600" fill="#1F1C19">' + escapeHtml(outer.note) + "</text>" +
      '<line x1="322" y1="112" x2="424" y2="112" stroke="#14532D" stroke-width="1.5" />' +
      '<rect x="424" y="94" width="218" height="36" rx="4" fill="#EDF5F0" stroke="#14532D" stroke-width="1.2" />' +
      '<text x="533" y="116" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.2" font-weight="600" fill="#14532D">' + escapeHtml(middle.note) + "</text>" +
      '<line x1="296" y1="164" x2="424" y2="164" stroke="#1E3A8A" stroke-width="1.5" />' +
      '<rect x="424" y="146" width="218" height="36" rx="4" fill="#EEF2FA" stroke="#1E3A8A" stroke-width="1.2" />' +
      '<text x="533" y="168" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="11.2" font-weight="600" fill="#1E3A8A">' + escapeHtml(inner.note) + "</text>" +
      stepBoxes +
      '<text x="272" y="298" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="9.5" fill="#6B655D">Balance advocacy and inquiry throughout</text>' +
      "</svg>"
    );
  }

  function renderVisualBlock(visual) {
    if (!visual) return "";
    let inner = "";

    if (visual.type === "barChart") {
      inner = '<div class="figure-svg-wrap">' + buildHorizontalBarSvg(visual) + "</div>";
    } else if (visual.type === "groupedBarChart") {
      inner = '<div class="figure-svg-wrap">' + buildGroupedBarSvg(visual) + "</div>";
    } else if (visual.type === "vennDiagram") {
      inner = '<div class="figure-svg-wrap">' + buildVennSvg(visual) + "</div>";
    } else if (visual.type === "concentricModel") {
      inner = '<div class="figure-svg-wrap">' + buildConcentricModelSvg(visual) + "</div>";
    } else if (visual.type === "wheelModel") {
      inner = '<div class="figure-svg-wrap">' + buildWheelModelSvg(visual) + "</div>";
    } else if (visual.type === "loopDiagram") {
      inner = '<div class="figure-svg-wrap">' + buildLoopDiagramSvg(visual) + "</div>";
    } else if (visual.type === "curveCompare") {
      inner = '<div class="figure-svg-wrap">' + buildCurveCompareSvg(visual) + "</div>";
    } else if (visual.type === "archModel") {
      inner = '<div class="figure-svg-wrap">' + buildArchModelSvg(visual) + "</div>";
    } else if (visual.type === "zoneRings") {
      inner = '<div class="figure-svg-wrap">' + buildZoneRingsSvg(visual) + "</div>";
    } else if (visual.type === "table") {
      const headers = (visual.headers || []).map((h) => "<th>" + escapeHtml(h) + "</th>").join("");
      const rows = (visual.rows || [])
        .map((row) => {
          const cells = row
            .map((cell, idx) => {
              const cls = visual.numericColumns && visual.numericColumns.includes(idx) ? ' class="num"' : "";
              return "<td" + cls + ">" + escapeHtml(cell) + "</td>";
            })
            .join("");
          return "<tr>" + cells + "</tr>";
        })
        .join("");
      inner = '<div class="metrics-table-wrap"><table class="diagram-matrix"><thead><tr>' + headers + "</tr></thead><tbody>" + rows + "</tbody></table></div>";
    } else if (visual.type === "flow") {
      const steps = (visual.steps || [])
        .map(
          (step) =>
            '<div class="flow-step">' +
            '<div class="flow-step-num">' + escapeHtml(step.label) + "</div>" +
            "<strong>" + escapeHtml(step.title) + "</strong>" +
            "<span>" + escapeHtml(step.detail) + "</span>" +
            "</div>"
        )
        .join("");
      inner = '<div class="diagram-flow">' + steps + "</div>";
    } else if (visual.type === "balance") {
      const leftItems = (visual.left.items || []).map((i) => "<li>" + escapeHtml(i) + "</li>").join("");
      const rightItems = (visual.right.items || []).map((i) => "<li>" + escapeHtml(i) + "</li>").join("");
      inner =
        '<div class="balance-grid">' +
        '<div class="balance-side accent"><h5>' + escapeHtml(visual.left.title) + "</h5><ul>" + leftItems + "</ul></div>" +
        '<div class="balance-pivot">' + escapeHtml(visual.pivotLabel || "balanced with") + "</div>" +
        '<div class="balance-side forest"><h5>' + escapeHtml(visual.right.title) + "</h5><ul>" + rightItems + "</ul></div>" +
        "</div>";
    } else if (visual.type === "stakeholderMap") {
      const cards = (visual.roles || [])
        .map(
          (r) =>
            '<div class="stakeholder-card">' +
            '<div class="stakeholder-role">' + escapeHtml(r.role) + "</div>" +
            "<p><strong>Focus:</strong> " + escapeHtml(r.focus) + "</p>" +
            "<p><strong>Common worry:</strong> " + escapeHtml(r.worry) + "</p>" +
            "</div>"
        )
        .join("");
      inner = '<div class="stakeholder-grid">' + cards + "</div>";
    } else if (visual.type === "careerLadder") {
      const rungs = (visual.stages || [])
        .map(
          (st) =>
            '<div class="ladder-rung ' + (st.highlight ? "top" : "") + '">' +
            '<div class="ladder-stage">' + escapeHtml(st.role) + "<small>" + escapeHtml(st.level) + "</small></div>" +
            '<div class="ladder-focus">' + escapeHtml(st.focus) + "</div>" +
            '<div class="ladder-metric">' + escapeHtml(st.metrics) + "</div>" +
            "</div>"
        )
        .join("");
      inner = '<div class="ladder-stack">' + rungs + "</div>";
    } else if (visual.type === "shieldLayers") {
      const layers = (visual.layers || [])
        .map(
          (l) =>
            '<div class="shield-layer">' +
            '<div class="shield-num">' + escapeHtml(l.label) + "</div>" +
            "<strong>" + escapeHtml(l.title) + "</strong>" +
            "<span>" + escapeHtml(l.detail) + "</span>" +
            "</div>"
        )
        .join("");
      inner = '<div class="shield-grid">' + layers + "</div>";
    } else if (visual.type === "impactBoard") {
      const cols = (visual.columns || [])
        .map((col) => {
          const rows = (col.items || [])
            .map((item) => '<div class="impact-row"><span>' + escapeHtml(item.label) + "</span><strong>" + escapeHtml(item.value) + "</strong></div>")
            .join("");
          return '<div class="impact-col ' + (col.highlight ? "highlight" : "") + '"><h5>' + escapeHtml(col.title) + "</h5>" + rows + "</div>";
        })
        .join("");
      inner = '<div class="impact-board">' + cols + "</div>";
    } else if (visual.type === "triad") {
      const cards = (visual.cards || [])
        .map(
          (card) =>
            '<div class="triad-card">' +
            "<strong>" + escapeHtml(card.title) + "</strong>" +
            "<p>" + escapeHtml(card.description) + "</p>" +
            '<div class="triad-outcome">' + escapeHtml(card.missingResult) + "</div>" +
            "</div>"
        )
        .join("");
      inner = '<div class="triad-grid">' + cards + "</div>";
    }

    return (
      '<figure class="figure-card">' +
      (visual.title ? '<div class="figure-title">' + escapeHtml(visual.title) + "</div>" : "") +
      (visual.subtitle ? '<div class="figure-subtitle">' + escapeHtml(visual.subtitle) + "</div>" : "") +
      inner +
      (visual.caption ? '<figcaption class="figure-caption">' + escapeHtml(visual.caption) + "</figcaption>" : "") +
      "</figure>"
    );
  }

  function renderComparison(comp) {
    if (!comp) return "";
    const leftItems = (comp.left.items || []).map((i) => "<li>" + escapeHtml(i) + "</li>").join("");
    const rightItems = (comp.right.items || []).map((i) => "<li>" + escapeHtml(i) + "</li>").join("");
    return (
      '<div class="comparison-grid">' +
      '<div class="comparison-col"><h4>' + escapeHtml(comp.left.title) + "</h4><ul>" + leftItems + "</ul></div>" +
      '<div class="comparison-col"><h4>' + escapeHtml(comp.right.title) + "</h4><ul>" + rightItems + "</ul></div>" +
      "</div>"
    );
  }

  /* -------------------------------------------------------------
     Views
     ------------------------------------------------------------- */

  function renderCatalogue(catalogue) {
    const progress = loadProgress();
    const courseCards = catalogue.courses
      .map((course) => {
        const isReady = course.status === "ready";
        const done = completedCountForCourse(progress, course.courseId);
        const statusLabel = isReady ? '<span class="status-ready">Available now</span>' : "<span>Upcoming</span>";
        const actionHtml = isReady
          ? '<a class="btn-primary" href="#/course/' + escapeHtml(course.courseId) + '">Open course</a>'
          : '<span class="muted">Pending drop</span>';
        const progressText = isReady
          ? '<span class="progress-inline">' + done + " / " + course.lessonCount + " lessons completed</span>"
          : '<span class="progress-inline">' + course.lessonCount + " planned lessons</span>";
        return (
          '<article class="course-card ' + (isReady ? "is-ready" : "is-upcoming") + '">' +
          '<div class="course-meta">' + escapeHtml(course.courseNumber) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(course.certification) + '<span class="sep" aria-hidden="true">·</span>' + statusLabel + "</div>" +
          "<h3>" + escapeHtml(course.title) + "</h3>" +
          "<p>" + escapeHtml(course.description) + "</p>" +
          '<div class="course-card-foot">' + progressText + actionHtml + "</div>" +
          "</article>"
        );
      })
      .join("");

    const certCards = catalogue.certifications
      .map((cert) => {
        return (
          '<a class="cert-card cert-card-link" href="#/certifications/' + escapeHtml(cert.id) + '">' +
          '<div class="course-meta">' + escapeHtml(cert.level) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(cert.requiredCourses) + "</div>" +
          "<h3>" + escapeHtml(cert.title) + "</h3>" +
          "<p>" + escapeHtml(cert.summary) + "</p>" +
          '<div class="cert-link-foot"><span>Open certificate &amp; details</span><span aria-hidden="true">→</span></div>' +
          "</a>"
        );
      })
      .join("");

    appEl.innerHTML =
      '<section class="hero">' +
      '<p class="kicker">ANASORT LEER · Nine Courses · Forty Five Lessons · Four Certifications</p>' +
      "<h1>" + escapeHtml(catalogue.subtitle) + "</h1>" +
      "<p>" + escapeHtml(catalogue.programmeObjective) + "</p>" +
      '<div class="hero-actions">' +
      '<a class="btn-primary" href="#/course/01">Start Course 01</a>' +
      '<a class="btn-secondary" href="#/course/01/resources">View PDF Guides &amp; Metrics</a>' +
      "</div>" +
      "</section>" +
      '<section aria-labelledby="courses-heading">' +
      '<h2 id="courses-heading" class="section-heading">Programme Courses</h2>' +
      '<p class="section-sub">Every course is stored in its own clean JSON file with structured diagrams, quizzes, expected outcomes, and companion PDF guides.</p>' +
      '<div class="course-grid">' + courseCards + "</div>" +
      "</section>" +
      '<section aria-labelledby="certs-heading">' +
      '<h2 id="certs-heading" class="section-heading">Stackable Certifications</h2>' +
      '<p class="section-sub">Click any certification below to view its full credential details, competencies, included courses, and shareable sample certificate.</p>' +
      '<div class="cert-grid">' + certCards + "</div>" +
      "</section>";
  }

  const CERT_PASS_THRESHOLD = 80;
  const CERT_REQUIREMENTS = {
    "cert-1": ["01"],
    "cert-2": ["01", "02", "03"],
    "cert-3": ["01", "02", "03", "04", "05", "06"],
    "cert-4": ["01", "02", "03", "04", "05", "06", "07", "08", "09"],
  };

  function makeCertReference(certId, name, pct, dateStr) {
    const seed = String(certId + "|" + name + "|" + pct + "|" + dateStr);
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const code = ((hash >>> 0) % 900000 + 100000).toString(36).toUpperCase().padStart(4, "0");
    const tierTag = String(certId).replace("cert-", "C");
    return "LEER" + tierTag + code;
  }

  const DEFAULT_SAMPLE_NAME = "Amira Hassan";
  const DEFAULT_SAMPLE_ORG = "Harbour View Commercial Team";

  const CERT_COMPETENCIES = {
    "cert-1": [
      "Value based B2B selling fundamentals and commercial mindset",
      "Understanding how business operations and buying committees work",
      "Ethics, confidentiality, consent, and professional workplace readiness",
      "Personal focus, calendar batching, and daily execution habits",
    ],
    "cert-2": [
      "Market research, Ideal Customer Profiles, and verified prospect lists",
      "Executive hurdle rates, call planning, and buying trigger analysis",
      "Cold calling, structured email copy, LinkedIn relevance, and multichannel outreach",
      "Activity vs outcome tracking to protect pipeline quality from day one",
    ],
    "cert-3": [
      "Layered discovery, insight selling, and buyer centric qualification",
      "Calm objection reframing covering price, timing, rivals, and silence",
      "Convincing Story presentations, scoped proposals, and clear exclusions",
      "Give and get negotiation discipline and smooth commercial closing",
    ],
    "cert-4": [
      "CRM hygiene, objective stage gates, and stress tested revenue forecasts",
      "Account onboarding, churn prevention, Value Labs, and expansion planning",
      "Territory design, partner ecosystems, and executive growth reviews",
      "End to end simulated capstone project plus personal sales playbook",
    ],
  };

  function buildCertSealSvg(className) {
    const pts = [];
    const spikes = 28;
    const outerR = 46;
    const innerR = 41;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (Math.PI * i) / spikes - Math.PI / 2;
      pts.push((50 + r * Math.cos(a)).toFixed(2) + "," + (50 + r * Math.sin(a)).toFixed(2));
    }
    return (
      '<svg class="' + (className || "cert-seal-svg") + '" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="leerGoldSeal" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#e5c882"/>' +
      '<stop offset="48%" stop-color="#c5a059"/>' +
      '<stop offset="100%" stop-color="#9a7424"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<polygon points="' + pts.join(" ") + '" fill="url(#leerGoldSeal)" stroke="#8c671d" stroke-width="0.9"/>' +
      '<circle cx="50" cy="50" r="35" fill="#0f2247" stroke="#f3dfb3" stroke-width="1.4"/>' +
      '<circle cx="50" cy="50" r="30.5" fill="none" stroke="#c5a059" stroke-width="0.8" stroke-dasharray="2.2,2.2"/>' +
      '<text x="50" y="45" text-anchor="middle" font-family="Georgia, serif" font-size="13" font-weight="700" letter-spacing="1.5" fill="#f3dfb3">LEER</text>' +
      '<line x1="34" y1="50" x2="66" y2="50" stroke="#c5a059" stroke-width="0.9"/>' +
      '<text x="50" y="61" text-anchor="middle" font-family="Arial, sans-serif" font-size="6.4" font-weight="700" letter-spacing="1.2" fill="#e5c882">VERIFIED</text>' +
      '<text x="50" y="69" text-anchor="middle" font-family="Arial, sans-serif" font-size="5" letter-spacing="1" fill="#cbd5e1">ACADEMY</text>' +
      '</svg>'
    );
  }

  function buildCertSvg(cert, reqLabel, recipientName, orgName, issueDate, refCode, lessonCount, scoreText) {
    const safe = (s) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const sealPts = [];
    for (let i = 0; i < 56; i++) {
      const r = i % 2 === 0 ? 52 : 46.5;
      const a = (Math.PI * i) / 28 - Math.PI / 2;
      sealPts.push((600 + r * Math.cos(a)).toFixed(1) + "," + (692 + r * Math.sin(a)).toFixed(1));
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="1188" height="840" viewBox="0 0 1188 840">' +
      '<defs>' +
      '<linearGradient id="bgNavy" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#132952"/><stop offset="100%" stop-color="#0b1936"/>' +
      '</linearGradient>' +
      '<linearGradient id="goldFoil" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#e5c882"/><stop offset="50%" stop-color="#c5a059"/><stop offset="100%" stop-color="#9a7424"/>' +
      '</linearGradient>' +
      '<radialGradient id="ivoryPaper" cx="50%" cy="42%" r="65%">' +
      '<stop offset="0%" stop-color="#ffffff"/><stop offset="68%" stop-color="#fdfbf7"/><stop offset="100%" stop-color="#f5efe2"/>' +
      '</radialGradient>' +
      '</defs>' +
      '<rect width="1188" height="840" fill="url(#bgNavy)"/>' +
      '<rect x="2" y="2" width="1184" height="836" fill="none" stroke="#c5a059" stroke-width="3"/>' +
      '<rect x="30" y="30" width="1128" height="780" fill="url(#ivoryPaper)" stroke="#c5a059" stroke-width="2.5"/>' +
      '<rect x="44" y="44" width="1100" height="752" fill="none" stroke="#0f2247" stroke-opacity="0.22" stroke-width="1"/>' +
      '<path d="M58 84 V58 H84 M1104 58 H1130 V84 M58 756 V782 H84 M1104 782 H1130 V756" fill="none" stroke="#9a7424" stroke-width="2.5"/>' +
      '<line x1="270" y1="112" x2="554" y2="112" stroke="#c5a059" stroke-width="1"/>' +
      '<circle cx="594" cy="112" r="24" fill="#0f2247" stroke="#c5a059" stroke-width="2"/>' +
      '<text x="594" y="118" text-anchor="middle" font-family="Georgia, serif" font-size="15" font-weight="700" letter-spacing="1" fill="#f3dfb3">AL</text>' +
      '<line x1="634" y1="112" x2="918" y2="112" stroke="#c5a059" stroke-width="1"/>' +
      '<text x="594" y="160" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="700" letter-spacing="4" fill="#0f2247">ANASORT LEER SALES ACADEMY</text>' +
      '<text x="594" y="206" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="600" letter-spacing="1" fill="#9a7424">Certificate of Competence</text>' +
      '<text x="594" y="276" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="20" fill="#4a5160">This certifies that</text>' +
      '<text x="594" y="348" text-anchor="middle" font-family="Georgia, serif" font-size="58" font-weight="600" fill="#0f2247">' + safe(recipientName) + "</text>" +
      '<line x1="286" y1="370" x2="902" y2="370" stroke="#c5a059" stroke-width="2"/>' +
      (orgName ? '<text x="594" y="404" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" letter-spacing="1.2" fill="#4a5160">' + safe(orgName) + "</text>" : "") +
      '<text x="594" y="466" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="19" fill="#4a5160">has satisfied the curriculum and commercial assessment standards for</text>' +
      '<text x="594" y="510" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="3.2" fill="#9a7424">' + safe(String(cert.level).toUpperCase()) + "</text>" +
      '<text x="594" y="534" text-anchor="middle" font-family="Georgia, serif" font-size="31" font-weight="600" fill="#0f2247">' + safe(cert.title) + "</text>" +
      '<rect x="294" y="566" width="600" height="62" fill="#ffffff" fill-opacity="0.68"/>' +
      '<line x1="294" y1="566" x2="894" y2="566" stroke="#c5a059" stroke-opacity="0.58" stroke-width="1.2"/>' +
      '<line x1="294" y1="628" x2="894" y2="628" stroke="#c5a059" stroke-opacity="0.58" stroke-width="1.2"/>' +
      '<line x1="594" y1="578" x2="594" y2="616" stroke="#c5a059" stroke-opacity="0.42" stroke-width="1"/>' +
      '<text x="444" y="591" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" letter-spacing="1.5" fill="#6b655d">DATE ISSUED</text>' +
      '<text x="444" y="612" text-anchor="middle" font-family="Arial, sans-serif" font-size="14.5" font-weight="700" fill="#0f2247">' + safe(issueDate) + "</text>" +
      '<text x="744" y="591" text-anchor="middle" font-family="Arial, sans-serif" font-size="10.5" font-weight="700" letter-spacing="1.5" fill="#6b655d">REFERENCE</text>' +
      '<text x="744" y="612" text-anchor="middle" font-family="Courier New, monospace" font-size="14.5" font-weight="700" fill="#0f2247">' + safe(refCode) + "</text>" +
      '<path d="M180 709 C198 677, 210 676, 206 706 C214 686, 224 688, 223 704 C231 694, 238 692, 244 702 C252 686, 260 698, 270 699 C288 700, 314 696, 336 694" fill="none" stroke="#0f2247" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<line x1="126" y1="716" x2="396" y2="716" stroke="#0f2247" stroke-width="1.8"/>' +
      '<text x="261" y="738" text-anchor="middle" font-family="Arial, sans-serif" font-size="13.5" font-weight="700" fill="#0f2247">Director of Commercial Standards</text>' +
      '<text x="261" y="757" text-anchor="middle" font-family="Arial, sans-serif" font-size="11.5" fill="#5b6270">ANASORT LEER Sales Academy</text>' +
      '<polygon points="' + sealPts.join(" ") + '" fill="url(#goldFoil)" stroke="#8c671d" stroke-width="1" transform="translate(0,18)"/>' +
      '<circle cx="600" cy="710" r="40" fill="#0f2247" stroke="#f3dfb3" stroke-width="1.6"/>' +
      '<circle cx="600" cy="710" r="35" fill="none" stroke="#c5a059" stroke-width="1" stroke-dasharray="2.5,2.5"/>' +
      '<text x="600" y="706" text-anchor="middle" font-family="Georgia, serif" font-size="15" font-weight="700" letter-spacing="1.6" fill="#f3dfb3">LEER</text>' +
      '<line x1="581" y1="712" x2="619" y2="712" stroke="#c5a059" stroke-width="1"/>' +
      '<text x="600" y="725" text-anchor="middle" font-family="Arial, sans-serif" font-size="7.5" font-weight="700" letter-spacing="1.2" fill="#e5c882">VERIFIED</text>' +
      '<path d="M844 709 C858 674, 876 673, 872 708 C884 686, 898 692, 906 703 C916 690, 926 694, 938 701 C956 696, 976 694, 1002 691" fill="none" stroke="#0f2247" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<line x1="792" y1="716" x2="1062" y2="716" stroke="#0f2247" stroke-width="1.8"/>' +
      '<text x="927" y="738" text-anchor="middle" font-family="Arial, sans-serif" font-size="13.5" font-weight="700" fill="#0f2247">Chief Executive Officer</text>' +
      '<text x="927" y="757" text-anchor="middle" font-family="Arial, sans-serif" font-size="11.5" fill="#5b6270">ANASORT LEER</text>' +
      "</svg>"
    );
  }

  function printCertificate() {
    const existing = document.getElementById("cert-print-page-style");
    if (existing) existing.remove();
    const styleEl = document.createElement("style");
    styleEl.id = "cert-print-page-style";
    styleEl.textContent = "@page { size: A4 landscape; margin: 0; }";
    document.head.appendChild(styleEl);
    document.body.classList.add("is-printing-certificate");

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove("is-printing-certificate");
      const s = document.getElementById("cert-print-page-style");
      if (s) s.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 60);
  }

  function renderCertifications(catalogue, token, activeCertId) {
    const readyCourses = (catalogue.courses || []).filter((c) => c.status === "ready");
    const courseStats = {};
    const state = { loaded: false };

    function computeCourseStat(meta, courseObj) {
      const progress = loadProgress();
      const doneBucket = progress.completed[meta.courseId] || {};
      const lessonsTotal = courseObj ? courseObj.lessons.length : (meta.lessonCount || 5);
      let lessonsDone = 0;
      for (let i = 1; i <= lessonsTotal; i++) {
        if (doneBucket[String(i)]) lessonsDone += 1;
      }

      let quizTotal = 0;
      let quizAnswered = 0;
      let quizCorrect = 0;
      if (courseObj) {
        courseObj.lessons.forEach((lesson) => {
          const bucket = progress.quizAnswers[meta.courseId + "-" + lesson.lessonNumber] || {};
          (lesson.knowledgeCheck || []).forEach((q, qIdx) => {
            quizTotal += 1;
            const choice = bucket[String(qIdx)];
            if (typeof choice === "number") {
              quizAnswered += 1;
              if (choice === q.correctIndex) quizCorrect += 1;
            }
          });
        });
      }

      const pct = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 0;
      const passed = courseObj
        ? lessonsDone === lessonsTotal && quizTotal > 0 && pct >= CERT_PASS_THRESHOLD
        : false;

      return {
        courseId: meta.courseId,
        courseNumber: meta.courseNumber,
        title: meta.title,
        description: meta.description,
        lessonsDone,
        lessonsTotal,
        quizTotal,
        quizAnswered,
        quizCorrect,
        pct,
        passed,
      };
    }

    function computeCertStat(cert) {
      const reqIds = CERT_REQUIREMENTS[cert.id] || [];
      let lessonsDone = 0;
      let lessonsTotal = 0;
      let quizTotal = 0;
      let quizAnswered = 0;
      let quizCorrect = 0;

      reqIds.forEach((cid) => {
        const s = courseStats[cid];
        if (!s) {
          lessonsTotal += 5;
          quizTotal += 25;
          return;
        }
        lessonsDone += s.lessonsDone;
        lessonsTotal += s.lessonsTotal;
        quizTotal += s.quizTotal;
        quizAnswered += s.quizAnswered;
        quizCorrect += s.quizCorrect;
      });

      const scorePct = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 0;
      const hasProgress = lessonsDone > 0 || quizAnswered > 0;
      const earned = state.loaded && lessonsTotal > 0 && lessonsDone === lessonsTotal && quizTotal > 0 && scorePct >= CERT_PASS_THRESHOLD;
      return { reqIds, lessonsDone, lessonsTotal, quizTotal, quizAnswered, quizCorrect, scorePct, hasProgress, earned };
    }

    function copyWithFeedback(btn, text, statusEl, message) {
      const prev = btn.textContent;
      const finish = () => {
        btn.textContent = "Copied";
        btn.classList.add("btn-done");
        if (statusEl) statusEl.textContent = message;
        window.setTimeout(() => {
          btn.textContent = prev;
          btn.classList.remove("btn-done");
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(finish).catch(() => {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          finish();
        });
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        finish();
      }
    }

    function paintDetail(cert) {
      const progress = loadProgress();
      const learnerName = (progress.learnerName || "").trim() || DEFAULT_SAMPLE_NAME;
      const learnerOrg = (progress.learnerOrg || "").trim() || DEFAULT_SAMPLE_ORG;
      const st = computeCertStat(cert);
      const issueDate = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      const displayPct = st.quizAnswered > 0 ? st.scorePct : 92;
      const displayScoreLabel = st.quizAnswered > 0 ? st.scorePct + "%" : "92% (sample)";
      const displayLessons = st.lessonsDone > 0 ? st.lessonsDone : st.lessonsTotal;
      const refCode = makeCertReference(cert.id, learnerName, displayPct, issueDate);
      const shareUrl = window.location.origin + window.location.pathname + "#/certifications/" + cert.id;
      const competencies = CERT_COMPETENCIES[cert.id] || [];
      const linkedinText =
        "Credential Earned: " + cert.title + " (" + cert.level + ")\n" +
        "Issuing Organisation: ANASORT LEER Sales Academy\n" +
        "Holder: " + learnerName + (learnerOrg ? " · " + learnerOrg : "") + "\n" +
        "Scope: " + cert.requiredCourses + " (" + st.lessonsTotal + " lessons, " + st.quizTotal + " graded questions)\n" +
        "Issue Date: " + issueDate + " · Reference: " + refCode + "\n" +
        "Key Capabilities: " + competencies.slice(0, 2).join("; ") + "\n" +
        "Credential Page: " + shareUrl;

      const tierTabs = catalogue.certifications
        .map(
          (c) =>
            '<a class="tab-btn ' + (c.id === cert.id ? "is-active" : "") + '" href="#/certifications/' + escapeHtml(c.id) + '">' +
            escapeHtml(c.level) + "</a>"
        )
        .join("");

      const reqCourseCards = st.reqIds
        .map((cid) => {
          const meta = readyCourses.find((m) => m.courseId === cid);
          if (!meta) return "";
          const s = courseStats[cid];
          return (
            '<a class="course-card is-ready cert-course-link" href="#/course/' + escapeHtml(meta.courseId) + '">' +
            '<div class="course-meta">' + escapeHtml(meta.courseNumber) + '<span class="sep" aria-hidden="true">·</span>' + (s ? s.lessonsTotal : meta.lessonCount) + " lessons</div>" +
            "<h3>" + escapeHtml(meta.title) + "</h3>" +
            "<p>" + escapeHtml(meta.description) + "</p>" +
            '<div class="course-card-foot">' +
            '<span class="progress-inline">' + (s ? s.lessonsDone + "/" + s.lessonsTotal + " done · " + s.quizCorrect + "/" + s.quizTotal + " quiz" : "Open curriculum") + "</span>" +
            '<span style="color:var(--accent);font-weight:600;">Open →</span>' +
            "</div></a>"
          );
        })
        .join("");

      appEl.innerHTML =
        '<div class="course-header no-print">' +
        '<div class="breadcrumb"><a href="#/">Courses</a><span class="sep" aria-hidden="true">/</span><a href="#/certifications">Certifications</a><span class="sep" aria-hidden="true">/</span>' + escapeHtml(cert.level) + "</div>" +
        "<h1>" + escapeHtml(cert.title) + "</h1>" +
        "<p>" + escapeHtml(cert.summary) + " All details and share actions are open for full review and export with a realistic sample holder name shown below.</p>" +
        '<div class="course-tabs" role="navigation" aria-label="Switch certification tier">' + tierTabs + "</div>" +
        "</div>" +
        '<section class="cert-sheet-wrap" id="cert-print-section" aria-label="Certificate design and export">' +
        '<div class="cert-profile-box no-print" style="margin-top:0;margin-bottom:16px;">' +
        '<div class="cert-field"><label for="cert-learner-name">Recipient name (sample default)</label><input id="cert-learner-name" type="text" value="' + escapeHtml(learnerName) + '" /></div>' +
        '<div class="cert-field"><label for="cert-learner-org">Organisation or cohort</label><input id="cert-learner-org" type="text" value="' + escapeHtml(learnerOrg) + '" /></div>' +
        "</div>" +
        '<div class="cert-sheet-actions no-print">' +
        '<div class="cert-action-group">' +
        '<button type="button" class="btn-primary" id="btn-print-certificate">Print / Save PDF</button>' +
        '<button type="button" class="btn-secondary" id="btn-download-svg">Download Certificate (.svg)</button>' +
        '<button type="button" class="btn-secondary" id="btn-copy-cert-link">Copy Share Link</button>' +
        '<button type="button" class="btn-secondary" id="btn-copy-linkedin">Copy LinkedIn / CV Text</button>' +
        "</div>" +
        '<span class="json-status" id="cert-share-status" role="status" aria-live="polite"></span>' +
        "</div>" +
        '<article class="certificate-frame">' +
        '<div class="certificate-inner">' +
        '<span class="cert-corner tl" aria-hidden="true"></span>' +
        '<span class="cert-corner tr" aria-hidden="true"></span>' +
        '<span class="cert-corner bl" aria-hidden="true"></span>' +
        '<span class="cert-corner br" aria-hidden="true"></span>' +
        '<header class="cert-header">' +
        '<div class="cert-brand-row">' +
        '<span class="cert-rule" aria-hidden="true"></span>' +
        '<span class="cert-monogram" aria-hidden="true">AL</span>' +
        '<span class="cert-rule" aria-hidden="true"></span>' +
        "</div>" +
        '<div class="cert-crest">ANASORT LEER Sales Academy</div>' +
        '<div class="cert-kicker">Certificate of Competence</div>' +
        "</header>" +
        '<div class="cert-body">' +
        '<p class="cert-preamble">This certifies that</p>' +
        '<h2 class="cert-recipient">' + escapeHtml(learnerName) + "</h2>" +
        '<p class="cert-org">' + escapeHtml(learnerOrg) + "</p>" +
        '<p class="cert-preamble">has satisfied the curriculum and commercial assessment standards for</p>' +
        '<div class="cert-award-level">' + escapeHtml(cert.level) + "</div>" +
        '<h3 class="cert-award-title">' + escapeHtml(cert.title) + "</h3>" +
        '<div class="cert-meta-strip">' +
        '<div class="cert-meta-cell"><span>Date issued</span><strong>' + escapeHtml(issueDate) + "</strong></div>" +
        '<div class="cert-meta-cell"><span>Reference</span><strong class="cert-mono" id="cert-ref-value">' + escapeHtml(refCode) + "</strong></div>" +
        "</div>" +
        "</div>" +
        '<footer class="cert-footer-row">' +
        '<div class="cert-sig-block">' +
        '<svg class="cert-sig-svg" viewBox="0 0 220 50" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M24 38 C42 6, 54 5, 50 35 C58 15, 68 17, 67 33 C75 23, 82 21, 88 31 C96 15, 104 27, 114 28 C132 29, 158 25, 184 23" fill="none" stroke="#0f2247" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        "</svg>" +
        '<div class="cert-sig-rule"></div>' +
        '<div class="cert-sig-title">Director of Commercial Standards</div>' +
        '<div class="cert-sig-org">ANASORT LEER Sales Academy</div>' +
        "</div>" +
        '<div class="cert-seal-wrap">' + buildCertSealSvg("cert-seal-svg") + "</div>" +
        '<div class="cert-sig-block">' +
        '<svg class="cert-sig-svg" viewBox="0 0 220 50" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<path d="M30 38 C44 4, 62 3, 58 37 C70 15, 84 21, 92 32 C102 19, 112 23, 124 30 C142 25, 162 23, 188 20" fill="none" stroke="#0f2247" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        "</svg>" +
        '<div class="cert-sig-rule"></div>' +
        '<div class="cert-sig-title">Chief Executive Officer</div>' +
        '<div class="cert-sig-org">ANASORT LEER</div>' +
        "</div>" +
        "</footer>" +
        "</div></article></section>" +
        '<div class="coach-two-col no-print" style="margin-bottom:40px;">' +
        '<section class="panel-block soft">' +
        '<div class="block-label">Verified competencies</div>' +
        '<h3>What This Certification Covers</h3>' +
        '<ul class="exercise-steps">' +
        competencies.map((item) => "<li>" + escapeHtml(item) + "</li>").join("") +
        "</ul></section>" +
        '<section class="panel-block soft">' +
        '<div class="block-label">Shareable credential summary</div>' +
        '<h3>Ready for LinkedIn, CV, or Email</h3>' +
        '<pre class="toolkit-pre" id="cert-linkedin-preview">' + escapeHtml(linkedinText) + "</pre>" +
        "</section></div>" +
        '<section class="no-print">' +
        '<h2 class="section-heading">Included Courses (' + escapeHtml(cert.requiredCourses) + ")</h2>" +
        '<p class="section-sub">Click any course below to inspect its lessons, diagrams, dialogues, quizzes, and resources directly.</p>' +
        '<div class="course-grid">' + reqCourseCards + "</div>" +
        "</section>";

      const statusEl = document.getElementById("cert-share-status");
      const nameInput = document.getElementById("cert-learner-name");
      const orgInput = document.getElementById("cert-learner-org");

      function updateLiveText() {
        const curName = (nameInput && nameInput.value.trim()) || DEFAULT_SAMPLE_NAME;
        const curOrg = (orgInput && orgInput.value.trim()) || "";
        const curRef = makeCertReference(cert.id, curName, displayPct, issueDate);
        const rec = document.querySelector(".cert-recipient");
        const orgEl = document.querySelector(".cert-org");
        const refEl = document.getElementById("cert-ref-value");
        const previewEl = document.getElementById("cert-linkedin-preview");
        if (rec) rec.textContent = curName;
        if (orgEl) orgEl.textContent = curOrg;
        if (refEl) refEl.textContent = curRef;
        if (previewEl) {
          previewEl.textContent =
            "Credential Earned: " + cert.title + " (" + cert.level + ")\n" +
            "Issuing Organisation: ANASORT LEER Sales Academy\n" +
            "Holder: " + curName + (curOrg ? " · " + curOrg : "") + "\n" +
            "Scope: " + cert.requiredCourses + " (" + st.lessonsTotal + " lessons, " + st.quizTotal + " graded questions)\n" +
            "Issue Date: " + issueDate + " · Reference: " + curRef + "\n" +
            "Key Capabilities: " + competencies.slice(0, 2).join("; ") + "\n" +
            "Credential Page: " + shareUrl;
        }
      }

      if (nameInput) {
        nameInput.addEventListener("input", (ev) => {
          const pr = loadProgress();
          pr.learnerName = ev.target.value;
          saveProgress(pr);
          updateLiveText();
        });
      }
      if (orgInput) {
        orgInput.addEventListener("input", (ev) => {
          const pr = loadProgress();
          pr.learnerOrg = ev.target.value;
          saveProgress(pr);
          updateLiveText();
        });
      }

      const printCertBtn = document.getElementById("btn-print-certificate");
      if (printCertBtn) {
        printCertBtn.addEventListener("click", () => printCertificate());
      }

      const svgBtn = document.getElementById("btn-download-svg");
      if (svgBtn) {
        svgBtn.addEventListener("click", () => {
          const curName = (nameInput && nameInput.value.trim()) || DEFAULT_SAMPLE_NAME;
          const curOrg = (orgInput && orgInput.value.trim()) || "";
          const curRef = makeCertReference(cert.id, curName, displayPct, issueDate);
          const svg = buildCertSvg(cert, cert.requiredCourses, curName, curOrg, issueDate, curRef, st.lessonsTotal, displayScoreLabel);
          triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), "anasort-leer-" + cert.id + "-certificate.svg");
          if (statusEl) statusEl.textContent = "Downloaded certificate SVG.";
        });
      }

      const linkBtn = document.getElementById("btn-copy-cert-link");
      if (linkBtn) {
        linkBtn.addEventListener("click", () => {
          copyWithFeedback(linkBtn, shareUrl, statusEl, "Copied share link.");
        });
      }

      const liBtn = document.getElementById("btn-copy-linkedin");
      if (liBtn) {
        liBtn.addEventListener("click", () => {
          const curName = (nameInput && nameInput.value.trim()) || DEFAULT_SAMPLE_NAME;
          const curOrg = (orgInput && orgInput.value.trim()) || "";
          const curRef = makeCertReference(cert.id, curName, displayPct, issueDate);
          const updatedText =
            "Credential Earned: " + cert.title + " (" + cert.level + ")\n" +
            "Issuing Organisation: ANASORT LEER Sales Academy\n" +
            "Holder: " + curName + (curOrg ? " · " + curOrg : "") + "\n" +
            "Scope: " + cert.requiredCourses + " (" + st.lessonsTotal + " lessons, " + st.quizTotal + " graded questions)\n" +
            "Issue Date: " + issueDate + " · Reference: " + curRef + "\n" +
            "Key Capabilities: " + competencies.slice(0, 2).join("; ") + "\n" +
            "Credential Page: " + shareUrl;
          copyWithFeedback(liBtn, updatedText, statusEl, "Copied LinkedIn / CV summary.");
        });
      }
    }

    function paintOverview() {
      const progress = loadProgress();
      const learnerName = progress.learnerName || DEFAULT_SAMPLE_NAME;
      const learnerOrg = progress.learnerOrg || DEFAULT_SAMPLE_ORG;

      let totalLessonsDone = 0;
      let totalLessons = 0;
      let totalQuizAnswered = 0;
      let totalQuizCorrect = 0;
      let totalQuiz = 0;

      readyCourses.forEach((meta) => {
        const s = courseStats[meta.courseId];
        if (!s) return;
        totalLessonsDone += s.lessonsDone;
        totalLessons += s.lessonsTotal;
        totalQuizAnswered += s.quizAnswered;
        totalQuizCorrect += s.quizCorrect;
        totalQuiz += s.quizTotal;
      });

      const overallAccuracy = totalQuizAnswered > 0 ? Math.round((totalQuizCorrect / totalQuizAnswered) * 100) + "%" : "Open preview";

      const certCards = catalogue.certifications
        .map((cert) => {
          const st = computeCertStat(cert);
          const lessonPct = st.lessonsTotal > 0 ? Math.round((st.lessonsDone / st.lessonsTotal) * 100) : 0;
          const statusLabel = st.earned ? "Passed" : st.hasProgress ? "In progress" : "Open to view";
          const statusClass = st.earned ? "is-earned" : "is-active";

          return (
            '<article class="cert-card cert-card-rich">' +
            '<div class="cert-card-top">' +
            '<span class="course-meta">' + escapeHtml(cert.level) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(cert.requiredCourses) + "</span>" +
            '<span class="cert-state ' + statusClass + '">' + escapeHtml(statusLabel) + "</span>" +
            "</div>" +
            '<h3><a href="#/certifications/' + escapeHtml(cert.id) + '" class="cert-title-link">' + escapeHtml(cert.title) + "</a></h3>" +
            "<p>" + escapeHtml(cert.summary) + "</p>" +
            '<div class="cert-progress-block">' +
            '<div class="cert-progress-line"><span>Lessons completed</span><strong>' + st.lessonsDone + " / " + st.lessonsTotal + "</strong></div>" +
            '<div class="cert-bar"><div class="cert-bar-fill ' + (st.earned ? "is-earned" : "") + '" style="width:' + lessonPct + '%"></div></div>' +
            '<div class="cert-progress-line"><span>Quiz score (' + CERT_PASS_THRESHOLD + "% benchmark)</span><strong>" +
            (st.quizAnswered > 0 ? st.quizCorrect + " / " + st.quizTotal + " (" + st.scorePct + "%)" : "0 / " + st.quizTotal) +
            "</strong></div>" +
            "</div>" +
            '<div class="cert-card-actions">' +
            '<a class="btn-primary" href="#/certifications/' + escapeHtml(cert.id) + '">Open Certificate Page</a>' +
            "</div>" +
            "</article>"
          );
        })
        .join("");

      const scorecardRows = readyCourses
        .map((meta) => {
          const s = courseStats[meta.courseId];
          if (!s) {
            return (
              "<tr><td>" + escapeHtml(meta.courseNumber) + '</td><td>' + escapeHtml(meta.title) + '</td><td colspan="4" class="muted">Loading…</td></tr>'
            );
          }
          const status = s.passed ? "Passed" : s.quizAnswered > 0 || s.lessonsDone > 0 ? "In progress" : "Open";
          const statusCls = s.passed ? "score-pass" : s.quizAnswered > 0 || s.lessonsDone > 0 ? "score-progress" : "muted";
          return (
            "<tr>" +
            '<td class="cert-mono">' + escapeHtml(meta.courseId) + "</td>" +
            '<td><a href="#/course/' + escapeHtml(meta.courseId) + '">' + escapeHtml(meta.title) + "</a></td>" +
            '<td class="num-cell">' + s.lessonsDone + " / " + s.lessonsTotal + "</td>" +
            '<td class="num-cell">' + s.quizAnswered + " / " + s.quizTotal + "</td>" +
            '<td class="num-cell">' + (s.quizAnswered > 0 ? s.quizCorrect + " (" + s.scorePct + "%)" : "0 (0%)") + "</td>" +
            '<td class="' + statusCls + '">' + escapeHtml(status) + "</td>" +
            "</tr>"
          );
        })
        .join("");

      appEl.innerHTML =
        '<section class="hero no-print">' +
        '<p class="kicker">LEER Sales Academy · Competency Framework</p>' +
        "<h1>Four Stackable Certifications</h1>" +
        "<p>Every certification page and printable credential is completely unlocked for full visibility, sharing, and review. Edit the default sample name below anytime to preview how certificates appear.</p>" +
        '<div class="cert-profile-box">' +
        '<div class="cert-field"><label for="cert-learner-name">Full name shown on certificates</label><input id="cert-learner-name" type="text" value="' + escapeHtml(learnerName) + '" /></div>' +
        '<div class="cert-field"><label for="cert-learner-org">Organisation or cohort</label><input id="cert-learner-org" type="text" value="' + escapeHtml(learnerOrg) + '" /></div>' +
        "</div>" +
        '<div class="score-strip">' +
        '<div class="score-stat"><span>Lessons completed</span><strong>' + totalLessonsDone + " / " + (totalLessons || 45) + "</strong></div>" +
        '<div class="score-stat"><span>Quizzes answered</span><strong>' + totalQuizAnswered + " / " + (totalQuiz || 225) + "</strong></div>" +
        '<div class="score-stat"><span>Accuracy so far</span><strong>' + escapeHtml(overallAccuracy) + "</strong></div>" +
        '<div class="score-stat"><span>Recommended pass mark</span><strong>' + CERT_PASS_THRESHOLD + "%</strong></div>" +
        "</div>" +
        "</section>" +
        '<div class="cert-grid no-print">' + certCards + "</div>" +
        '<section class="scorecard-section no-print" aria-labelledby="scorecard-heading">' +
        '<h2 id="scorecard-heading" class="section-heading">Course Scorecard</h2>' +
        '<p class="section-sub">Optional progress tracking across all 45 lessons and 225 quiz questions. Nothing is locked behind completion.</p>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>ID</th><th>Course</th><th>Lessons</th><th>Answered</th><th>Correct</th><th>Status</th></tr></thead><tbody>' +
        scorecardRows +
        "</tbody></table></div>" +
        "</section>";

      const nameInput = document.getElementById("cert-learner-name");
      if (nameInput) {
        nameInput.addEventListener("input", (ev) => {
          const st = loadProgress();
          st.learnerName = ev.target.value;
          saveProgress(st);
        });
      }
      const orgInput = document.getElementById("cert-learner-org");
      if (orgInput) {
        orgInput.addEventListener("input", (ev) => {
          const st = loadProgress();
          st.learnerOrg = ev.target.value;
          saveProgress(st);
        });
      }
    }

    function paint() {
      if (activeCertId) {
        const matched = catalogue.certifications.find((c) => c.id === activeCertId) || catalogue.certifications[0];
        if (matched) {
          paintDetail(matched);
          return;
        }
      }
      paintOverview();
    }

    paint();

    Promise.all(
      readyCourses.map((meta) =>
        getCourse(meta.courseId, meta)
          .then((courseObj) => {
            courseStats[meta.courseId] = computeCourseStat(meta, courseObj);
          })
          .catch(() => {
            courseStats[meta.courseId] = computeCourseStat(meta, null);
          })
      )
    ).then(() => {
      if (token !== activeRenderToken) return;
      state.loaded = true;
      paint();
    });
  }

  const FIELD_TOOLKIT_CARDS = [
    {
      id: "cold-email",
      category: "Outreach · Course 03",
      title: "Short Cold Email Template",
      whenToUse: "First touch outreach tied to one real public observation.",
      copyText:
        "Subject: Weekend enquiries at {{Company}}\n\nHi {{First Name}},\n\nNoticed {{Company}} recently {{specific public trigger}}.\n\nWhen teams grow that fast, enquiry replies across WhatsApp, Instagram, and email often split across phones so follow ups slip quietly.\n\nWorth a brief 10 minute chat next week to compare how similar multi site teams keep queues visible?\n\nBest,\n{{Your Name}}",
    },
    {
      id: "call-opener",
      category: "Prospecting · Course 03",
      title: "Permission Based Cold Call Opener",
      whenToUse: "Respectful 20 second telephone opening that earns listening time.",
      copyText:
        "Hi {{First Name}}, this is {{Your Name}} from ANASORT. I know I caught you in the middle of the day. Do you have 30 seconds for me to share why I called, and you can tell me whether it is relevant?\n\nI work with {{similar sector teams}} handling enquiries across WhatsApp and social chat. Usually the headache is missed after hours replies rather than lack of leads. How are you keeping track of that across shifts right now?",
    },
    {
      id: "discovery-bank",
      category: "Discovery · Course 04",
      title: "Layered Discovery Question Bank",
      whenToUse: "Keep open before qualification calls to move past surface symptoms.",
      copyText:
        "1. Current state: Walk me through what happens from the moment a new enquiry arrives until someone responds.\n2. Impact: Roughly how many messages slip or arrive late each week, and what does one missed customer cost?\n3. Priority: Why fix this now rather than leaving it until next quarter?\n4. Buying path: If this looked worthwhile together, who else would need to weigh in before starting?\n5. Success measure: What would make you look back in 90 days and say this worked cleanly?",
    },
    {
      id: "objection-reframe",
      category: "Objections · Course 05",
      title: "Calm Objection Response Pattern",
      whenToUse: "When a buyer raises price, timing, or a lower rival quote.",
      copyText:
        "Step 1 (Pause): Stay silent for one breath so the buyer finishes completely.\nStep 2 (Clarify): 'That makes sense to check. When you mention {{objection}}, is it mainly about upfront cash flow, comparing scope line by line, or confidence it will work quickly?'\nStep 3 (Reframe): Link back strictly to confirmed operational cost or risk rather than defending features.\nStep 4 (Confirm next): 'If we verified {{specific gap}}, would it still be worth reviewing a phased starting option on Thursday?'",
    },
    {
      id: "recap-email",
      category: "Follow Up · Course 04",
      title: "Post Call 10 Line Recap Email",
      whenToUse: "Send within two hours of discovery to prevent selective memory and scope drift.",
      copyText:
        "Subject: Summary of our call and next step for {{Day}}\n\nHi {{First Name}},\n\nThanks for taking time today. Here is what I heard so you can correct anything I missed:\n\n• Confirmed priorities: {{Priority 1}} and {{Priority 2}}\n• Open items to verify: {{Security / IT / Finance check}}\n• Next agreed step: {{Date and Time}} with {{Names}} to review {{Specific Outcome}}\n\nPlease reply with any adjustments before we draft options.\n\nBest,\n{{Your Name}}",
    },
    {
      id: "proposal-check",
      category: "Proposals · Course 06",
      title: "Pre Send Proposal & Scope Checklist",
      whenToUse: "Run every check before sending a commercial quotation or statement of work.",
      copyText:
        "• Confirmed business objective quoted in the buyer's own words\n• Clear inclusions listed per tier (Essential, Standard, Expanded)\n• Explicit exclusions written down (legacy migration, bespoke work, extra sites)\n• Billing cadence, tax note, PO trigger, and expiry date verified\n• Non standard legal changes escalated to authorised management\n• Live walkthrough booked rather than emailing pricing completely cold",
    },
    {
      id: "trade-sheet",
      category: "Negotiation · Course 06",
      title: "Give and Get Concession Trades",
      whenToUse: "Use whenever a buyer asks for a fee cut or extra inclusions.",
      copyText:
        "Rule: Never lower price in a vacuum. Always trade conditionally.\n\n• If buyer asks for a lower fee -> trade narrower starting scope or longer initial term\n• If buyer asks for deferred billing -> trade signed annual commitment today\n• If buyer asks for extra onboarding seats -> trade faster signature date or case study review\n• If buyer says 'rival is 15% cheaper' -> compare inclusions, migration, and support line by line first",
    },
  ];

  const COACH_DRILLS = [
    {
      id: "drill-1",
      course: "Course 02 & 03",
      duration: "10 minutes",
      title: "Cold Call Opener & Gatekeeper Calm",
      persona: "Busy Clinic Director answering between patient appointments.",
      goal: "Earn 60 seconds politely using one relevant operational observation without pitching software features.",
      passSignal: "Buyer pauses and answers one open question about message handling.",
    },
    {
      id: "drill-2",
      course: "Course 04",
      duration: "15 minutes",
      title: "Moving Past 'We Just Need One More Phone'",
      persona: "Operations Manager anchored on buying a single cheap handset.",
      goal: "Acknowledge calmly, then ask two follow up questions uncovering shift ownership and missed evening replies.",
      passSignal: "Buyer admits tracking across staff is the actual bottleneck.",
    },
    {
      id: "drill-3",
      course: "Course 05",
      duration: "12 minutes",
      title: "Handling 'Your Rival Is 15% Cheaper'",
      persona: "Procurement Lead holding a thinner competitor quotation.",
      goal: "Resist discounting immediately; clarify what the rival excludes and quantify migration/support risk.",
      passSignal: "Both parties agree to compare scope line by line before discussing price.",
    },
    {
      id: "drill-4",
      course: "Course 06",
      duration: "15 minutes",
      title: "Trading Instead of Caving on Fee",
      persona: "Finance Director requesting 15% off right before approval.",
      goal: "State value calmly, pause, and offer one conditional trade (phased scope or annual term) while protecting margin.",
      passSignal: "Seller confirms a concrete buyer give before granting any adjustment.",
    },
    {
      id: "drill-5",
      course: "Course 07",
      duration: "10 minutes",
      title: "Pipeline Stress Test Coaching 1:1",
      persona: "Seller calling an opportunity 80% likely without naming the approver.",
      goal: "Use objective buyer verification questions to set the true stage, close date, and next concrete action.",
      passSignal: "Opportunity moves honestly to its verified stage with one dated next step.",
    },
    {
      id: "drill-6",
      course: "Course 08 & 09",
      duration: "15 minutes",
      title: "Executive Objection & Self Reflection",
      persona: "Evaluator probing why a key renewal slipped one quarter.",
      goal: "Own the verified root cause plainly, state the recovery plan, and name one personal habit to tighten.",
      passSignal: "Clear commercial accountability with zero blaming or vague excuses.",
    },
  ];

  function renderToolkit(initialTab) {
    let activeTab = initialTab === "coach" ? "coach" : "field";

    function paint() {
      const tabsHtml =
        '<div class="course-tabs" role="tablist" aria-label="Toolkit sections">' +
        '<button type="button" role="tab" class="tab-btn ' + (activeTab === "field" ? "is-active" : "") + '" aria-selected="' + (activeTab === "field") + '" data-toolkit-tab="field">Quick Field Toolkit</button>' +
        '<button type="button" role="tab" class="tab-btn ' + (activeTab === "coach" ? "is-active" : "") + '" aria-selected="' + (activeTab === "coach") + '" data-toolkit-tab="coach">Manager &amp; Coach Guide</button>' +
        "</div>";

      let bodyHtml = "";
      if (activeTab === "field") {
        bodyHtml =
          '<p class="section-sub" style="margin-bottom:24px;">Original ANASORT LEER templates built for quick use five minutes before any call or email. Edit bracketed details with verified buyer facts before sending.</p>' +
          '<div class="toolkit-grid">' +
          FIELD_TOOLKIT_CARDS.map(
            (card) =>
              '<article class="toolkit-card">' +
              '<div class="toolkit-card-head">' +
              '<div><div class="course-meta">' + escapeHtml(card.category) + "</div>" +
              "<h3>" + escapeHtml(card.title) + "</h3>" +
              '<p class="toolkit-when">' + escapeHtml(card.whenToUse) + "</p></div>" +
              '<button type="button" class="btn-secondary btn-compact" data-copy-template="' + escapeHtml(card.id) + '">Copy</button>' +
              "</div>" +
              '<pre class="toolkit-pre">' + escapeHtml(card.copyText) + "</pre>" +
              "</article>"
          ).join("") +
          "</div>";
      } else {
        const debriefText =
          "60 Second Post Call Debrief\n1. Observed strength: Name one exact phrase or habit done well.\n2. Next shift: Name one single change to test on the very next call.\n3. Buyer truth check: Did the buyer confirm need, approver, and next dated step?\n4. Practice rep: Run that single moment once more live for 90 seconds.";
        const drillCards = COACH_DRILLS.map(
          (d) =>
            '<article class="cert-card drill-card">' +
            '<div class="course-meta">' + escapeHtml(d.course) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(d.duration) + "</div>" +
            "<h3>" + escapeHtml(d.title) + "</h3>" +
            "<p><strong>Buyer role:</strong> " + escapeHtml(d.persona) + "</p>" +
            "<p><strong>Seller goal:</strong> " + escapeHtml(d.goal) + "</p>" +
            '<p class="drill-pass"><strong>Pass signal:</strong> ' + escapeHtml(d.passSignal) + "</p>" +
            "</article>"
        ).join("");

        bodyHtml =
          '<p class="section-sub" style="margin-bottom:24px;">A complete manager enablement guide turning this academy into a repeatable team training system with coaching cadence, scorecards, and live drills.</p>' +
          '<section class="panel-block" style="margin-bottom:28px;">' +
          '<div class="block-label">Recommended team rollout</div>' +
          '<h3>The 15 Minute Weekly Practice Sprint</h3>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>Week</th><th>Focus skill</th><th>Cadence</th><th>Manager checkpoint</th></tr></thead><tbody>' +
          "<tr><td>Week 1</td><td>ICP research &amp; cold openers (C02 &amp; C03)</td><td>3 × 15 min sprints</td><td>Verify 10 researched accounts and 1 live opener per rep</td></tr>" +
          "<tr><td>Week 2</td><td>Discovery &amp; buying path (C04)</td><td>3 × 15 min sprints</td><td>Review 2 real post call recaps confirming need &amp; approver</td></tr>" +
          "<tr><td>Week 3</td><td>Objections &amp; margin trades (C05 &amp; C06)</td><td>3 × 15 min sprints</td><td>Run price objection drills using conditional trades</td></tr>" +
          "<tr><td>Week 4</td><td>CRM stress test &amp; coaching (C07 to C09)</td><td>3 × 15 min sprints</td><td>Audit active pipeline forecasts and sign off action plans</td></tr>" +
          "</tbody></table></div></section>" +
          '<div class="coach-two-col">' +
          '<section class="panel-block soft">' +
          '<div class="toolkit-card-head" style="margin-bottom:10px;"><div><div class="block-label">Debrief template</div><h3>60 Second Post Call Scorecard</h3></div>' +
          '<button type="button" class="btn-secondary btn-compact" data-copy-raw="debrief">Copy</button></div>' +
          '<pre class="toolkit-pre">' + escapeHtml(debriefText) + "</pre>" +
          "</section>" +
          '<section class="panel-block soft">' +
          '<div class="block-label">Manager 1:1 prompts</div>' +
          '<h3>Six Questions for Coaching Conversations</h3>' +
          '<ol class="exercise-steps">' +
          "<li>Which verified fact proved the buyer cares enough to act now?</li>" +
          "<li>Who else inside the account must say yes before launch?</li>" +
          "<li>Where did you assume something instead of checking directly?</li>" +
          "<li>If a discount is requested, which trade protects our margin?</li>" +
          "<li>What single moment on your last call would you replay differently?</li>" +
          "<li>Which one habit will you practise before our next review?</li>" +
          "</ol></section>" +
          "</div>" +
          '<section class="panel-block" style="margin-top:28px;">' +
          '<div class="block-label">Forecast hygiene</div>' +
          '<h3>Five Point Pipeline Stress Test Checklist</h3>' +
          '<ul class="check-grid-list">' +
          "<li><strong>Verified need:</strong> Buyer stated the operational cost or goal in their own words.</li>" +
          "<li><strong>Named approver:</strong> Economic buyer identified with a real access path.</li>" +
          "<li><strong>Confirmed process:</strong> Security, legal, and purchasing steps mapped on dates.</li>" +
          "<li><strong>Realistic close date:</strong> Tied to buyer timelines, never quota month end wishes.</li>" +
          "<li><strong>Honest probability:</strong> Swing deals separated so forecasts stay trustworthy.</li>" +
          "</ul></section>" +
          '<section style="margin-top:36px;">' +
          '<h2 class="section-heading">Live Roleplay Drill Cards</h2>' +
          '<p class="section-sub">Pair one seller with one coach for ten to fifteen minutes, then run the 60 second debrief immediately afterwards.</p>' +
          '<div class="cert-grid">' + drillCards + "</div>" +
          "</section>";
      }

      appEl.innerHTML =
        '<div class="course-header">' +
        '<div class="breadcrumb"><a href="#/">Courses</a><span class="sep" aria-hidden="true">/</span>Toolkit &amp; Coach Guide</div>' +
        "<h1>Field Toolkit &amp; Manager Coach Guide</h1>" +
        "<p>Original, ready to use ANASORT LEER templates, coaching drills, and debrief scorecards designed to turn course reading into repeatable team execution.</p>" +
        tabsHtml +
        "</div>" +
        '<section id="toolkit-body">' + bodyHtml + "</section>";

      document.querySelectorAll("[data-toolkit-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTab = btn.getAttribute("data-toolkit-tab");
          paint();
        });
      });

      function handleCopy(btn, text) {
        const prev = btn.textContent;
        const done = () => {
          btn.textContent = "Copied";
          btn.classList.add("btn-done");
          window.setTimeout(() => {
            btn.textContent = prev;
            btn.classList.remove("btn-done");
          }, 1600);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(() => {
            const ta = document.createElement("textarea");
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
            done();
          });
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          done();
        }
      }

      document.querySelectorAll("[data-copy-template]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const card = FIELD_TOOLKIT_CARDS.find((c) => c.id === btn.getAttribute("data-copy-template"));
          if (card) handleCopy(btn, card.copyText);
        });
      });

      document.querySelectorAll('[data-copy-raw="debrief"]').forEach((btn) => {
        btn.addEventListener("click", () => {
          const text =
            "60 Second Post Call Debrief\n1. Observed strength: Name one exact phrase or habit done well.\n2. Next shift: Name one single change to test on the very next call.\n3. Buyer truth check: Did the buyer confirm need, approver, and next dated step?\n4. Practice rep: Run that single moment once more live for 90 seconds.";
          handleCopy(btn, text);
        });
      });
    }

    paint();
  }

  function renderCourseHeader(course, activeTab, currentLessonNum) {
    return (
      '<div class="course-header">' +
      '<div class="breadcrumb"><a href="#/">Courses</a><span class="sep" aria-hidden="true">/</span>' +
      escapeHtml(course.courseNumber) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(course.certificationTier) + "</div>" +
      "<h1>" + escapeHtml(course.title) + "</h1>" +
      "<p>" + escapeHtml(course.objective) + "</p>" +
      '<div class="course-tabs" role="tablist" aria-label="Course view">' +
      '<button type="button" role="tab" class="tab-btn ' + (activeTab === "lesson" ? "is-active" : "") + '" aria-selected="' + (activeTab === "lesson") + '" data-tab-href="#/course/' + escapeHtml(course.courseId) + "/lesson/" + (currentLessonNum || 1) + '">Lessons</button>' +
      '<button type="button" role="tab" class="tab-btn ' + (activeTab === "resources" ? "is-active" : "") + '" aria-selected="' + (activeTab === "resources") + '" data-tab-href="#/course/' + escapeHtml(course.courseId) + '/resources">Resources &amp; Key Metrics</button>' +
      '<button type="button" role="tab" class="tab-btn ' + (activeTab === "json" ? "is-active" : "") + '" aria-selected="' + (activeTab === "json") + '" data-tab-href="#/json-files">JSON Files</button>' +
      "</div>" +
      "</div>"
    );
  }

  function renderLesson(course, lessonNum) {
    const progress = loadProgress();
    const courseDone = progress.completed[course.courseId] || {};
    const lesson = course.lessons.find((l) => l.lessonNumber === lessonNum) || course.lessons[0];
    const doneTotal = completedCountForCourse(progress, course.courseId);
    const pct = Math.round((doneTotal / course.lessons.length) * 100);
    const isLessonDone = Boolean(courseDone[String(lesson.lessonNumber)]);

    const lessonLinks = course.lessons
      .map((l) => {
        const active = l.lessonNumber === lesson.lessonNumber;
        const done = Boolean(courseDone[String(l.lessonNumber)]);
        return (
          '<li><a class="lesson-link ' + (active ? "is-active" : "") + '" href="#/course/' + escapeHtml(course.courseId) + "/lesson/" + l.lessonNumber + '">' +
          '<span class="lesson-num">0' + l.lessonNumber + "</span>" +
          "<span>" + escapeHtml(l.title) + (done ? '<span class="lesson-check-mark">Completed</span>' : "") + "</span>" +
          "</a></li>"
        );
      })
      .join("");

    const tocEntries = [{ id: "sec-story", label: "Opening story" }];
    (lesson.sections || []).forEach((sec, idx) => {
      tocEntries.push({ id: "sec-" + idx, label: sec.shortLabel || sec.h2 });
    });
    if (lesson.sampleScenario) tocEntries.push({ id: "sec-scenario", label: "Sample scenario" });
    if (lesson.caseStudy) tocEntries.push({ id: "sec-case", label: "Case study" });
    if (lesson.practicalExercise) tocEntries.push({ id: "sec-exercise", label: "Practical exercise" });
    if (lesson.knowledgeCheck && lesson.knowledgeCheck.length) tocEntries.push({ id: "sec-check", label: "Knowledge check (" + lesson.knowledgeCheck.length + " questions)" });
    tocEntries.push({ id: "sec-voice", label: "Voice training" });

    const tocHtml = tocEntries
      .map((entry) => '<li><a href="javascript:void(0)" data-scroll-to="' + escapeHtml(entry.id) + '">' + escapeHtml(entry.label) + "</a></li>")
      .join("");

    const outcomesList = (lesson.expectedOutcomes || [])
      .map((item) => "<li>" + escapeHtml(item) + "</li>")
      .join("");

    const objectiveAndOutcomesHtml =
      '<div class="outcomes-grid">' +
      '<div class="outcome-card"><strong>Learning objective</strong><p style="margin:0;">' + escapeHtml(lesson.learningObjective) + "</p></div>" +
      '<div class="outcome-card"><strong>Expected outcomes</strong><ul class="outcome-list">' + outcomesList + "</ul></div>" +
      "</div>";

    const roadmapHtml =
      lesson.lessonRoadmap && lesson.lessonRoadmap.length
        ? '<nav class="roadmap-card" aria-label="Progressive lesson contents">' +
          '<div class="roadmap-heading">Progressive lesson path · click any step to jump there</div>' +
          '<div class="roadmap-steps">' +
          lesson.lessonRoadmap
            .map(
              (step) =>
                '<button type="button" class="roadmap-step" data-scroll-to="' + escapeHtml(step.targetId) + '">' +
                '<span class="roadmap-step-num">' + escapeHtml(step.step) + "</span>" +
                '<span class="roadmap-step-title">' + escapeHtml(step.title) + "</span>" +
                '<span class="roadmap-step-desc">' + escapeHtml(step.summary) + "</span>" +
                "</button>"
            )
            .join("") +
          "</div></nav>"
        : "";

    function renderOpeningStory(story) {
      if (!story) return "";
      const setupItems = Array.isArray(story.setup)
        ? story.setup
        : story.setup
        ? [story.setup]
        : story.paragraphs || [];
      const setupHtml = setupItems.length
        ? '<div class="story-setup">' + setupItems.map((p) => "<p>" + escapeHtml(p) + "</p>").join("") + "</div>"
        : "";

      let dialogueHtml = "";
      if (Array.isArray(story.dialogue) && story.dialogue.length) {
        const sceneHeader = story.sceneLabel
          ? '<div class="story-scene-bar">' + escapeHtml(story.sceneLabel) + "</div>"
          : "";
        const turnsHtml = story.dialogue
          .map((turn) => {
            if (turn.type === "divider") {
              return '<div class="story-scene-divider"><span>' + escapeHtml(turn.label || "") + "</span></div>";
            }
            const side = turn.side === "rep" ? "is-rep" : turn.side === "other" ? "is-other" : "is-buyer";
            const initial = (turn.speaker || "?").trim().charAt(0).toUpperCase();
            const roleHtml = turn.role ? '<span class="story-role">' + escapeHtml(turn.role) + "</span>" : "";
            return (
              '<div class="story-turn ' + side + '">' +
              '<div class="story-avatar" aria-hidden="true">' + escapeHtml(initial) + "</div>" +
              '<div class="story-bubble">' +
              '<div class="story-meta"><strong class="story-speaker">' + escapeHtml(turn.speaker || "") + "</strong>" + roleHtml + "</div>" +
              '<p class="story-text">' + escapeHtml(turn.text || "") + "</p>" +
              "</div>" +
              "</div>"
            );
          })
          .join("");
        dialogueHtml = '<div class="story-dialogue" role="region" aria-label="Case conversation">' + sceneHeader + '<div class="story-turns">' + turnsHtml + "</div></div>";
      }

      const conclusionItems = Array.isArray(story.conclusion)
        ? story.conclusion
        : story.conclusion
        ? [story.conclusion]
        : [];
      const conclusionHtml = conclusionItems.length
        ? '<div class="story-conclusion">' +
          '<div class="story-conclusion-title">' + escapeHtml(story.conclusionTitle || "What this means before we start") + "</div>" +
          conclusionItems.map((p) => "<p>" + escapeHtml(p) + "</p>").join("") +
          "</div>"
        : "";

      return (
        '<section id="sec-story" class="story-block">' +
        '<div class="block-label">Opening story</div>' +
        "<h3>" + escapeHtml(story.title) + "</h3>" +
        setupHtml +
        dialogueHtml +
        conclusionHtml +
        "</section>"
      );
    }

    const storyHtml = renderOpeningStory(lesson.openingStory);

    const sectionsHtml = (lesson.sections || [])
      .map((sec, idx) => {
        const kicker = sec.partLabel ? '<div class="section-part-kicker">' + escapeHtml(sec.partLabel) + "</div>" : "";
        const why = sec.whyItMatters ? '<div class="section-why"><strong>Why this section matters:</strong> ' + escapeHtml(sec.whyItMatters) + "</div>" : "";
        const paras = (sec.paragraphs || []).map((p) => "<p>" + escapeHtml(p) + "</p>").join("");
        const subs = (sec.subsections || [])
          .map((sub) => {
            const sp = (sub.paragraphs || []).map((p) => "<p>" + escapeHtml(p) + "</p>").join("");
            const sv = sub.visual ? renderVisualBlock(sub.visual) : "";
            return "<h3>" + escapeHtml(sub.h3) + "</h3>" + sp + sv;
          })
          .join("");
        const comp = sec.comparison ? renderComparison(sec.comparison) : "";
        const visual = sec.visual ? renderVisualBlock(sec.visual) : "";
        const quote = sec.quote
          ? '<blockquote class="pull-quote">&ldquo;' + escapeHtml(sec.quote.text) + "&rdquo;" + (sec.quote.source ? "<cite>" + escapeHtml(sec.quote.source) + "</cite>" : "") + "</blockquote>"
          : "";
        const bridge = sec.leadsTo ? '<div class="section-bridge"><strong>What comes next:</strong> ' + escapeHtml(sec.leadsTo) + "</div>" : "";
        return (
          '<section id="sec-' + idx + '" class="prose-section">' +
          kicker +
          "<h2>" + escapeHtml(sec.h2) + "</h2>" +
          why + paras + comp + visual + subs + quote + bridge +
          "</section>"
        );
      })
      .join("");

    function renderSampleScenario(sc) {
      if (!sc) return "";
      const ctxHtml = sc.context ? "<p>" + escapeHtml(sc.context) + "</p>" : "";
      const parasHtml = (sc.paragraphs || []).map((p) => "<p>" + escapeHtml(p) + "</p>").join("");
      let dialogueHtml = "";
      if (Array.isArray(sc.dialogue) && sc.dialogue.length) {
        const isRecapField = (speaker) =>
          /^(email subject|subject|confirmed priorities|open items|next step)/i.test(String(speaker || "").trim());
        const allRecap = sc.dialogue.every((t) => isRecapField(t.speaker));
        if (allRecap) {
          dialogueHtml =
            '<div class="scenario-recap" role="region" aria-label="Post call email recap">' +
            '<dl class="scenario-recap-list">' +
            sc.dialogue
              .map(
                (item) =>
                  '<div class="scenario-recap-row">' +
                  "<dt>" + escapeHtml(String(item.speaker || "Note")) + "</dt>" +
                  "<dd>" + escapeHtml(item.line || item.text || "") + "</dd>" +
                  "</div>"
              )
              .join("") +
            "</dl></div>";
        } else {
          const isRepSpeaker = (turn) => {
            if (turn.side === "rep") return true;
            if (turn.side === "buyer" || turn.side === "other") return false;
            const s = String(turn.speaker || "").trim();
            return /^(seller|account manager|account executive|candidate|business developer|bd lead|bd specialist|commercial lead|certified seller|technical rep)\b|\bseller\b|\brep\b/i.test(s);
          };
          dialogueHtml =
            '<div class="story-dialogue" role="region" aria-label="Sample workplace dialogue"><div class="story-turns">' +
            sc.dialogue
              .map((turn) => {
                const speaker = String(turn.speaker || "Speaker");
                const isRep = isRepSpeaker(turn);
                const initial = speaker.trim().charAt(0).toUpperCase();
                const text = turn.line || turn.text || "";
                return (
                  '<div class="story-turn ' + (isRep ? "is-rep" : "is-buyer") + '">' +
                  '<div class="story-avatar" aria-hidden="true">' + escapeHtml(initial) + "</div>" +
                  '<div class="story-bubble">' +
                  '<div class="story-meta"><strong class="story-speaker">' + escapeHtml(speaker) + "</strong></div>" +
                  '<p class="story-text">' + escapeHtml(text) + "</p>" +
                  "</div></div>"
                );
              })
              .join("") +
            "</div></div>";
        }
      }
      const takeawayHtml = sc.takeaway
        ? '<div class="story-conclusion"><div class="story-conclusion-title">Scenario takeaway</div><p>' + escapeHtml(sc.takeaway) + "</p></div>"
        : "";
      return (
        '<section id="sec-scenario" class="panel-block soft">' +
        '<div class="block-label">Sample workplace scenario</div>' +
        "<h3>" + escapeHtml(sc.title) + "</h3>" +
        ctxHtml + parasHtml + dialogueHtml + takeawayHtml +
        "</section>"
      );
    }

    const scenarioHtml = renderSampleScenario(lesson.sampleScenario);

    const caseHtml = lesson.caseStudy
      ? '<section id="sec-case" class="panel-block">' +
        '<div class="block-label">Case study' + (lesson.caseStudy.context ? " · " + escapeHtml(lesson.caseStudy.context) : "") + "</div>" +
        "<h3>" + escapeHtml(lesson.caseStudy.title) + "</h3>" +
        (lesson.caseStudy.paragraphs || []).map((p) => "<p>" + escapeHtml(p) + "</p>").join("") +
        "</section>"
      : "";

    const exerciseHtml = lesson.practicalExercise
      ? '<section id="sec-exercise" class="panel-block soft">' +
        '<div class="block-label">Practical learner exercise</div>' +
        "<h3>" + escapeHtml(lesson.practicalExercise.title) + "</h3>" +
        "<p>" + escapeHtml(lesson.practicalExercise.prompt) + "</p>" +
        '<ol class="exercise-steps">' + (lesson.practicalExercise.steps || []).map((s) => "<li>" + escapeHtml(s) + "</li>").join("") + "</ol>" +
        (lesson.practicalExercise.deliverable ? '<p class="muted" style="margin-top:14px;font-family:var(--font-ui);font-size:0.88rem;"><strong>Expected output:</strong> ' + escapeHtml(lesson.practicalExercise.deliverable) + "</p>" : "") +
        "</section>"
      : "";

    const quizBucket = progress.quizAnswers[course.courseId + "-" + lesson.lessonNumber] || {};
    let answeredCount = 0;
    let correctCount = 0;
    (lesson.knowledgeCheck || []).forEach((item, qIdx) => {
      const ch = quizBucket[String(qIdx)];
      if (typeof ch === "number") {
        answeredCount += 1;
        if (ch === item.correctIndex) correctCount += 1;
      }
    });

    const quizHtml =
      lesson.knowledgeCheck && lesson.knowledgeCheck.length
        ? '<section id="sec-check" class="panel-block">' +
          '<div class="block-label">Competency check · ' + lesson.knowledgeCheck.length + " questions</div>" +
          "<h3>Check your understanding</h3>" +
          '<div class="quiz-score-bar">' +
          "<span>Answered: <strong>" + answeredCount + " / " + lesson.knowledgeCheck.length + "</strong> · Correct: <strong>" + correctCount + " / " + lesson.knowledgeCheck.length + "</strong></span>" +
          (answeredCount > 0 ? '<button type="button" class="text-btn" id="btn-reset-quiz">Reset answers</button>' : "") +
          "</div>" +
          lesson.knowledgeCheck
            .map((item, qIdx) => {
              const chosen = quizBucket[String(qIdx)];
              const hasChoice = typeof chosen === "number";
              const isCorrect = hasChoice && chosen === item.correctIndex;
              const optionsHtml = item.options
                .map((opt, oIdx) => {
                  let cls = "quiz-opt";
                  if (hasChoice) {
                    if (oIdx === item.correctIndex) cls += " is-correct";
                    else if (oIdx === chosen) cls += " is-wrong";
                  }
                  return '<button type="button" class="' + cls + '" data-quiz-q="' + qIdx + '" data-quiz-o="' + oIdx + '">' + escapeHtml(opt) + "</button>";
                })
                .join("");
              const feedbackHtml = hasChoice
                ? '<div class="quiz-feedback ' + (isCorrect ? "correct" : "wrong") + '"><strong>' + (isCorrect ? "Correct answer. " : "Review this point. ") + "</strong>" + escapeHtml(item.explanation) + "</div>"
                : "";
              return '<div class="quiz-item"><p class="quiz-q">' + (qIdx + 1) + ". " + escapeHtml(item.question) + '</p><div class="quiz-options">' + optionsHtml + "</div>" + feedbackHtml + "</div>";
            })
            .join("") +
          "</section>"
        : "";

    const summaryHtml = lesson.summary
      ? '<section class="panel-block"><div class="block-label">Lesson takeaway</div><p>' + escapeHtml(lesson.summary) + "</p></section>"
      : "";

    const prevLesson = lesson.lessonNumber > 1 ? lesson.lessonNumber - 1 : null;
    const nextLesson = lesson.lessonNumber < course.lessons.length ? lesson.lessonNumber + 1 : null;

    appEl.innerHTML =
      renderCourseHeader(course, "lesson", lesson.lessonNumber) +
      '<div class="reader-layout">' +
      '<aside class="rail" aria-label="Course lessons">' +
      '<div class="rail-title">Lessons</div>' +
      '<ul class="lesson-list">' + lessonLinks + "</ul>" +
      '<div class="progress-box">' +
      '<div class="progress-inline">' + doneTotal + " of " + course.lessons.length + " lessons completed (" + pct + "%)</div>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
      "</div></aside>" +
      '<article class="lesson-article">' +
      '<div class="lesson-meta">' + escapeHtml(course.courseNumber) + '<span class="sep" aria-hidden="true">·</span>Lesson ' + lesson.lessonNumber + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(lesson.estimatedReadMinutes) + " min read</div>" +
      '<h2 class="lesson-title">' + escapeHtml(lesson.title) + "</h2>" +
      objectiveAndOutcomesHtml +
      roadmapHtml +
      storyHtml +
      sectionsHtml +
      scenarioHtml +
      caseHtml +
      exerciseHtml +
      quizHtml +
      summaryHtml +
      '<section id="sec-voice" class="voice-lesson-panel" hidden aria-label="Voice Training practice"></section>' +
      '<div class="lesson-nav-bar">' +
      '<button type="button" id="btn-toggle-complete" class="btn-secondary ' + (isLessonDone ? "btn-done" : "") + '">' + (isLessonDone ? "Completed · mark unread" : "Mark lesson complete") + "</button>" +
      '<div class="lesson-nav-group">' +
      (prevLesson ? '<a class="btn-secondary" href="#/course/' + escapeHtml(course.courseId) + "/lesson/" + prevLesson + '">Previous lesson</a>' : "") +
      (nextLesson ? '<a class="btn-primary" href="#/course/' + escapeHtml(course.courseId) + "/lesson/" + nextLesson + '">Next lesson</a>' : '<a class="btn-primary" href="#/course/' + escapeHtml(course.courseId) + '/resources">Open Course Resources</a>') +
      "</div></div></article>" +
      '<aside class="rail toc-rail" aria-label="On this page">' +
      '<div class="rail-title">In this lesson</div>' +
      '<ul class="toc-list">' + tocHtml + "</ul>" +
      '<div class="progress-box"><a href="#/course/' + escapeHtml(course.courseId) + '/resources">PDF guides and key metrics</a></div>' +
      "</aside></div>";

    wireCourseTabs();
    hydrateLessonVoicePanel(course.courseId, lesson.lessonNumber, document.getElementById("sec-voice"));
    document.querySelectorAll("[data-scroll-to]").forEach((el) => {
      el.addEventListener("click", () => {
        const target = document.getElementById(el.getAttribute("data-scroll-to"));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    const toggleBtn = document.getElementById("btn-toggle-complete");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const st = loadProgress();
        if (!st.completed[course.courseId]) st.completed[course.courseId] = {};
        const key = String(lesson.lessonNumber);
        st.completed[course.courseId][key] = !st.completed[course.courseId][key];
        saveProgress(st);
        renderLesson(course, lesson.lessonNumber);
      });
    }

    const resetQuizBtn = document.getElementById("btn-reset-quiz");
    if (resetQuizBtn) {
      resetQuizBtn.addEventListener("click", () => {
        const st = loadProgress();
        delete st.quizAnswers[course.courseId + "-" + lesson.lessonNumber];
        saveProgress(st);
        renderLesson(course, lesson.lessonNumber);
      });
    }

    document.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qIdx = btn.getAttribute("data-quiz-q");
        const oIdx = Number(btn.getAttribute("data-quiz-o"));
        const st = loadProgress();
        const k = course.courseId + "-" + lesson.lessonNumber;
        if (!st.quizAnswers[k]) st.quizAnswers[k] = {};
        st.quizAnswers[k][qIdx] = oIdx;
        saveProgress(st);
        renderLesson(course, lesson.lessonNumber);
      });
    });
  }

  function findMatchingExternalRef(pdf, externalRefs) {
    const pTitle = String(pdf.title || "").toLowerCase();
    return (externalRefs || []).find((ref) => {
      const rTitle = String(ref.title || "").toLowerCase();
      return rTitle && (pTitle.includes(rTitle) || rTitle.includes(pTitle));
    });
  }

  let activeRenderToken = 0;

  function renderResources(course, token) {
    const resources = course.resources || {};
    const state = { filter: "all", query: "", availability: {} };
    const courseLabel = escapeHtml(course.courseNumber || ("Course " + course.courseId));

    const checks = (resources.localPdfs || []).map((pdf) => {
      const url = resolveAsset(pdf.path);
      if (!url) {
        state.availability[pdf.path] = false;
        return Promise.resolve();
      }
      return fetch(url, { method: "HEAD", cache: "no-store" })
        .then((res) => {
          const ct = String(res.headers.get("content-type") || "").toLowerCase();
          state.availability[pdf.path] = res.ok && !ct.includes("text/html");
        })
        .catch(() => {
          state.availability[pdf.path] = false;
        });
    });

    if (checks.length) {
      Promise.allSettled(checks).then(() => {
        if (token === activeRenderToken) {
          paint();
        }
      });
    }

    function paint() {
      const q = state.query.trim().toLowerCase();
      const match = (str) => !q || String(str || "").toLowerCase().includes(q);

      const showPdfs = state.filter === "all" || state.filter === "pdfs";
      const showMetrics = state.filter === "all" || state.filter === "metrics";
      const showLinks = state.filter === "all" || state.filter === "links";

      const pdfs = (resources.localPdfs || []).filter((item) => match(item.title + " " + item.description + " " + item.category));
      const metrics = (resources.keyMetrics || []).filter((item) => match(item.topic + " " + item.metric + " " + item.value + " " + item.comparison + " " + item.source));
      const extLinks = (resources.externalReferences || []).filter((item) => match(item.title + " " + item.applicationNote + " " + item.mappedLessons));

      const pdfHtml = showPdfs
        ? '<section class="metrics-section"><h2 class="section-heading">Companion Guides and Worksheets</h2>' +
          '<p class="section-sub">Reference guides and companion sheets mapped to ' + courseLabel + '. Local files open directly when present in this workspace.</p>' +
          (pdfs.length
            ? '<div class="resource-grid">' +
              pdfs
                .map((pdf) => {
                  const status = state.availability[pdf.path];
                  const extMatch = findMatchingExternalRef(pdf, resources.externalReferences);
                  let actionHtml = '<span class="muted">Checking file availability…</span>';
                  if (status === true) {
                    actionHtml = '<a class="btn-secondary" href="' + escapeHtml(resolveAsset(pdf.path)) + '" target="_blank" rel="noopener">Open guide</a>';
                  } else if (status === false) {
                    if (extMatch && extMatch.url) {
                      actionHtml = '<a class="btn-secondary" href="' + escapeHtml(extMatch.url) + '" target="_blank" rel="noopener noreferrer">Open source page</a>';
                    } else if (String(pdf.category || "").toLowerCase().includes("companion")) {
                      actionHtml = '<button type="button" class="btn-secondary" data-print-metrics="true">Print key metrics sheet</button>';
                    } else {
                      actionHtml = '<span class="muted">Local file not stored in this workspace</span>';
                    }
                  }
                  return (
                    '<article class="resource-card">' +
                    '<div class="course-meta">' + escapeHtml(pdf.category) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(pdf.pagesOrSize) + "</div>" +
                    "<h4>" + escapeHtml(pdf.title) + "</h4>" +
                    "<p>" + escapeHtml(pdf.description) + "</p>" +
                    "<div>" + actionHtml + "</div>" +
                    "</article>"
                  );
                })
                .join("") +
              "</div>"
            : '<p class="muted">No PDF guides matched your search.</p>') +
          "</section>"
        : "";

      const metricsHtml = showMetrics
        ? '<section id="res-metrics" class="metrics-section"><h2 class="section-heading">Key Metrics Reference Sheet</h2>' +
          '<p class="section-sub">All verified research figures extracted from the ' + courseLabel + ' source materials, kept cleanly together for revision and workplace reference.</p>' +
          (metrics.length
            ? '<div class="metrics-table-wrap"><table class="diagram-matrix"><thead><tr><th>Topic</th><th>Metric</th><th>Verified figure</th><th>Comparison or context</th><th>Source</th></tr></thead><tbody>' +
              metrics
                .map(
                  (m) =>
                    "<tr><td>" + escapeHtml(m.topic) + "</td><td><strong>" + escapeHtml(m.metric) + '</strong></td><td class="num">' + escapeHtml(m.value) + "</td><td>" + escapeHtml(m.comparison) + "</td><td>" + escapeHtml(m.source) + "</td></tr>"
                )
                .join("") +
              "</tbody></table></div>"
            : '<p class="muted">No metrics matched your search.</p>') +
          "</section>"
        : "";

      const linksHtml = showLinks
        ? '<section class="metrics-section"><h2 class="section-heading">Mapped Source References</h2>' +
          '<p class="section-sub">Official RAIN Group library links tied directly to ' + courseLabel + ' lessons.</p>' +
          (extLinks.length
            ? '<div class="resource-grid">' +
              extLinks
                .map(
                  (ref) =>
                    '<article class="resource-card">' +
                    '<div class="course-meta">' + escapeHtml(ref.source) + '<span class="sep" aria-hidden="true">·</span>' + escapeHtml(ref.mappedLessons) + "</div>" +
                    "<h4>" + escapeHtml(ref.title) + "</h4>" +
                    "<p>" + escapeHtml(ref.applicationNote) + "</p>" +
                    '<div><a class="btn-secondary" href="' + escapeHtml(ref.url) + '" target="_blank" rel="noopener noreferrer">Open source page</a></div>' +
                    "</article>"
                )
                .join("") +
              "</div>"
            : '<p class="muted">No external references matched your search.</p>') +
          "</section>"
        : "";

      const activeFocus = document.activeElement && document.activeElement.id === "resource-search";
      const selStart = activeFocus ? document.activeElement.selectionStart : null;
      const selEnd = activeFocus ? document.activeElement.selectionEnd : null;

      appEl.innerHTML =
        renderCourseHeader(course, "resources", 1) +
        '<div class="resource-toolbar"><div class="filter-group" role="tablist" aria-label="Filter resources">' +
        ["all", "pdfs", "metrics", "links"]
          .map((key) => {
            const labels = { all: "All resources", pdfs: "PDF guides", metrics: "Key metrics", links: "Source links" };
            return '<button type="button" class="tab-btn ' + (state.filter === key ? "is-active" : "") + '" data-res-filter="' + key + '">' + labels[key] + "</button>";
          })
          .join("") +
        '</div><input id="resource-search" class="search-input" type="search" placeholder="Search guides or metrics…" value="' + escapeHtml(state.query) + '" aria-label="Search resources" /></div>' +
        pdfHtml + metricsHtml + linksHtml;

      wireCourseTabs();
      document.querySelectorAll("[data-print-metrics]").forEach((btn) => {
        btn.addEventListener("click", () => window.print());
      });
      document.querySelectorAll("[data-res-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.filter = btn.getAttribute("data-res-filter");
          paint();
        });
      });
      const searchInput = document.getElementById("resource-search");
      if (searchInput) {
        searchInput.addEventListener("input", (ev) => {
          state.query = ev.target.value;
          paint();
          const refreshed = document.getElementById("resource-search");
          if (refreshed) {
            refreshed.focus();
            refreshed.setSelectionRange(state.query.length, state.query.length);
          }
        });
        if (activeFocus && typeof selStart === "number" && typeof selEnd === "number") {
          searchInput.focus();
          searchInput.setSelectionRange(selStart, selEnd);
        }
      }
    }

    paint();
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  }

  let crcTableCache = null;
  function getCrcTable() {
    if (crcTableCache) return crcTableCache;
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[i] = c >>> 0;
    }
    crcTableCache = table;
    return table;
  }

  function crc32(bytes) {
    const table = getCrcTable();
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function getDosDateTime(date) {
    const year = Math.max(1980, date.getFullYear());
    const dosTime =
      ((date.getHours() & 0x1f) << 11) |
      ((date.getMinutes() & 0x3f) << 5) |
      ((Math.floor(date.getSeconds() / 2)) & 0x1f);
    const dosDate =
      (((year - 1980) & 0x7f) << 9) |
      (((date.getMonth() + 1) & 0x0f) << 5) |
      (date.getDate() & 0x1f);
    return { dosTime, dosDate };
  }

  // Zero-dependency standard ZIP builder (STORE mode, UTF-8 names, CRC32)
  function createZipBlob(files) {
    const encoder = new TextEncoder();
    const { dosTime, dosDate } = getDosDateTime(new Date());
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = file.data;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + size;
    }

    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function renderJsonFiles(catalogue, token) {
    const readyCourses = (catalogue.courses || []).filter((c) => c.status === "ready");
    const entries = [
      {
        id: "catalogue",
        filename: "catalogue.json",
        url: "./courses/catalogue.json",
        label: "Programme Index",
        title: "Course Catalogue & Certifications",
        detail: "Master list of all " + readyCourses.length + " ready courses, titles, descriptions, and certification tiers.",
      },
      ...readyCourses.map((c) => {
        const cleanFile = String(c.jsonFile || ("./courses/course-" + c.courseId + ".json"));
        const filename = cleanFile.split("/").pop() || ("course-" + c.courseId + ".json");
        return {
          id: "course-" + c.courseId,
          filename,
          url: cleanFile,
          label: c.courseNumber + " · " + c.lessonCount + " lessons",
          title: c.title,
          detail: c.certification + " · Full lessons, opening dialogues, diagrams, quizzes, metrics, and resource metadata.",
        };
      }),
    ];

    const rowsHtml = entries
      .map(
        (entry) =>
          '<div class="json-row" data-json-id="' + escapeHtml(entry.id) + '">' +
          '<div class="json-row-main">' +
          '<div class="json-row-meta">' +
          '<span class="json-filename">' + escapeHtml(entry.filename) + "</span>" +
          '<span class="sep" aria-hidden="true">·</span>' +
          '<span>' + escapeHtml(entry.label) + "</span>" +
          '<span class="sep" aria-hidden="true">·</span>' +
          '<span class="json-size" data-size-for="' + escapeHtml(entry.id) + '">Measuring…</span>' +
          "</div>" +
          "<h3>" + escapeHtml(entry.title) + "</h3>" +
          "<p>" + escapeHtml(entry.detail) + "</p>" +
          "</div>" +
          '<div class="json-row-actions">' +
          '<button type="button" class="btn-secondary" data-download-json="' + escapeHtml(entry.id) + '">Download</button>' +
          "</div>" +
          "</div>"
      )
      .join("");

    appEl.innerHTML =
      '<div class="course-header">' +
      '<div class="breadcrumb"><a href="#/">Courses</a><span class="sep" aria-hidden="true">/</span>JSON Files</div>' +
      "<h1>JSON Files</h1>" +
      "<p>Download any course JSON individually or bundle all " + entries.length + " JSON files into one lightweight ZIP archive. No heavy PDF files are included so you can share the curriculum cleanly with another tool or platform.</p>" +
      '<div class="json-toolbar">' +
      '<button type="button" class="btn-primary" id="btn-download-all-json">Download All JSONs (.zip)</button>' +
      '<span class="json-summary" id="json-total-summary">' + entries.length + " JSON files · PDFs excluded</span>" +
      '<span class="json-status" id="json-action-status" role="status" aria-live="polite"></span>' +
      "</div>" +
      "</div>" +
      '<section aria-label="Available JSON files">' +
      '<div class="json-list">' + rowsHtml + "</div>" +
      "</section>";

    const sizeMap = {};
    const rawCache = {};
    const statusEl = document.getElementById("json-action-status");
    const summaryEl = document.getElementById("json-total-summary");
    const downloadAllBtn = document.getElementById("btn-download-all-json");

    function setStatus(message, isError) {
      if (!statusEl) return;
      statusEl.textContent = message;
      statusEl.classList.toggle("is-error", Boolean(isError));
    }

    async function fetchRawBytes(entry) {
      if (rawCache[entry.id]) return rawCache[entry.id];
      const res = await fetch(entry.url, { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Could not download " + entry.filename + " (status " + res.status + ")");
      }
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      rawCache[entry.id] = bytes;
      sizeMap[entry.id] = bytes.length;
      const sizeEl = document.querySelector('[data-size-for="' + entry.id + '"]');
      if (sizeEl) sizeEl.textContent = formatBytes(bytes.length);
      return bytes;
    }

    Promise.all(
      entries.map((entry) =>
        fetchRawBytes(entry).catch(() => {
          const sizeEl = document.querySelector('[data-size-for="' + entry.id + '"]');
          if (sizeEl) sizeEl.textContent = "Unavailable";
        })
      )
    ).then(() => {
      if (token !== activeRenderToken) return;
      const totalBytes = Object.values(sizeMap).reduce((sum, n) => sum + n, 0);
      if (summaryEl && totalBytes > 0) {
        summaryEl.textContent = entries.length + " JSON files · " + formatBytes(totalBytes) + " total · PDFs excluded";
      }
    });

    document.querySelectorAll("[data-download-json]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-download-json");
        const entry = entries.find((e) => e.id === id);
        if (!entry) return;
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = "Preparing…";
        setStatus("", false);
        try {
          const bytes = await fetchRawBytes(entry);
          triggerDownload(new Blob([bytes], { type: "application/json;charset=utf-8" }), entry.filename);
          setStatus("Downloaded " + entry.filename + ".", false);
        } catch (err) {
          setStatus(err instanceof Error ? err.message : "Download failed.", true);
        } finally {
          btn.disabled = false;
          btn.textContent = originalText;
        }
      });
    });

    if (downloadAllBtn) {
      downloadAllBtn.addEventListener("click", async () => {
        const originalText = downloadAllBtn.textContent;
        downloadAllBtn.disabled = true;
        downloadAllBtn.textContent = "Building ZIP…";
        setStatus("Bundling " + entries.length + " JSON files…", false);
        try {
          const zipEntries = [];
          for (const entry of entries) {
            const bytes = await fetchRawBytes(entry);
            zipEntries.push({ name: entry.filename, data: bytes });
          }
          const zipBlob = createZipBlob(zipEntries);
          const zipName = "anasort-leer-json-files.zip";
          triggerDownload(zipBlob, zipName);
          setStatus("Downloaded " + zipName + " (" + zipEntries.length + " files, " + formatBytes(zipBlob.size) + ").", false);
        } catch (err) {
          setStatus(err instanceof Error ? err.message : "Could not build ZIP file.", true);
        } finally {
          downloadAllBtn.disabled = false;
          downloadAllBtn.textContent = originalText;
        }
      });
    }
  }

  function wireCourseTabs() {
    document.querySelectorAll("[data-tab-href]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.location.hash = btn.getAttribute("data-tab-href");
      });
    });
  }

  async function render() {
    const token = ++activeRenderToken;
    const route = parseRoute();
    updateNavHighlight(route.view, route.courseId);

    try {
      const catalogue = await getCatalogue();
      if (token !== activeRenderToken) return;
      if (route.view === "catalogue") {
        renderCatalogue(catalogue);
        window.scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      if (route.view === "certifications") {
        renderCertifications(catalogue, token, route.certId);
        window.scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      if (route.view === "toolkit") {
        renderToolkit(route.tab);
        window.scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      if (route.view === "json") {
        renderJsonFiles(catalogue, token);
        window.scrollTo({ top: 0, behavior: "instant" });
        return;
      }
      const meta = catalogue.courses.find((c) => c.courseId === route.courseId);
      if (!meta || meta.status !== "ready") {
        renderError("That course was not found. All nine courses (Courses 01 through 09) are ready to review now.");
        return;
      }
      appEl.innerHTML = '<div class="state-box"><p class="muted">Loading ' + escapeHtml(meta.courseNumber) + "…</p></div>";
      const course = await getCourse(meta.courseId, meta);
      if (token !== activeRenderToken) return;
      if (route.view === "resources") {
        renderResources(course, token);
      } else {
        renderLesson(course, route.lessonNum);
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      if (token !== activeRenderToken) return;
      renderError(err instanceof Error ? err.message : "Could not load course content.");
    }
  }

  if (printBtn) {
    printBtn.addEventListener("click", () => {
      if (document.querySelector(".certificate-frame")) {
        printCertificate();
      } else {
        window.print();
      }
    });
  }

  window.addEventListener("hashchange", render);
  render();
})();
