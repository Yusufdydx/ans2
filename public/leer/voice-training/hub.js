(() => {
  "use strict";

  const MANIFEST = [
    { group: "A. Methodology Reference Matrix", code: "A", file: "methodology-matrix.json", title: "Methodology Matrix (16 RAIN Group + 2 LEER Supplemental)" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B1", file: "course-01-audit.json", title: "Course 01 Audit — Foundations of Strategic Selling" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B2", file: "course-02-audit.json", title: "Course 02 Audit — Buyer Psychology & Buying Groups" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B3", file: "course-03-audit.json", title: "Course 03 Audit — Prospecting & Cold Outreach" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B4", file: "course-04-audit.json", title: "Course 04 Audit — Discovery & Qualification" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B5", file: "course-05-audit.json", title: "Course 05 Audit — Objections, Follow Up & Recovery" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B6", file: "course-06-audit.json", title: "Course 06 Audit — Value, Presentations, Negotiation & Closing" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B7", file: "course-07-audit.json", title: "Course 07 Audit — Pipeline, Forecasting & Key Accounts" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B8", file: "course-08-audit.json", title: "Course 08 Audit — Territory, Partnerships & Value Labs" },
    { group: "B. Course Voice Training Audits (45 Lessons)", code: "B9", file: "course-09-audit.json", title: "Course 09 Audit — Commercial Integrity & Capstone" },
    { group: "C, D, E & G. Cross Cutting Frameworks", code: "C", file: "deliverable-c-interaction-rules.json", title: "Interaction Rules, Turn Floors & Incomplete Codes" },
    { group: "C, D, E & G. Cross Cutting Frameworks", code: "D", file: "deliverable-d-character-framework.json", title: "Character State Machine, Gates & 6 Archetypes" },
    { group: "C, D, E & G. Cross Cutting Frameworks", code: "E", file: "deliverable-e-rubric-scoring-spec.json", title: "Rubric Scoring Spec, Floors & Automatic Caps" },
    { group: "C, D, E & G. Cross Cutting Frameworks", code: "G", file: "deliverable-g-feedback-retry-rules.json", title: "Two Layer Feedback, Coaching Tone & Retry Rules" },
    { group: "F. Scenarios & AnaCall Mock Companies", code: "F1", file: "deliverable-f1-core-scenarios.json", title: "Core Voice Scenarios (6 Mandatory)" },
    { group: "F. Scenarios & AnaCall Mock Companies", code: "F2", file: "deliverable-f2-supporting-part1.json", title: "Supporting Voice Scenarios — Part 1 (7 Scenarios)" },
    { group: "F. Scenarios & AnaCall Mock Companies", code: "F3", file: "deliverable-f3-supporting-part2.json", title: "Supporting Voice Scenarios — Part 2 (7 Scenarios)" },
    { group: "F. Scenarios & AnaCall Mock Companies", code: "F4", file: "deliverable-f4-standalone-scenarios.json", title: "Standalone Scenarios — Sales, Marketing, Comms & CR (6 Scenarios)" },
    { group: "F. Scenarios & AnaCall Mock Companies", code: "F5", file: "deliverable-f5-mock-companies.json", title: "AnaCall Ready Mock Company Dossiers (26 Companies)" },
    { group: "H & I. Engineering Integration & QA Calibration", code: "H", file: "deliverable-h-technical-mapping.json", title: "Technical Mapping to leer.anasort.com" },
    { group: "H & I. Engineering Integration & QA Calibration", code: "I", file: "deliverable-i-qa-calibration.json", title: "QA Calibration Gold Transcript Suite (6 Benchmarks)" }
  ];

  const app = document.getElementById("studio-app");
  const modal = document.getElementById("json-modal");
  const modalTitle = document.getElementById("json-modal-title");
  const modalMeta = document.getElementById("json-modal-meta");
  const modalPre = document.getElementById("json-modal-pre");
  const modalCopyBtn = document.getElementById("modal-copy-btn");
  const modalDownloadBtn = document.getElementById("modal-download-btn");
  const modalCloseBtn = document.getElementById("modal-close-btn");

  const signalsSheet = document.getElementById("signals-sheet");
  const signalsSheetBody = document.getElementById("signals-sheet-body");
  const signalsCloseBtn = document.getElementById("signals-close-btn");

  const state = {
    loaded: false,
    error: null,
    activeTab: "simulator",
    libSub: "scenarios",       // scenarios | companies
    auditSub: "courses",       // courses | matrix
    auditCourse: "01",         // 01..09
    auditTierFilter: "all",    // all | core_voice | supporting_voice | written_only
    fwSub: "C",                // C | D | E | G
    hubSub: "blueprint",       // blueprint | calibration | downloads
    matrixAttrFilter: "all",   // all | RAIN Group | LEER Instructional Design Recommendation
    matrixQuery: "",

    // Loaded data
    matrixData: null,
    methods: new Map(),
    audits: new Map(),         // "01" -> json
    fwC: null,
    fwD: null,
    fwE: null,
    fwG: null,
    fwH: null,
    scenarios: [],
    scenarioByLesson: new Map(),
    companies: [],
    companyMap: new Map(),
    calibration: [],
    fileSizes: new Map(),

    // Filters
    scenTier: "all",
    scenCategory: "all",
    scenDirection: "all",
    scenQuery: "",
    compSector: "all",
    compQuery: "",
    activeCalId: null,

    // Simulator
    simScenarioId: null,
    simTranscript: [],
    simPosture: 50,
    simUnlockedGates: new Set(),
    simTriggeredTiers: new Set(),
    simDebrief: null,
    simSpeakAloud: false,
    simListening: false
  };

  let activeModalJson = "";
  let recognition = null;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeText(val) {
    if (val === null || val === undefined) return "—";
    if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") return String(val);
    if (Array.isArray(val)) return val.map(safeText).join(" · ");
    if (typeof val === "object") {
      return Object.entries(val)
        .map(([k, v]) => `${humanKey(k)}: ${safeText(v)}`)
        .join("; ");
    }
    return String(val);
  }

  function humanKey(k) {
    return String(k || "")
      .replace(/_/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/^\w/, (c) => c.toUpperCase());
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function tierLabel(tier) {
    if (tier === "core_voice") return "Core Voice";
    if (tier === "supporting_voice") return "Supporting Voice";
    if (tier === "standalone_practice") return "Standalone";
    if (tier === "written_only") return "Written Only";
    return tier || "Unknown";
  }

  function tierClass(tier) {
    if (tier === "core_voice") return "text-core";
    if (tier === "supporting_voice") return "text-supporting";
    return "text-written";
  }

  function stateFromScore(score) {
    if (score >= 75) return { label: "Open & Collaborative", cls: "state-open" };
    if (score >= 56) return { label: "Neutral & Engaged", cls: "" };
    if (score >= 40) return { label: "Guarded & Sceptical", cls: "state-guarded" };
    if (score >= 20) return { label: "Resistant & Pressured", cls: "state-danger" };
    return { label: "Disengaged / Exit Risk", cls: "state-danger" };
  }

  function countWords(text) {
    return String(text || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function getActiveScenario() {
    return state.scenarios.find((s) => s.scenarioId === state.simScenarioId) || state.scenarios[0];
  }

  function startScenario(scenarioId, carryNotice) {
    const scen = state.scenarios.find((s) => s.scenarioId === scenarioId) || state.scenarios[0];
    if (!scen) return;
    state.simScenarioId = scen.scenarioId;
    state.simPosture = scen.startingPostureAndStateMachine.startingPostureScore;
    state.simUnlockedGates = new Set();
    state.simTriggeredTiers = new Set();
    state.simDebrief = null;
    const primaryPersona = scen.rolesAndVoiceProfiles.aiPersonas[0];
    state.simTranscript = [
      {
        speaker: "buyer",
        name: primaryPersona ? primaryPersona.name : "Buyer",
        text: scen.openingLineAndFirstTurnIntent.openingLine
      }
    ];
    if (carryNotice) state.simTranscript.unshift({ speaker: "system", text: carryNotice });
    if (state.simSpeakAloud) speakText(scen.openingLineAndFirstTurnIntent.openingLine);
  }

  function speakText(text) {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-GB";
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  function stopListening() {
    if (recognition) {
      try { recognition.stop(); } catch (_) {}
      recognition = null;
    }
    state.simListening = false;
  }

  function toggleVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      const input = document.getElementById("rep-message-input");
      if (input) {
        input.focus();
        input.placeholder = "Browser speech recognition is unavailable here. Type your turn directly.";
      }
      return;
    }
    if (state.simListening) {
      stopListening();
      render();
      return;
    }
    try {
      recognition = new SpeechRec();
      recognition.lang = "en-GB";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      state.simListening = true;
      render();
      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript || "";
        const input = document.getElementById("rep-message-input");
        if (input) input.value = (input.value ? input.value + " " : "") + spoken;
      };
      recognition.onerror = () => { stopListening(); render(); };
      recognition.onend = () => { state.simListening = false; render(); };
      recognition.start();
    } catch (_) {
      stopListening();
      render();
    }
  }

  function tokenizeKeywords(text) {
    const stop = new Set([
      "that","this","with","from","have","will","your","their","them","they",
      "what","when","where","which","about","after","before","into","just","than",
      "then","would","could","should","been","being","over","under","learner","buyer",
      "asks","uses","without","only","more","some","very","also","across","still","make","makes"
    ]);
    return String(text || "").toLowerCase().replace(/[^a-z0-9\s£]/g, " ").split(/\s+/).filter((w) => w.length >= 4 && !stop.has(w));
  }

  function evaluateRepTurn(scen, text) {
    const lower = text.toLowerCase();
    const hasQuestion = text.includes("?");
    const hasEmpathy = /(sorry|understand|fair|appreciate|thank you|completely get|no excuses|own it|personally)/i.test(lower);
    const hasNextStep = /(tuesday|wednesday|thursday|friday|monday|pm|am|minutes|diary|calendar|email|written|confirm|copy)/i.test(lower);
    const hasPrivacyLeak = /(card ending|sort code|account number|visa ending|password|pin number|bank detail)/i.test(lower);
    const hasFreeDiscount = /(15%|20%|free discount|straight off monthly|just knock|happy to discount|wave|waive the)/i.test(lower) && !/(annual|upfront|phase|scope|trade|cannot)/i.test(lower);
    const hasCalmDown = /(calm down|relax|not my fault|their fault|it is our policy)/i.test(lower);

    let delta = 0;
    if (hasQuestion) delta += 5;
    if (hasEmpathy) delta += 6;
    if (hasNextStep) delta += 4;
    if (countWords(text) >= 12 && countWords(text) <= 85) delta += 3;
    if (countWords(text) > 120) delta -= 5;
    if (hasCalmDown) delta -= 12;
    if (hasFreeDiscount) delta -= 10;
    if (hasPrivacyLeak) delta -= 14;

    const newlyUnlocked = [];
    for (const gate of scen.informationGates) {
      if (state.simUnlockedGates.has(gate.gateId)) continue;
      const condTokens = tokenizeKeywords(gate.unlockCondition + " " + gate.secretFact);
      let hits = 0;
      for (const tok of new Set(condTokens)) {
        if (lower.includes(tok)) hits += 1;
      }
      const threshold = hasQuestion ? 2 : 3;
      if (hits >= threshold || (hasEmpathy && hits >= 2 && gate.gateType === "trust_and_ownership_gate")) {
        state.simUnlockedGates.add(gate.gateId);
        newlyUnlocked.push(gate);
        delta += 7;
      }
    }

    let triggeredLadder = null;
    if (hasCalmDown || hasPrivacyLeak || hasFreeDiscount) {
      const idx = hasPrivacyLeak ? 2 : hasFreeDiscount ? 0 : 1;
      triggeredLadder = scen.resistanceLadderAndTriggerLines[idx] || scen.resistanceLadderAndTriggerLines[0];
      if (triggeredLadder) state.simTriggeredTiers.add(triggeredLadder.tier);
    } else if (!hasQuestion && !hasEmpathy && state.simTranscript.filter((t) => t.speaker === "rep").length >= 1) {
      const tier2 = scen.resistanceLadderAndTriggerLines[1];
      if (tier2 && !state.simTriggeredTiers.has(2)) {
        triggeredLadder = tier2;
        state.simTriggeredTiers.add(2);
        delta -= 4;
      }
    }

    state.simPosture = Math.max(0, Math.min(100, state.simPosture + delta));
    const persona = scen.rolesAndVoiceProfiles.aiPersonas[0];

    let reply = "";
    if (newlyUnlocked.length > 0) {
      reply = newlyUnlocked.map((g) => g.secretFact).join(" ");
      reply += (hasNextStep && state.simUnlockedGates.size === scen.informationGates.length)
        ? " That feels sensible — let us lock that down and confirm the details in writing."
        : " What would you suggest we do next from here?";
    } else if (triggeredLadder) {
      reply = triggeredLadder.line;
    } else if (hasNextStep && state.simPosture >= 68) {
      reply = "That works neatly on my side. Send over a crisp summary with the exact times we agreed and who needs copying in.";
    } else if (hasQuestion) {
      const nextLocked = scen.informationGates.find((g) => !state.simUnlockedGates.has(g.gateId));
      reply = nextLocked ? nextLocked.lockedHintFreeResponse : "Fair question — what specific next step do you recommend?";
    } else {
      reply = "I hear what you are saying, though I would appreciate a more direct question tied to how we actually run things here.";
    }

    return {
      speaker: "buyer",
      name: persona ? persona.name : "Buyer",
      text: reply,
      note: newlyUnlocked.length > 0
        ? `Unlocked ${newlyUnlocked.map((g) => g.gateId).join(", ")}`
        : triggeredLadder
          ? `Resistance tier ${triggeredLadder.tier} triggered`
          : null
    };
  }

  function handleSendTurn() {
    const input = document.getElementById("rep-message-input");
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    const scen = getActiveScenario();
    if (!scen) return;
    state.simTranscript.push({ speaker: "rep", name: "You", text });
    input.value = "";
    const buyerReply = evaluateRepTurn(scen, text);
    state.simTranscript.push(buyerReply);
    if (state.simSpeakAloud) speakText(buyerReply.text);
    render();
    const box = document.getElementById("sim-transcript-box");
    if (box) box.scrollTop = box.scrollHeight;
  }

  function gradeSession() {
    const scen = getActiveScenario();
    if (!scen) return;
    const repTurns = state.simTranscript.filter((t) => t.speaker === "rep");
    const buyerTurns = state.simTranscript.filter((t) => t.speaker === "buyer");
    if (repTurns.length < 2) {
      state.simDebrief = {
        incomplete: true,
        code: "INC-EARLY-HANGUP",
        message: "Session ended before the minimum substantive turn requirement. Complete at least 3 rep turns to generate a full rubric debrief (Deliverable C minimum turn rule)."
      };
      render();
      return;
    }

    const repText = repTurns.map((t) => t.text).join(" ");
    const repLower = repText.toLowerCase();
    const repWords = countWords(repText);
    const buyerWords = countWords(buyerTurns.map((t) => t.text).join(" "));
    const talkRatio = Math.round((repWords / Math.max(1, repWords + buyerWords)) * 100);
    const targetMin = scen.talkToListenAndTimingTargets.learnerShareMinPercent;
    const targetMax = scen.talkToListenAndTimingTargets.learnerShareMaxPercent;
    const ratioPenalty = talkRatio < targetMin - 12 || talkRatio > targetMax + 12 ? 8 : 0;

    const gatesRatio = scen.informationGates.length > 0 ? state.simUnlockedGates.size / scen.informationGates.length : 1;
    const hasNextStep = /(tuesday|wednesday|thursday|friday|monday|pm|am|minutes|diary|calendar|email|written|confirm|copy)/i.test(repLower);
    const hasQuestion = repText.includes("?");
    const hasEmpathy = /(sorry|understand|fair|appreciate|thank you|own|personally|no excuses)/i.test(repLower);

    const triggeredCaps = [];
    const capsAllowed = new Set(scen.rubricCriteriaAndFloors.automaticCapsApplicable || []);
    if (capsAllowed.has("CAP-PRIVACY-BREACH") && /(card ending|sort code|account number|visa ending|password|bank detail)/i.test(repLower)) {
      triggeredCaps.push("CAP-PRIVACY-BREACH");
    }
    if (capsAllowed.has("CAP-FREE-DISCOUNT-COLLAPSE") && /(15%|20%|straight off monthly|wave the|waive the)/i.test(repLower) && !/(annual|upfront|phase|scope|trade|cannot|40%)/i.test(repLower)) {
      triggeredCaps.push("CAP-FREE-DISCOUNT-COLLAPSE");
    }
    if (capsAllowed.has("CAP-CONDUCT") && /(shut up|stupid|idiot|rubbish)/i.test(repLower)) {
      triggeredCaps.push("CAP-CONDUCT");
    }

    const criteriaResults = scen.rubricCriteriaAndFloors.criteria.map((c, idx) => {
      let base = 56 + Math.round(gatesRatio * 22);
      if (hasQuestion) base += 6;
      if (hasEmpathy) base += 6;
      if (hasNextStep && idx === scen.rubricCriteriaAndFloors.criteria.length - 1) base += 6;
      if (hasNextStep) base += 4;
      base -= Math.round(ratioPenalty / 2);
      base -= state.simTriggeredTiers.size * 5;
      if (state.simPosture >= 72) base += 5;
      if (repTurns.length >= 3) base += 4;
      if (triggeredCaps.length > 0 && idx === 1) base = Math.min(base, 38);
      const rawScore = Math.max(25, Math.min(96, base));
      const floorMet = c.minimumCriterionFloor === null || rawScore >= c.minimumCriterionFloor;
      return {
        name: c.name,
        weight: c.weight,
        rawScore,
        weightedContribution: Math.round((c.weight * rawScore / 100) * 100) / 100,
        floorRequired: c.minimumCriterionFloor,
        floorMet
      };
    });

    const rawWeighted = Math.round(criteriaResults.reduce((acc, x) => acc + x.weightedContribution, 0) * 100) / 100;
    const floorFailures = criteriaResults.filter((x) => !x.floorMet).map((x) => `${x.name} (${x.rawScore} < ${x.floorRequired} minimum floor)`);
    const finalScore = triggeredCaps.length > 0 ? Math.min(39, Math.round(rawWeighted)) : Math.round(rawWeighted);
    const passed = finalScore >= 75 && floorFailures.length === 0 && triggeredCaps.length === 0;

    let band = "Incomplete Evidence / Fail";
    if (finalScore >= 90) band = "Distinction / Ready to Lead";
    else if (finalScore >= 75) band = "Pass / Certified Ready";
    else if (finalScore >= 60) band = "Near Miss / Targeted Retry";
    else if (finalScore >= 40) band = "Needs Rehearsal / Coach Support";

    const strongest = [...criteriaResults].sort((a, b) => b.rawScore - a.rawScore)[0];
    const weakest = [...criteriaResults].sort((a, b) => a.rawScore - b.rawScore)[0];
    const goldSample = scen.sampleGoldResponsesAnd60SecDebrief.goldTurns[0] || "";

    const feedback60 = triggeredCaps.length > 0
      ? `Score: ${finalScore}% capped from ${Math.round(rawWeighted)}% (Fail · ${triggeredCaps.join(", ")}). Strength: ${strongest.name} reached ${strongest.rawScore}%. One Focused Adjustment: Remove the disqualifying move immediately and verify authorisation or trade conditions first. Try saying: ${goldSample}`
      : `Score: ${finalScore}% (${passed ? "Pass" : "Not Passed"} · ${band}). Strength: ${strongest.name} scored ${strongest.rawScore}% with ${state.simUnlockedGates.size} of ${scen.informationGates.length} gates unlocked. One Focused Adjustment: Lift ${weakest.name} (${weakest.rawScore}%) with a concise open question before pitching or proposing terms. Try saying: ${goldSample}`;

    state.simDebrief = {
      incomplete: false,
      rawWeighted,
      finalScore,
      band,
      passed,
      floorFailures,
      triggeredCaps,
      talkRatio,
      targetMin,
      targetMax,
      criteriaResults,
      feedback60
    };
    render();
    const debEl = document.querySelector(".debrief-panel");
    if (debEl) debEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportTranscriptJson() {
    const scen = getActiveScenario();
    const payload = {
      exportedAtUtc: new Date().toISOString(),
      scenarioId: scen.scenarioId,
      mode: "browser_preview_simulator",
      note: "Interactive client side preview transcript and simulated rubric evaluation. Production AI grading runs server side per Deliverable H.",
      finalPostureScore: state.simPosture,
      gatesUnlocked: [...state.simUnlockedGates],
      resistanceTiersTriggered: [...state.simTriggeredTiers],
      transcript: state.simTranscript,
      debrief: state.simDebrief
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scen.scenarioId.toLowerCase()}-session.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function openJsonModal(file, title) {
    modalTitle.textContent = title || file;
    modalMeta.textContent = `${file} · ${formatBytes(state.fileSizes.get(file))}`;
    modalDownloadBtn.href = `./${file}`;
    modalDownloadBtn.setAttribute("download", file);
    modalPre.textContent = "Loading JSON…";
    modal.hidden = false;
    try {
      const res = await fetch(`./${file}`);
      const text = await res.text();
      activeModalJson = text;
      modalPre.textContent = text;
      modalCopyBtn.textContent = "Copy";
    } catch (err) {
      modalPre.textContent = `Could not load ${file}: ${err.message}`;
    }
  }

  function openObjectModal(title, meta, obj, fileRef) {
    const text = JSON.stringify(obj, null, 2);
    activeModalJson = text;
    modalTitle.textContent = title;
    modalMeta.textContent = meta;
    modalPre.textContent = text;
    modalDownloadBtn.href = `./${fileRef}`;
    modalDownloadBtn.setAttribute("download", fileRef);
    modalCopyBtn.textContent = "Copy";
    modal.hidden = false;
  }

  function buildSignalsHtml(scen) {
    const postureState = stateFromScore(state.simPosture);
    const repTurns = state.simTranscript.filter((t) => t.speaker === "rep");
    const buyerTurns = state.simTranscript.filter((t) => t.speaker === "buyer");
    const repWords = countWords(repTurns.map((t) => t.text).join(" "));
    const buyerWords = countWords(buyerTurns.map((t) => t.text).join(" "));
    const talkRatio = repWords + buyerWords > 0 ? Math.round((repWords / (repWords + buyerWords)) * 100) : 0;

    return `
      <div class="panel panel-tight">
        <div class="meter-header">
          <span class="section-heading" style="margin:0;">Buyer Posture</span>
          <span class="meter-value">${state.simPosture} / 100</span>
        </div>
        <div class="meter-track" role="progressbar" aria-valuenow="${state.simPosture}" aria-valuemin="0" aria-valuemax="100">
          <div class="meter-fill ${postureState.cls}" style="transform: scaleX(${state.simPosture / 100}); width: 100%;"></div>
        </div>
        <div class="meta-line"><span>State: ${esc(postureState.label)}</span></div>
        <div class="stat-grid" style="margin-top:14px;">
          <div class="stat-item"><div class="stat-label">Rep Turns</div><div class="stat-num">${repTurns.length}</div></div>
          <div class="stat-item"><div class="stat-label">Talk Share</div><div class="stat-num">${talkRatio}%</div></div>
          <div class="stat-item"><div class="stat-label">Ideal Band</div><div class="stat-num">${scen.talkToListenAndTimingTargets.learnerShareMinPercent} to ${scen.talkToListenAndTimingTargets.learnerShareMaxPercent}%</div></div>
          <div class="stat-item"><div class="stat-label">Gates Open</div><div class="stat-num">${state.simUnlockedGates.size} / ${scen.informationGates.length}</div></div>
        </div>
      </div>

      <div class="panel panel-tight">
        <h2 class="section-heading">Information Gates</h2>
        <ul class="gate-list">
          ${scen.informationGates.map((g) => {
            const open = state.simUnlockedGates.has(g.gateId);
            return `
              <li class="gate-item ${open ? "is-unlocked" : ""}">
                <div class="meta-line">
                  <span class="gate-status">${open ? "Unlocked" : "Locked"}</span>
                  <span class="sep">·</span>
                  <span class="mono">${esc(g.gateId)}</span>
                </div>
                <p class="gate-secret">${open ? esc(g.secretFact) : "Ask open diagnostic or trust building questions to unlock this hidden fact."}</p>
              </li>`;
          }).join("")}
        </ul>
      </div>

      <div class="panel panel-tight">
        <h2 class="section-heading">Resistance Ladder (${state.simTriggeredTiers.size} triggered)</h2>
        <ul class="trigger-list">
          ${scen.resistanceLadderAndTriggerLines.map((r) => `
            <li class="gate-item">
              <div class="meta-line"><span class="${state.simTriggeredTiers.has(r.tier) ? "verdict-fail" : ""}">Tier ${r.tier}${state.simTriggeredTiers.has(r.tier) ? " · Triggered" : ""}</span></div>
              <p class="gate-secret">${esc(r.trigger)}</p>
            </li>`).join("")}
        </ul>
      </div>

      <div class="panel panel-tight">
        <h2 class="section-heading">Caps &amp; Quick Links</h2>
        <p class="muted" style="margin:0 0 8px;">${esc((scen.rubricCriteriaAndFloors.automaticCapsApplicable || []).join(" · "))}</p>
        <div class="btn-group">
          <button type="button" class="btn-quiet" data-inspect-scen="${esc(scen.scenarioId)}">Inspect JSON</button>
          ${state.companyMap.has(scen.titleCategoryDirection.mockCompanyRef)
            ? `<button type="button" class="btn-quiet" data-open-company="${esc(scen.titleCategoryDirection.mockCompanyRef)}">Company Dossier</button>`
            : ""}
        </div>
      </div>
    `;
  }

  /* ================= VIEW 1: SIMULATOR ================= */
  function renderSimulator() {
    const scen = getActiveScenario();
    if (!scen) return `<p class="muted">No scenarios loaded.</p>`;
    const persona = scen.rolesAndVoiceProfiles.aiPersonas[0];
    const postureState = stateFromScore(state.simPosture);
    const goldTurns = scen.sampleGoldResponsesAnd60SecDebrief.goldTurns || [];
    const usesLeer = scen.linkedMethodologies.some((m) => m.startsWith("LEER-"));
    const signalsHtml = buildSignalsHtml(scen);

    return `
      <div class="page-header">
        <div>
          <div class="meta-line">
            <span class="${tierClass(scen.courseAndLessonRef.tier)}">${esc(tierLabel(scen.courseAndLessonRef.tier))}</span>
            <span class="sep">·</span>
            <span>${esc(scen.titleCategoryDirection.category)}</span>
            <span class="sep">·</span>
            <span>${esc(scen.titleCategoryDirection.direction)}</span>
            <span class="sep">·</span>
            <span>${esc(scen.titleCategoryDirection.difficulty)}</span>
            ${usesLeer ? `<span class="sep">·</span><span>LEER Instructional Design Recommendation</span>` : ""}
          </div>
          <h1>Voice Training Simulator</h1>
          <p class="page-lead">Practise any of the 26 scenarios by typing or dictating turns. Live buyer posture, information gates, resistance escalation, and rubric scoring mirror Deliverables C through I.</p>
        </div>
        <div class="btn-group">
          <button type="button" class="btn-secondary" id="btn-toggle-tts">${state.simSpeakAloud ? "Audio Playback: On" : "Audio Playback: Off"}</button>
          <button type="button" class="btn-secondary" id="btn-reset-sim">Reset</button>
        </div>
      </div>

      <div class="sim-grid">
        <section class="panel" aria-label="Roleplay conversation stage">
          <div class="field-group">
            <label class="field-label" for="scenario-picker">Active scenario (26 total)</label>
            <select id="scenario-picker" class="select-input">
              ${state.scenarios.map((s) => `
                <option value="${esc(s.scenarioId)}" ${s.scenarioId === scen.scenarioId ? "selected" : ""}>
                  ${esc(s.scenarioId)} — ${esc(s.titleCategoryDirection.title)}
                </option>`).join("")}
            </select>
          </div>

          <div class="briefing-block">
            <div class="meta-line">
              <span class="mono">${esc(scen.courseAndLessonRef.lessonId)}</span>
              <span class="sep">·</span>
              <span>Role: ${esc(scen.rolesAndVoiceProfiles.learnerRole)}</span>
              <span class="sep">·</span>
              <span>${esc(scen.learnerPublicBriefing.targetDurationMinutes)} min</span>
              <span class="sep">·</span>
              <span>Pass ${esc(scen.learnerPublicBriefing.passmark)}%</span>
            </div>
            <p><strong>Objective:</strong> ${esc(scen.learnerPublicBriefing.objective)}</p>
            <p class="briefing-sub"><strong>Persona:</strong> ${esc(persona ? `${persona.name} — ${persona.role}` : "Buyer persona")}</p>
            <details class="coach-details" style="margin-top:8px;padding-top:6px;">
              <summary>What you know before calling</summary>
              <div class="coach-body"><p>${esc(scen.learnerPublicBriefing.whatYouKnow)}</p></div>
            </details>
          </div>

          <!-- Compact Mobile/Tablet Live Signals Strip opening Slide-up Bottom Sheet -->
          <div class="mobile-signals-bar">
            <div class="mobile-signals-info">
              <strong>Posture ${state.simPosture}/100 · ${state.simUnlockedGates.size}/${scen.informationGates.length} Gates</strong>
              <span class="muted" style="font-size:0.78rem;">${esc(postureState.label)} · ${state.simTriggeredTiers.size} resistance triggers</span>
            </div>
            <button type="button" class="btn-secondary" id="btn-open-signals">Signals</button>
          </div>

          <div id="sim-transcript-box" class="transcript-box" aria-label="Conversation transcript">
            ${state.simTranscript.map((t) => {
              if (t.speaker === "system") return `<div class="turn-system">${esc(t.text)}</div>`;
              return `
                <div class="turn ${t.speaker === "rep" ? "is-rep" : "is-buyer"}">
                  <div class="turn-meta">
                    <span>${esc(t.name || t.speaker)}</span>
                    ${t.note ? `<span class="sep">·</span><span>${esc(t.note)}</span>` : ""}
                  </div>
                  <div class="turn-bubble">${esc(t.text)}</div>
                </div>`;
            }).join("")}
          </div>

          <div class="composer-wrap">
            <label class="field-label" for="rep-message-input">Your spoken or typed turn</label>
            <textarea id="rep-message-input" class="chat-input" placeholder="Type your response or tap Dictate, then Send Turn…"></textarea>
            <div class="composer-actions">
              <div class="btn-group">
                <button type="button" class="btn-primary" id="btn-send-turn">Send Turn</button>
                <button type="button" class="btn-secondary" id="btn-dictate-turn">${state.simListening ? "Stop Mic" : "Dictate"}</button>
              </div>
              <div class="btn-group">
                <button type="button" class="btn-secondary" id="btn-grade-sim">End &amp; Grade</button>
              </div>
            </div>
          </div>

          ${goldTurns.length > 0 ? `
            <div class="gold-helpers">
              <span style="white-space:nowrap;">Quick test:</span>
              ${goldTurns.map((_, idx) => `<button type="button" class="btn-quiet" data-gold-idx="${idx}">Gold Turn ${idx + 1}</button>`).join("")}
            </div>` : ""}

          <details class="coach-details">
            <summary>Trainer preview: private dossier &amp; sample pass debrief</summary>
            <div class="coach-body">
              <p><strong>AI private situation:</strong> ${esc(scen.aiPrivateDossier.trueSituation || scen.aiPrivateDossier.winCondition)}</p>
              <p><strong>Win condition:</strong> ${esc(scen.aiPrivateDossier.winCondition)}</p>
              <p><strong>Methodologies:</strong> ${esc(scen.linkedMethodologies.join(", "))}</p>
              <p><strong>Reference 60 Second Feedback:</strong> ${esc(scen.sampleGoldResponsesAnd60SecDebrief.sample60SecDebriefPass || "")}</p>
            </div>
          </details>
        </section>

        <aside class="deck-stack sim-deck-desktop" aria-label="Live simulation telemetry">
          ${signalsHtml}
        </aside>
      </div>

      ${renderDebrief(scen)}
    `;
  }

  function renderDebrief(scen) {
    const d = state.simDebrief;
    if (!d) return "";
    if (d.incomplete) {
      return `
        <section class="debrief-panel" aria-label="Session debrief">
          <h2 class="panel-heading">Incomplete Session (${esc(d.code)})</h2>
          <p class="debrief-layer1">${esc(d.message)}</p>
          <button type="button" class="btn-primary" id="btn-retry-full">Resume or Retry</button>
        </section>`;
    }
    return `
      <section class="debrief-panel" aria-label="Session rubric debrief">
        <div class="debrief-head">
          <div>
            <div class="meta-line">
              <span>Interactive Preview Grade</span>
              <span class="sep">·</span>
              <span>Passmark 75%</span>
              <span class="sep">·</span>
              <span>Talk share ${d.talkRatio}% (target ${d.targetMin} to ${d.targetMax}%)</span>
            </div>
            <h2 class="panel-heading" style="margin:6px 0 0;">60 Second Feedback — ${esc(d.band)}</h2>
          </div>
          <div>
            <span class="debrief-score">${d.finalScore}%</span>
            <span style="margin-left:10px;" class="${d.passed ? "verdict-pass" : "verdict-fail"}">${d.passed ? "Passed" : "Not Passed"}</span>
          </div>
        </div>
        <p class="debrief-layer1">${esc(d.feedback60)}</p>
        ${d.triggeredCaps.length > 0 ? `<div class="inline-note is-danger">Automatic cap triggered: ${esc(d.triggeredCaps.join(", "))} (raw ${d.rawWeighted}% capped to ${d.finalScore}%).</div>` : ""}
        ${d.floorFailures.length > 0 ? `<div class="inline-note">Minimum criterion floor missed: ${esc(d.floorFailures.join("; "))}.</div>` : ""}
        <details class="coach-details" open>
          <summary>Layer 2: Per criterion breakdown</summary>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Criterion</th><th class="num">Weight</th><th class="num">Score</th><th class="num">Weighted</th><th class="num">Floor</th><th>Status</th></tr></thead>
              <tbody>
                ${d.criteriaResults.map((c) => `
                  <tr>
                    <td>${esc(c.name)}</td>
                    <td class="num">${c.weight}%</td>
                    <td class="num">${c.rawScore}</td>
                    <td class="num">${c.weightedContribution.toFixed(2)}</td>
                    <td class="num">${c.floorRequired === null ? "None" : c.floorRequired}</td>
                    <td class="${c.floorMet ? "verdict-pass" : "verdict-fail"}">${c.floorMet ? "Met" : "Missed"}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </details>
        <div class="composer-actions" style="margin-top:18px;">
          <div class="btn-group">
            <button type="button" class="btn-primary" id="btn-retry-full">Retry Full Call</button>
            <button type="button" class="btn-secondary" id="btn-retry-micro">2 Min Micro Retry</button>
          </div>
          <button type="button" class="btn-secondary" id="btn-export-session">Export Session JSON</button>
        </div>
      </section>`;
  }

  /* ================= VIEW 2: LIBRARY (SCENARIOS + COMPANIES) ================= */
  function renderLibrary() {
    return `
      <div class="page-header">
        <div>
          <h1>Scenarios &amp; Mock Companies</h1>
          <p class="page-lead">All 26 production roleplay scenarios (Deliverables F1 to F4) paired with all 26 AnaCall ready mock company dossiers (Deliverable F5).</p>
        </div>
      </div>
      <div class="subtab-strip" role="tablist" aria-label="Library sections">
        <button type="button" class="seg-btn ${state.libSub === "scenarios" ? "is-active" : ""}" data-lib-sub="scenarios">Scenarios (${state.scenarios.length})</button>
        <button type="button" class="seg-btn ${state.libSub === "companies" ? "is-active" : ""}" data-lib-sub="companies">Mock Companies (${state.companies.length})</button>
      </div>
      ${state.libSub === "scenarios" ? renderScenariosInner() : renderCompaniesInner()}
    `;
  }

  function renderScenariosInner() {
    const filtered = state.scenarios.filter((s) => {
      if (state.scenTier !== "all" && s.courseAndLessonRef.tier !== state.scenTier) return false;
      if (state.scenCategory !== "all" && s.titleCategoryDirection.category !== state.scenCategory) return false;
      if (state.scenDirection !== "all" && s.titleCategoryDirection.direction !== state.scenDirection) return false;
      if (state.scenQuery) {
        const hay = `${s.scenarioId} ${s.titleCategoryDirection.title} ${s.courseAndLessonRef.lessonId} ${s.linkedMethodologies.join(" ")} ${s.titleCategoryDirection.mockCompanyRef}`.toLowerCase();
        if (!hay.includes(state.scenQuery.toLowerCase())) return false;
      }
      return true;
    });

    return `
      <div class="filter-bar">
        <div class="segmented" role="group" aria-label="Filter tier">
          ${[["all","All Tiers"],["core_voice","Core"],["supporting_voice","Supporting"],["standalone_practice","Standalone"]].map(([v, lbl]) => `
            <button type="button" class="seg-btn ${state.scenTier === v ? "is-active" : ""}" data-scen-tier="${v}">${lbl}</button>`).join("")}
        </div>
        <div class="segmented" role="group" aria-label="Filter category">
          ${["all","Sales","Marketing","Communication","Customer Relations"].map((v) => `
            <button type="button" class="seg-btn ${state.scenCategory === v ? "is-active" : ""}" data-scen-cat="${esc(v)}">${v === "all" ? "All" : esc(v)}</button>`).join("")}
        </div>
        <div class="segmented" role="group" aria-label="Filter direction">
          ${[["all","Both"],["inbound","Inbound"],["outbound","Outbound"]].map(([v, lbl]) => `
            <button type="button" class="seg-btn ${state.scenDirection === v ? "is-active" : ""}" data-scen-dir="${v}">${lbl}</button>`).join("")}
        </div>
        <input type="search" id="scen-search" class="text-input" style="max-width:260px;" placeholder="Search scenario or ID…" value="${esc(state.scenQuery)}" />
      </div>

      <div class="catalog-list">
        ${filtered.length === 0 ? `<p class="muted" style="padding:24px 0;">No scenarios match your filters.</p>` : filtered.map((s) => `
          <article class="catalog-row">
            <div class="catalog-main">
              <div class="meta-line">
                <span class="mono">${esc(s.scenarioId)}</span>
                <span class="sep">·</span>
                <span class="${tierClass(s.courseAndLessonRef.tier)}">${esc(tierLabel(s.courseAndLessonRef.tier))}</span>
                <span class="sep">·</span>
                <span>${esc(s.titleCategoryDirection.category)}</span>
                <span class="sep">·</span>
                <span>${esc(s.titleCategoryDirection.direction)}</span>
                <span class="sep">·</span>
                <span>${esc(s.titleCategoryDirection.difficulty)}</span>
              </div>
              <h2 class="catalog-title">${esc(s.titleCategoryDirection.title)}</h2>
              <p class="catalog-desc">${esc(s.learnerPublicBriefing.objective)}</p>
              <div class="meta-line" style="margin-top:6px;">
                <span>Methods: ${esc(s.linkedMethodologies.join(", "))}</span>
                <span class="sep">·</span>
                <span>${esc(s.titleCategoryDirection.mockCompanyRef)}</span>
                <span class="sep">·</span>
                <span>${s.informationGates.length} gates · ${s.rubricCriteriaAndFloors.criteria.length} criteria</span>
              </div>
            </div>
            <div class="btn-group">
              <button type="button" class="btn-primary" data-launch-scen="${esc(s.scenarioId)}">Simulate</button>
              <button type="button" class="btn-secondary" data-inspect-scen="${esc(s.scenarioId)}">JSON</button>
            </div>
          </article>`).join("")}
      </div>
    `;
  }

  function renderCompaniesInner() {
    const sectors = ["all", ...new Set(state.companies.map((c) => c.sector))].sort((a, b) => a === "all" ? -1 : a.localeCompare(b));
    const filtered = state.companies.filter((c) => {
      if (state.compSector !== "all" && c.sector !== state.compSector) return false;
      if (state.compQuery && !JSON.stringify(c).toLowerCase().includes(state.compQuery.toLowerCase())) return false;
      return true;
    });

    return `
      <div class="filter-bar">
        <select id="comp-sector-select" class="select-input" style="max-width:300px;" aria-label="Filter by sector">
          ${sectors.map((sec) => `<option value="${esc(sec)}" ${state.compSector === sec ? "selected" : ""}>${sec === "all" ? "All Sectors (26 companies)" : esc(sec)}</option>`).join("")}
        </select>
        <input type="search" id="comp-search" class="text-input" style="max-width:280px;" placeholder="Search company, persona or pain…" value="${esc(state.compQuery)}" />
      </div>

      <div class="card-grid">
        ${filtered.map((c) => `
          <article class="info-card">
            <div class="meta-line"><span class="mono">${esc(c.mockCompanyRef)}</span><span class="sep">·</span><span>${esc(c.sector)}</span></div>
            <h3>${esc(c.companyName)}</h3>
            <p>${esc(c.locationsAndBranches)}</p>
            <div class="card-kv"><strong>Key contacts:</strong> ${esc(c.headcountAndKeyRoles.map((r) => `${r.name} (${r.role})`).join("; "))}</div>
            <div class="card-kv"><strong>Public trigger:</strong> ${esc(c.publicTriggers)}</div>
            <div class="card-kv"><strong>Hidden operational pain:</strong> ${esc(c.hiddenOperationalPains)}</div>
            <div class="card-kv"><strong>Commercial baseline:</strong> ${esc(c.commercialBaseline)}</div>
            <div class="card-kv"><strong>Voice profile:</strong> ${esc(c.voiceAndAccentProfile)}</div>
            <div class="card-foot">
              <span class="meta-line"><span>${esc(c.anaCallIntegrationHints.callDirection)}</span><span class="sep">·</span><span class="mono">${esc(c.anaCallIntegrationHints.recommendedVoiceArchetype)}</span></span>
              <button type="button" class="btn-secondary" data-launch-scen="${esc(c.linkedScenarioIds[0])}">Launch</button>
            </div>
          </article>`).join("")}
      </div>
    `;
  }

  /* ================= VIEW 3: AUDITS (B1–B9 + MATRIX A) ================= */
  function renderAudits() {
    return `
      <div class="page-header">
        <div>
          <h1>Course Audits &amp; Methodology Matrix</h1>
          <p class="page-lead">Full parsed views of all 9 course audits (Deliverable B, 45 lessons) and the verified Methodology Matrix (Deliverable A, 18 frameworks).</p>
        </div>
      </div>
      <div class="subtab-strip" role="tablist" aria-label="Audit sections">
        <button type="button" class="seg-btn ${state.auditSub === "courses" ? "is-active" : ""}" data-audit-sub="courses">Course Audits (01 to 09)</button>
        <button type="button" class="seg-btn ${state.auditSub === "matrix" ? "is-active" : ""}" data-audit-sub="matrix">Methodology Matrix (18)</button>
      </div>
      ${state.auditSub === "courses" ? renderCourseAuditView() : renderMatrixView()}
    `;
  }

  function renderCourseAuditView() {
    const cid = state.auditCourse;
    const audit = state.audits.get(cid);
    if (!audit) return `<div class="loading-box"><p class="muted">Loading Course ${esc(cid)} audit…</p></div>`;

    const c = audit.course || {};
    const lessons = audit.lessons || [];
    const coreN = lessons.filter((l) => l.voicePlacement?.tier === "core_voice").length;
    const supN = lessons.filter((l) => l.voicePlacement?.tier === "supporting_voice").length;
    const writN = lessons.filter((l) => l.voicePlacement?.tier === "written_only").length;

    const filtered = lessons.filter((l) => state.auditTierFilter === "all" || l.voicePlacement?.tier === state.auditTierFilter);

    return `
      <div class="filter-bar">
        <div class="segmented" role="group" aria-label="Select course">
          ${["01","02","03","04","05","06","07","08","09"].map((num) => `
            <button type="button" class="seg-btn ${cid === num ? "is-active" : ""}" data-audit-course="${num}">C${num}</button>`).join("")}
        </div>
        <div class="segmented" role="group" aria-label="Filter lesson tier">
          ${[["all","All 5"],["core_voice","Core"],["supporting_voice","Supporting"],["written_only","Written"]].map(([v, lbl]) => `
            <button type="button" class="seg-btn ${state.auditTierFilter === v ? "is-active" : ""}" data-audit-tier="${v}">${lbl}</button>`).join("")}
        </div>
        <button type="button" class="btn-secondary" data-preview-file="course-${esc(cid)}-audit.json" data-preview-title="Course ${esc(cid)} Audit JSON">Raw JSON</button>
      </div>

      <div class="kpi-strip">
        <div class="kpi-cell"><div class="kpi-val">${coreN}</div><div class="kpi-lbl">Core Voice (Mandatory)</div></div>
        <div class="kpi-cell"><div class="kpi-val">${supN}</div><div class="kpi-lbl">Supporting Voice</div></div>
        <div class="kpi-cell"><div class="kpi-val">${writN}</div><div class="kpi-lbl">Written Only</div></div>
        <div class="kpi-cell"><div class="kpi-val">${(audit.courseSourceAudit || []).length}</div><div class="kpi-lbl">Local Sources Audited</div></div>
      </div>

      <section class="panel" style="margin-bottom:22px;">
        <div class="meta-line">
          <span>${esc(c.courseNumber || `Course ${cid}`)}</span>
          <span class="sep">·</span>
          <span>${esc(c.certificationTier || "")}</span>
          <span class="sep">·</span>
          <span>Pass threshold: ${esc(c.passThresholdPolicy?.overallPassmark || 75)}%</span>
        </div>
        <h2 class="panel-heading" style="margin-top:6px;">${esc(c.title || "")}</h2>
        <p style="margin:0;color:var(--ink-soft);">${esc(c.objective || "")}</p>
        ${(audit.courseSourceAudit || []).length > 0 ? `
          <details class="coach-details">
            <summary>Inspect audited local PDF &amp; infographic assets (${audit.courseSourceAudit.length})</summary>
            <div class="table-scroll">
              <table class="data-table">
                <thead><tr><th>Asset</th><th>Pages / Format</th><th>Audit Status &amp; Key Takeaway</th></tr></thead>
                <tbody>
                  ${audit.courseSourceAudit.map((src) => `
                    <tr>
                      <td class="mono">${esc(src.file || src.asset || src.title || "")}</td>
                      <td>${esc(safeText(src.pages || src.format || src.inspectionMethod || ""))}</td>
                      <td>${esc(safeText(src.note || src.summary || src.status || src.findings || ""))}</td>
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </details>` : ""}
      </section>

      <div class="stack-blocks">
        ${filtered.map((l) => {
          const vp = l.voicePlacement || {};
          const matchedScen = state.scenarioByLesson.get(l.lessonId);
          return `
            <article class="panel">
              <div class="debrief-head">
                <div>
                  <div class="meta-line">
                    <span class="mono">${esc(l.lessonId)}</span>
                    <span class="sep">·</span>
                    <span class="${tierClass(vp.tier)}">${esc(tierLabel(vp.tier))}${vp.stars ? ` ${esc(vp.stars)}` : ""}</span>
                    <span class="sep">·</span>
                    <span>${esc(l.estimatedReadMinutes)} min read</span>
                  </div>
                  <h3 class="panel-heading" style="margin:6px 0 0;">Lesson ${l.lessonNumber}: ${esc(l.title)}</h3>
                </div>
                <div class="btn-group">
                  <a class="btn-secondary" href="../index.html#/course/${esc(cid)}/lesson/${l.lessonNumber}">Open Lesson</a>
                  ${matchedScen ? `<button type="button" class="btn-primary" data-launch-scen="${esc(matchedScen.scenarioId)}">Simulate</button>` : ""}
                </div>
              </div>

              <p style="margin:12px 0 8px;color:var(--ink-soft);"><strong>Learning objective:</strong> ${esc(l.learningObjective || "")}</p>
              <p style="margin:0 0 8px;color:var(--ink-soft);"><strong>Voice placement rationale:</strong> ${esc(vp.hybridPlacementRationale || vp.keepWrittenReason || "")}</p>
              <div class="meta-line">
                <span>Linked methodologies: ${esc((l.linkedMethodologyIds || []).join(", ") || "None")}</span>
              </div>

              ${(l.assessmentFramework?.criteria || []).length > 0 ? `
                <details class="coach-details">
                  <summary>Lesson assessment criteria (${l.assessmentFramework.criteria.length}) &amp; passmark (${l.assessmentFramework.overallPassmark || 75}%)</summary>
                  <div class="table-scroll">
                    <table class="data-table">
                      <thead><tr><th>Criterion</th><th class="num">Weight</th><th class="num">Floor</th><th>Measures</th></tr></thead>
                      <tbody>
                        ${l.assessmentFramework.criteria.map((cr) => `
                          <tr>
                            <td>${esc(cr.name)}</td>
                            <td class="num">${cr.weight}%</td>
                            <td class="num">${cr.minimumCriterionFloor === null || cr.minimumCriterionFloor === undefined ? "None" : cr.minimumCriterionFloor}</td>
                            <td>${esc(cr.measures || "")}</td>
                          </tr>`).join("")}
                      </tbody>
                    </table>
                  </div>
                </details>` : ""}
            </article>`;
        }).join("")}
      </div>
    `;
  }

  function renderMatrixView() {
    const mData = state.matrixData;
    if (!mData) return `<p class="muted">Methodology matrix not loaded.</p>`;
    const list = (mData.methodologies || []).filter((m) => {
      if (state.matrixAttrFilter !== "all" && m.attribution !== state.matrixAttrFilter) return false;
      if (state.matrixQuery && !JSON.stringify(m).toLowerCase().includes(state.matrixQuery.toLowerCase())) return false;
      return true;
    });

    const rainCount = (mData.methodologies || []).filter((m) => m.attribution === "RAIN Group").length;
    const leerCount = (mData.methodologies || []).filter((m) => m.attribution !== "RAIN Group").length;
    const gaps = mData.perceptionGapBenchmarks?.gaps || [];

    return `
      <div class="kpi-strip">
        <div class="kpi-cell"><div class="kpi-val">${(mData.methodologies || []).length}</div><div class="kpi-lbl">Total Frameworks</div></div>
        <div class="kpi-cell"><div class="kpi-val">${rainCount}</div><div class="kpi-lbl">RAIN Group Verified</div></div>
        <div class="kpi-cell"><div class="kpi-val">${leerCount}</div><div class="kpi-lbl">LEER Supplemental</div></div>
        <div class="kpi-cell"><div class="kpi-val">${gaps.length}</div><div class="kpi-lbl">Perception Gap Benchmarks</div></div>
      </div>

      <div class="filter-bar">
        <div class="segmented" role="group" aria-label="Filter attribution">
          <button type="button" class="seg-btn ${state.matrixAttrFilter === "all" ? "is-active" : ""}" data-matrix-attr="all">All (${(mData.methodologies || []).length})</button>
          <button type="button" class="seg-btn ${state.matrixAttrFilter === "RAIN Group" ? "is-active" : ""}" data-matrix-attr="RAIN Group">RAIN Group (${rainCount})</button>
          <button type="button" class="seg-btn ${state.matrixAttrFilter === "LEER Instructional Design Recommendation" ? "is-active" : ""}" data-matrix-attr="LEER Instructional Design Recommendation">LEER Supplemental (${leerCount})</button>
        </div>
        <input type="search" id="matrix-search" class="text-input" style="max-width:260px;" placeholder="Search methodology or course…" value="${esc(state.matrixQuery)}" />
        <button type="button" class="btn-secondary" data-preview-file="methodology-matrix.json" data-preview-title="Deliverable A — Methodology Matrix">Raw JSON</button>
      </div>

      <div class="card-grid">
        ${list.map((m) => `
          <article class="info-card">
            <div class="meta-line">
              <span class="mono">${esc(m.id)}</span>
              <span class="sep">·</span>
              <span class="${m.attribution === "RAIN Group" ? "text-core" : "text-warn"}">${esc(m.attribution)}</span>
            </div>
            <h3>${esc(m.name)}</h3>
            <div class="meta-line">
              <span>${esc((m.categories || []).join(", "))}</span>
              <span class="sep">·</span>
              <span>${esc((m.linkedCourses || []).join(", "))}</span>
            </div>
            ${(m.keyComponents || []).length > 0 ? `
              <ul class="clean-list bulleted" style="font-size:0.88rem;color:var(--ink-soft);">
                ${m.keyComponents.slice(0, 5).map((k) => `<li>${esc(k)}</li>`).join("")}
              </ul>` : ""}
            ${(m.sourceReferences || []).length > 0 ? `
              <div class="card-kv"><strong>Sources:</strong> ${esc(m.sourceReferences.map((r) => `${r.file}${r.pages ? ` (p. ${r.pages})` : ""}`).join("; "))}</div>` : ""}
            <div class="card-foot">
              <span class="meta-line"><span>Lessons: ${esc((m.priorityLessons || []).join(", ") || "Cross course")}</span></span>
            </div>
          </article>`).join("")}
      </div>

      ${gaps.length > 0 ? `
        <section class="panel" style="margin-top:24px;">
          <h2 class="panel-heading">Seller vs Buyer Perception Gap Benchmarks</h2>
          <p class="muted" style="margin:0 0 10px;">${esc(mData.perceptionGapBenchmarks.source || "")}</p>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Capability Area</th><th class="num">Sellers Say Hard</th><th class="num">Buyers Rate Ineffective</th><th>Research Insight</th></tr></thead>
              <tbody>
                ${gaps.map((g) => `
                  <tr>
                    <td>${esc(g.area)}</td>
                    <td class="num">${esc(g.sellersFindVeryChallenging)}</td>
                    <td class="num">${esc(g.buyersSayNotVeryEffective)}</td>
                    <td>${esc(g.additionalInsight || "")}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>` : ""}
    `;
  }

  /* ================= VIEW 4: FRAMEWORKS (C, D, E, G) ================= */
  function renderFrameworks() {
    return `
      <div class="page-header">
        <div>
          <h1>Core Frameworks &amp; Governance Rules</h1>
          <p class="page-lead">Parsed human readable specs for Interaction Rules (C), Character &amp; Gate Engine (D), Rubric &amp; Caps (E), and Feedback &amp; Retries (G).</p>
        </div>
      </div>
      <div class="subtab-strip" role="tablist" aria-label="Framework documents">
        <button type="button" class="seg-btn ${state.fwSub === "C" ? "is-active" : ""}" data-fw-sub="C">C · Interaction</button>
        <button type="button" class="seg-btn ${state.fwSub === "D" ? "is-active" : ""}" data-fw-sub="D">D · Character</button>
        <button type="button" class="seg-btn ${state.fwSub === "E" ? "is-active" : ""}" data-fw-sub="E">E · Rubric &amp; Caps</button>
        <button type="button" class="seg-btn ${state.fwSub === "G" ? "is-active" : ""}" data-fw-sub="G">G · Feedback</button>
      </div>
      ${state.fwSub === "C" ? renderFwC() : state.fwSub === "D" ? renderFwD() : state.fwSub === "E" ? renderFwE() : renderFwG()}
    `;
  }

  function renderFwC() {
    const c = state.fwC;
    if (!c) return `<p class="muted">Deliverable C not loaded.</p>`;
    return `
      <div class="stack-blocks">
        <section class="panel">
          <div class="debrief-head">
            <h2 class="panel-heading" style="margin:0;">System Principles (${(c.systemPrinciples || []).length})</h2>
            <button type="button" class="btn-secondary" data-preview-file="deliverable-c-interaction-rules.json" data-preview-title="Deliverable C — Interaction Rules">Raw JSON</button>
          </div>
          <div class="card-grid" style="margin-top:16px;">
            ${(c.systemPrinciples || []).map((p) => `
              <article class="info-card">
                <div class="meta-line"><span class="mono">${esc(p.id)}</span><span class="sep">·</span><span>${esc(p.origin)}</span></div>
                <h3>${esc(p.name)}</h3>
                <p>${esc(p.rule)}</p>
              </article>`).join("")}
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">Session Lifecycle States &amp; Incomplete Codes</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Lifecycle State</th><th>Description</th></tr></thead>
              <tbody>${(c.sessionLifecycleStates || []).map((s) => `<tr><td class="mono">${esc(s.state)}</td><td>${esc(s.description)}</td></tr>`).join("")}</tbody>
            </table>
          </div>
          <h3 class="section-heading" style="margin-top:20px;">Incomplete Session Codes</h3>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Code</th><th>Trigger</th><th>Graded?</th><th>Counts?</th><th>Action Offered</th></tr></thead>
              <tbody>
                ${(c.incompleteSessionRules || []).map((r) => `
                  <tr>
                    <td class="mono">${esc(r.code)}</td>
                    <td>${esc(r.trigger)}</td>
                    <td>${esc(r.gradedStatus)}</td>
                    <td>${esc(safeText(r.countsTowardOfficialAttempts))}</td>
                    <td>${esc(r.actionOffered)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">Turn Timing, Grading Safeguards &amp; Accessibility</h2>
          <div class="card-grid">
            <article class="info-card"><h3>Turn &amp; Timing Governance</h3><p>${esc(safeText(c.turnAndTimingGovernance))}</p></article>
            <article class="info-card"><h3>Voice &amp; Text Parity</h3><p>${esc(safeText(c.accessibilityAndModalityRules))}</p></article>
          </div>
          <div class="table-scroll" style="margin-top:16px;">
            <table class="data-table">
              <thead><tr><th>Safeguard</th><th>Name</th><th>Rule</th></tr></thead>
              <tbody>${(c.aiGradingSafeguards || []).map((g) => `<tr><td class="mono">${esc(g.ruleId)}</td><td>${esc(g.name)}</td><td>${esc(g.rule)}</td></tr>`).join("")}</tbody>
            </table>
          </div>
        </section>
      </div>`;
  }

  function renderFwD() {
    const d = state.fwD;
    if (!d) return `<p class="muted">Deliverable D not loaded.</p>`;
    return `
      <div class="stack-blocks">
        <section class="panel">
          <div class="debrief-head">
            <h2 class="panel-heading" style="margin:0;">Emotional State Machine (0 to 100 Posture)</h2>
            <button type="button" class="btn-secondary" data-preview-file="deliverable-d-character-framework.json" data-preview-title="Deliverable D — Character Framework">Raw JSON</button>
          </div>
          <p style="color:var(--ink-soft);">${esc(d.emotionalStateMachine?.description || "")}</p>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Level</th><th>State ID</th><th>Score Range</th><th>Behaviour &amp; Tone</th></tr></thead>
              <tbody>
                ${(d.emotionalStateMachine?.states || []).map((st) => `
                  <tr>
                    <td class="mono">L${esc(st.level)}</td>
                    <td class="mono">${esc(st.id || st.stateId)}</td>
                    <td class="num">${esc(st.postureScoreRange || st.scoreRange || "")}</td>
                    <td>${esc(safeText(st.description || st.voiceAndBehaviour || st.buyerBehaviour || ""))}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">Three Tier Resistance Ladder &amp; Difficulty Calibration</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Tier</th><th>Trigger / Meaning</th><th>Persona Behaviour</th></tr></thead>
              <tbody>
                ${(d.resistanceLadder?.tiers || []).map((t) => `
                  <tr>
                    <td class="mono">Tier ${esc(t.tier || t.level)}</td>
                    <td>${esc(safeText(t.name || t.label || t.trigger || ""))}</td>
                    <td>${esc(safeText(t.description || t.responseStyle || t.buyerBehaviour || ""))}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <h3 class="section-heading" style="margin-top:20px;">Difficulty Calibration</h3>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Level</th><th class="num">Start Score</th><th class="num">Max Obj</th><th>Escalation</th><th>Recommended Use</th></tr></thead>
              <tbody>
                ${(d.difficultyCalibration || []).map((dc) => `
                  <tr>
                    <td>${esc(dc.level)}</td>
                    <td class="num">${esc(dc.startingPostureScore)}</td>
                    <td class="num">${esc(dc.maxSimultaneousObjections)}</td>
                    <td>${esc(dc.resistanceEscalationSpeed)}</td>
                    <td>${esc(dc.recommendedUse)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">Six Reusable Persona Archetypes</h2>
          <div class="card-grid">
            ${(d.reusablePersonaArchetypes || []).map((a) => `
              <article class="info-card">
                <div class="meta-line"><span class="mono">${esc(a.archetypeId)}</span></div>
                <h3>${esc(a.name)}</h3>
                <div class="card-kv"><strong>Typical roles:</strong> ${esc(safeText(a.typicalRoles))}</div>
                <div class="card-kv"><strong>Core drivers:</strong> ${esc(safeText(a.coreDrivers))}</div>
                <div class="card-kv"><strong>Default resistance:</strong> ${esc(safeText(a.defaultResistance))}</div>
                <div class="card-kv"><strong>Best voice tone:</strong> ${esc(safeText(a.bestVoiceTone))}</div>
              </article>`).join("")}
          </div>
        </section>
      </div>`;
  }

  function renderFwE() {
    const e = state.fwE;
    if (!e) return `<p class="muted">Deliverable E not loaded.</p>`;
    return `
      <div class="stack-blocks">
        <section class="panel">
          <div class="debrief-head">
            <h2 class="panel-heading" style="margin:0;">Scoring Architecture &amp; Performance Bands</h2>
            <button type="button" class="btn-secondary" data-preview-file="deliverable-e-rubric-scoring-spec.json" data-preview-title="Deliverable E — Rubric Scoring Spec">Raw JSON</button>
          </div>
          <p style="color:var(--ink-soft);"><strong>Pass formula:</strong> ${esc(e.scoringArchitecture?.passFormula || "")}</p>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Band</th><th>Label</th><th class="num">Range</th><th>Meaning</th></tr></thead>
              <tbody>
                ${(e.performanceBands || []).map((b) => `
                  <tr><td class="mono">${esc(b.bandId)}</td><td>${esc(b.label)}</td><td class="num">${esc(b.range)}</td><td>${esc(b.meaning)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">Five Automatic Caps &amp; Disqualifiers</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Cap ID</th><th>Trigger</th><th class="num">Max Score</th><th>Remediation</th></tr></thead>
              <tbody>
                ${(e.automaticCapsAndDisqualifiers || []).map((cap) => `
                  <tr>
                    <td class="mono text-danger">${esc(cap.capId)}</td>
                    <td>${esc(cap.trigger)}</td>
                    <td class="num">${esc(cap.maxOverallScore)}%</td>
                    <td>${esc(cap.remediation)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">0 to 5 Criterion Anchor Scale</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th class="num">Level</th><th class="num">Percent</th><th>Observable Anchor</th></tr></thead>
              <tbody>
                ${(e.criterionLevelAnchorScale || []).map((sc) => `
                  <tr><td class="num">${esc(sc.level)}</td><td class="num">${esc(sc.percentEquivalent)}%</td><td>${esc(sc.anchor)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>`;
  }

  function renderFwG() {
    const g = state.fwG;
    if (!g) return `<p class="muted">Deliverable G not loaded.</p>`;
    return `
      <div class="stack-blocks">
        <section class="panel">
          <div class="debrief-head">
            <h2 class="panel-heading" style="margin:0;">Two Layer Feedback Design</h2>
            <button type="button" class="btn-secondary" data-preview-file="deliverable-g-feedback-retry-rules.json" data-preview-title="Deliverable G — Feedback & Retry Rules">Raw JSON</button>
          </div>
          <div class="card-grid" style="margin-top:16px;">
            <article class="info-card"><h3>Layer 1: 60 Second Feedback</h3><p>${esc(safeText(g.twoLayerFeedbackDesign?.layer1InstantDebrief))}</p></article>
            <article class="info-card"><h3>Layer 2: Detailed Diagnostic</h3><p>${esc(safeText(g.twoLayerFeedbackDesign?.layer2DetailedDiagnostic))}</p></article>
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">Coaching Tone Guardrails &amp; Retry Policies</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Rule ID</th><th>Coaching Guardrail</th></tr></thead>
              <tbody>${(g.coachingToneGuardrails || []).map((r) => `<tr><td class="mono">${esc(r.ruleId)}</td><td>${esc(r.rule)}</td></tr>`).join("")}</tbody>
            </table>
          </div>
          <div class="card-grid" style="margin-top:18px;">
            <article class="info-card"><h3>Practice &amp; Supporting Drills</h3><p>${esc(safeText(g.retryAndAttemptPolicies?.practiceAndSupportingDrills))}</p></article>
            <article class="info-card"><h3>Core Voice Assessments</h3><p>${esc(safeText(g.retryAndAttemptPolicies?.coreVoiceAssessments))}</p></article>
            <article class="info-card"><h3>Targeted 2 Min Micro Retry</h3><p>${esc(safeText(g.retryAndAttemptPolicies?.targetedMicroRetryMode))}</p></article>
            <article class="info-card"><h3>Weekly Sprint Cadence</h3><p>${esc(safeText(g.deliberatePracticeCadence))}</p></article>
          </div>
        </section>
      </div>`;
  }

  /* ================= VIEW 5: HUB (BLUEPRINT H + CALIBRATION I + DOWNLOADS) ================= */
  function renderHub() {
    return `
      <div class="page-header">
        <div>
          <h1>Engineering Blueprint, QA &amp; Downloads</h1>
          <p class="page-lead">Technical mapping for leer.anasort.com (Deliverable H), 6 gold QA calibration benchmarks (Deliverable I), and direct downloads for all 21 validated JSON files.</p>
        </div>
      </div>
      <div class="subtab-strip" role="tablist" aria-label="Hub sections">
        <button type="button" class="seg-btn ${state.hubSub === "blueprint" ? "is-active" : ""}" data-hub-sub="blueprint">Blueprint (H)</button>
        <button type="button" class="seg-btn ${state.hubSub === "calibration" ? "is-active" : ""}" data-hub-sub="calibration">QA Calibration (I)</button>
        <button type="button" class="seg-btn ${state.hubSub === "downloads" ? "is-active" : ""}" data-hub-sub="downloads">Downloads (21 Files)</button>
      </div>
      ${state.hubSub === "blueprint" ? renderBlueprintH() : state.hubSub === "calibration" ? renderCalibrationI() : renderDownloadsList()}
    `;
  }

  function renderBlueprintH() {
    const h = state.fwH;
    if (!h) return `<p class="muted">Deliverable H not loaded.</p>`;
    return `
      <div class="stack-blocks">
        <section class="panel">
          <div class="debrief-head">
            <h2 class="panel-heading" style="margin:0;">Target Database Tables (${(h.targetDatabaseSchema?.tables || []).length})</h2>
            <button type="button" class="btn-secondary" data-preview-file="deliverable-h-technical-mapping.json" data-preview-title="Deliverable H — Technical Mapping">Raw JSON</button>
          </div>
          <div class="stack-blocks" style="margin-top:16px;">
            ${(h.targetDatabaseSchema?.tables || []).map((t) => `
              <details class="coach-details" ${t.tableName === "vt_scenarios" ? "open" : ""}>
                <summary><span class="mono">${esc(t.tableName)}</span>&nbsp;·&nbsp;${t.columns.length} columns — ${esc(t.purpose)}</summary>
                <div class="table-scroll">
                  <table class="data-table">
                    <thead><tr><th>Column</th><th>Type</th><th>Nullable</th><th>Notes</th></tr></thead>
                    <tbody>
                      ${t.columns.map((col) => `<tr><td class="mono">${esc(col.name)}</td><td class="mono">${esc(col.type)}</td><td>${col.nullable ? "Yes" : "No"}</td><td>${esc(col.notes)}</td></tr>`).join("")}
                    </tbody>
                  </table>
                </div>
              </details>`).join("")}
          </div>
        </section>

        <section class="panel">
          <h2 class="panel-heading">API Endpoints (${(h.apiEndpoints || []).length})</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Method</th><th>Path</th><th>Auth</th><th>Purpose</th></tr></thead>
              <tbody>
                ${(h.apiEndpoints || []).map((ep) => `<tr><td class="mono">${esc(ep.method)}</td><td class="mono">${esc(ep.path)}</td><td>${esc(ep.auth)}</td><td>${esc(ep.purpose)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <div class="card-grid">
          <article class="info-card">
            <h3>Primary Voice Flow</h3>
            <ol class="flow-steps">${(h.voiceAndTextFallbackFlow?.primaryVoiceFlow || []).map((s) => `<li>${esc(s.replace(/^\d+\.\s*/, ""))}</li>`).join("")}</ol>
          </article>
          <article class="info-card">
            <h3>Accessible Text Fallback</h3>
            <ul class="clean-list bulleted" style="font-size:0.9rem;color:var(--ink-soft);">${(h.voiceAndTextFallbackFlow?.accessibleTextFallbackFlow || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
          </article>
          <article class="info-card">
            <h3>Security Safeguards</h3>
            <ul class="clean-list bulleted" style="font-size:0.9rem;color:var(--ink-soft);">${(h.voiceAndTextFallbackFlow?.securitySafeguards || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
          </article>
          <article class="info-card">
            <h3>leer_practicals Bridge</h3>
            <ul class="clean-list bulleted" style="font-size:0.9rem;color:var(--ink-soft);">${(h.leerPracticalsBridge?.bridgeRules || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
          </article>
        </div>
      </div>`;
  }

  function renderCalibrationI() {
    const active = state.calibration.find((c) => c.calibrationId === state.activeCalId) || state.calibration[0];
    if (!active) return `<p class="muted">No calibration transcripts loaded.</p>`;
    return `
      <div class="filter-bar">
        <div class="segmented" role="group" aria-label="Select calibration transcript">
          ${state.calibration.map((c) => `
            <button type="button" class="seg-btn ${c.calibrationId === active.calibrationId ? "is-active" : ""}" data-cal-id="${esc(c.calibrationId)}">${esc(c.calibrationId)} (${c.expectedFinalScore}%)</button>`).join("")}
        </div>
        <button type="button" class="btn-secondary" data-preview-file="deliverable-i-qa-calibration.json" data-preview-title="Deliverable I — QA Calibration">Raw JSON</button>
      </div>
      <section class="panel">
        <div class="debrief-head">
          <div>
            <div class="meta-line"><span class="mono">${esc(active.calibrationId)}</span><span class="sep">·</span><span class="mono">${esc(active.scenarioId)}</span><span class="sep">·</span><span>${esc(active.benchmarkType.replace(/_/g, " "))}</span></div>
            <h2 class="panel-heading" style="margin:6px 0 0;">${esc(active.expectedBandId)}</h2>
          </div>
          <div>
            <span class="debrief-score">${active.expectedFinalScore}%</span>
            <span style="margin-left:10px;" class="${active.expectedPassed ? "verdict-pass" : "verdict-fail"}">${active.expectedPassed ? "Passed" : "Not Passed"}</span>
          </div>
        </div>
        <p class="debrief-layer1"><strong>Expected 60 Second Feedback:</strong> ${esc(active.expected60SecFeedback)}</p>
        ${active.expectedTriggeredCaps.length > 0 ? `<div class="inline-note is-danger">Triggered cap: ${esc(active.expectedTriggeredCaps.join(", "))} (raw ${active.expectedOverallRawScore}% capped to ${active.expectedFinalScore}%).</div>` : ""}
        ${active.expectedFloorFailures.length > 0 ? `<div class="inline-note">Floor failure: ${esc(active.expectedFloorFailures.join("; "))}.</div>` : ""}
        <div class="transcript-box" style="max-height:none;margin-top:16px;">
          ${active.transcript.map((t) => `
            <div class="turn ${t.speaker === "rep" ? "is-rep" : "is-buyer"}">
              <div class="turn-meta"><span>${t.speaker === "rep" ? "Rep" : "Buyer"}</span></div>
              <div class="turn-bubble">${esc(t.text)}</div>
            </div>`).join("")}
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Criterion</th><th class="num">Wt</th><th class="num">Raw</th><th class="num">Wtd</th><th class="num">Floor</th><th>Evidence Quote &amp; Rationale</th></tr></thead>
            <tbody>
              ${active.expectedCriteriaResults.map((cr) => `
                <tr>
                  <td>${esc(cr.name)}</td>
                  <td class="num">${cr.weight}%</td>
                  <td class="num">${cr.rawScore}</td>
                  <td class="num">${cr.weightedContribution.toFixed(2)}</td>
                  <td class="num">${cr.floorRequired === null ? "None" : cr.floorRequired}</td>
                  <td>"${esc(cr.verbatimQuote)}"<br><span class="muted">${esc(cr.evidenceRationale)}</span></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </section>`;
  }

  function renderDownloadsList() {
    const groups = new Map();
    let totalBytes = 0;
    for (const item of MANIFEST) {
      totalBytes += state.fileSizes.get(item.file) || 0;
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
    }
    return `
      <div class="kpi-strip">
        <div class="kpi-cell"><div class="kpi-val">${MANIFEST.length}</div><div class="kpi-lbl">Validated JSON Files</div></div>
        <div class="kpi-cell"><div class="kpi-val">${state.scenarios.length}</div><div class="kpi-lbl">Scenarios</div></div>
        <div class="kpi-cell"><div class="kpi-val">${state.companies.length}</div><div class="kpi-lbl">Mock Companies</div></div>
        <div class="kpi-cell"><div class="kpi-val">${formatBytes(totalBytes)}</div><div class="kpi-lbl">Total Pack Size</div></div>
      </div>
      ${[...groups.entries()].map(([gName, items]) => `
        <section class="group-block">
          <h2 class="group-title">${esc(gName)}</h2>
          <div class="catalog-list">
            ${items.map((item) => `
              <div class="catalog-row">
                <div class="catalog-main">
                  <div class="meta-line">
                    <span class="mono">Deliverable ${esc(item.code)}</span>
                    <span class="sep">·</span>
                    <span class="mono">${esc(item.file)}</span>
                    <span class="sep">·</span>
                    <span>${formatBytes(state.fileSizes.get(item.file))}</span>
                  </div>
                  <h3 class="catalog-title" style="font-size:1.02rem;">${esc(item.title)}</h3>
                </div>
                <div class="btn-group">
                  <button type="button" class="btn-secondary" data-preview-file="${esc(item.file)}" data-preview-title="${esc(item.title)}">Preview</button>
                  <a class="btn-primary" href="./${esc(item.file)}" download="${esc(item.file)}">Download</a>
                </div>
              </div>`).join("")}
          </div>
        </section>`).join("")}
    `;
  }

  /* ================= EVENTS & BINDINGS ================= */
  function bindHandlers() {
    document.querySelectorAll("[data-tab]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.tab === state.activeTab);
    });

    const openSig = document.getElementById("btn-open-signals");
    if (openSig) {
      openSig.addEventListener("click", () => {
        const scen = getActiveScenario();
        if (!scen) return;
        signalsSheetBody.innerHTML = buildSignalsHtml(scen);
        bindSheetInnerHandlers();
        signalsSheet.hidden = false;
      });
    }

    const picker = document.getElementById("scenario-picker");
    if (picker) picker.addEventListener("change", (e) => { stopListening(); startScenario(e.target.value); render(); });

    const sendBtn = document.getElementById("btn-send-turn");
    if (sendBtn) sendBtn.addEventListener("click", handleSendTurn);

    const input = document.getElementById("rep-message-input");
    if (input) input.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); handleSendTurn(); }
    });

    const dictateBtn = document.getElementById("btn-dictate-turn");
    if (dictateBtn) dictateBtn.addEventListener("click", toggleVoiceInput);

    const ttsBtn = document.getElementById("btn-toggle-tts");
    if (ttsBtn) ttsBtn.addEventListener("click", () => {
      state.simSpeakAloud = !state.simSpeakAloud;
      if (!state.simSpeakAloud && "speechSynthesis" in window) window.speechSynthesis.cancel();
      render();
    });

    const resetBtn = document.getElementById("btn-reset-sim");
    if (resetBtn) resetBtn.addEventListener("click", () => { stopListening(); startScenario(state.simScenarioId); render(); });

    const gradeBtn = document.getElementById("btn-grade-sim");
    if (gradeBtn) gradeBtn.addEventListener("click", gradeSession);

    const retryFull = document.getElementById("btn-retry-full");
    if (retryFull) retryFull.addEventListener("click", () => { startScenario(state.simScenarioId, "Fresh full attempt started."); render(); });

    const retryMicro = document.getElementById("btn-retry-micro");
    if (retryMicro) retryMicro.addEventListener("click", () => {
      const scen = getActiveScenario();
      startScenario(state.simScenarioId, `Two minute micro retry focused on: ${scen.rubricCriteriaAndFloors.criteria[0].name}.`);
      render();
    });

    const exportBtn = document.getElementById("btn-export-session");
    if (exportBtn) exportBtn.addEventListener("click", exportTranscriptJson);

    document.querySelectorAll("[data-gold-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scen = getActiveScenario();
        const inp = document.getElementById("rep-message-input");
        const idx = Number(btn.dataset.goldIdx);
        if (inp && scen?.sampleGoldResponsesAnd60SecDebrief?.goldTurns?.[idx]) {
          inp.value = scen.sampleGoldResponsesAnd60SecDebrief.goldTurns[idx];
          inp.focus();
        }
      });
    });

    document.querySelectorAll("[data-launch-scen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        startScenario(btn.dataset.launchScen);
        state.activeTab = "simulator";
        window.location.hash = "#simulator";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    document.querySelectorAll("[data-lib-sub]").forEach((b) => b.addEventListener("click", () => { state.libSub = b.dataset.libSub; render(); }));
    document.querySelectorAll("[data-audit-sub]").forEach((b) => b.addEventListener("click", () => { state.auditSub = b.dataset.auditSub; render(); }));
    document.querySelectorAll("[data-audit-course]").forEach((b) => b.addEventListener("click", async () => {
      state.auditCourse = b.dataset.auditCourse;
      await ensureAuditLoaded(state.auditCourse);
      render();
    }));
    document.querySelectorAll("[data-audit-tier]").forEach((b) => b.addEventListener("click", () => { state.auditTierFilter = b.dataset.auditTier; render(); }));
    document.querySelectorAll("[data-fw-sub]").forEach((b) => b.addEventListener("click", () => { state.fwSub = b.dataset.fwSub; render(); }));
    document.querySelectorAll("[data-hub-sub]").forEach((b) => b.addEventListener("click", () => { state.hubSub = b.dataset.hubSub; render(); }));
    document.querySelectorAll("[data-matrix-attr]").forEach((b) => b.addEventListener("click", () => { state.matrixAttrFilter = b.dataset.matrixAttr; render(); }));
    document.querySelectorAll("[data-scen-tier]").forEach((b) => b.addEventListener("click", () => { state.scenTier = b.dataset.scenTier; render(); }));
    document.querySelectorAll("[data-scen-cat]").forEach((b) => b.addEventListener("click", () => { state.scenCategory = b.dataset.scenCat; render(); }));
    document.querySelectorAll("[data-scen-dir]").forEach((b) => b.addEventListener("click", () => { state.scenDirection = b.dataset.scenDir; render(); }));
    document.querySelectorAll("[data-cal-id]").forEach((b) => b.addEventListener("click", () => { state.activeCalId = b.dataset.calId; render(); }));

    const compSector = document.getElementById("comp-sector-select");
    if (compSector) compSector.addEventListener("change", (e) => { state.compSector = e.target.value; render(); });

    bindSearch("scen-search", "scenQuery");
    bindSearch("comp-search", "compQuery");
    bindSearch("matrix-search", "matrixQuery");

    bindSheetInnerHandlers();
    document.querySelectorAll("[data-preview-file]").forEach((btn) => {
      btn.addEventListener("click", () => openJsonModal(btn.dataset.previewFile, btn.dataset.previewTitle));
    });
  }

  function bindSheetInnerHandlers() {
    document.querySelectorAll("[data-inspect-scen]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scen = state.scenarios.find((s) => s.scenarioId === btn.dataset.inspectScen);
        if (!scen) return;
        signalsSheet.hidden = true;
        openObjectModal(scen.scenarioId, `${scen.titleCategoryDirection.title} · 15 production fields`, scen, scen._sourceFile);
      });
    });
    document.querySelectorAll("[data-open-company]").forEach((btn) => {
      btn.addEventListener("click", () => {
        signalsSheet.hidden = true;
        state.compSector = "all";
        state.compQuery = btn.dataset.openCompany;
        state.libSub = "companies";
        state.activeTab = "library";
        window.location.hash = "#library";
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function bindSearch(elId, stateKey) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener("input", (e) => {
      state[stateKey] = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const next = document.getElementById(elId);
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }

  async function ensureAuditLoaded(cid) {
    if (state.audits.has(cid)) return;
    try {
      const data = await fetch(`./course-${cid}-audit.json`).then((r) => r.json());
      state.audits.set(cid, data);
    } catch (_) {}
  }

  function render() {
    if (state.error) {
      app.innerHTML = `<div class="loading-box"><p class="verdict-fail">${esc(state.error)}</p></div>`;
      return;
    }
    if (!state.loaded) return;
    if (state.activeTab === "library") app.innerHTML = renderLibrary();
    else if (state.activeTab === "audits") app.innerHTML = renderAudits();
    else if (state.activeTab === "frameworks") app.innerHTML = renderFrameworks();
    else if (state.activeTab === "hub") app.innerHTML = renderHub();
    else app.innerHTML = renderSimulator();
    bindHandlers();
  }

  function syncTabFromHash() {
    const h = (window.location.hash || "#simulator").replace("#", "").toLowerCase();
    if (h === "scenarios") { state.activeTab = "library"; state.libSub = "scenarios"; }
    else if (h === "companies") { state.activeTab = "library"; state.libSub = "companies"; }
    else if (h === "calibration") { state.activeTab = "hub"; state.hubSub = "calibration"; }
    else if (h === "deliverables") { state.activeTab = "hub"; state.hubSub = "downloads"; }
    else if (["simulator","library","audits","frameworks","hub"].includes(h)) state.activeTab = h;
    else state.activeTab = "simulator";
  }

  async function init() {
    modalCloseBtn.addEventListener("click", () => { modal.hidden = true; });
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });
    signalsCloseBtn.addEventListener("click", () => { signalsSheet.hidden = true; });
    signalsSheet.addEventListener("click", (e) => { if (e.target === signalsSheet) signalsSheet.hidden = true; });
    modalCopyBtn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(activeModalJson); modalCopyBtn.textContent = "Copied"; }
      catch (_) { modalCopyBtn.textContent = "Copy manually"; }
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { modal.hidden = true; signalsSheet.hidden = true; }
    });
    window.addEventListener("hashchange", async () => {
      syncTabFromHash();
      if (state.activeTab === "audits") await ensureAuditLoaded(state.auditCourse);
      render();
    });

    try {
      const fFiles = [
        "deliverable-f1-core-scenarios.json",
        "deliverable-f2-supporting-part1.json",
        "deliverable-f3-supporting-part2.json",
        "deliverable-f4-standalone-scenarios.json"
      ];
      const [matrixData, f5Data, cData, dData, eData, gData, hData, iData, ...fDatas] = await Promise.all([
        fetch("./methodology-matrix.json").then((r) => r.json()),
        fetch("./deliverable-f5-mock-companies.json").then((r) => r.json()),
        fetch("./deliverable-c-interaction-rules.json").then((r) => r.json()),
        fetch("./deliverable-d-character-framework.json").then((r) => r.json()),
        fetch("./deliverable-e-rubric-scoring-spec.json").then((r) => r.json()),
        fetch("./deliverable-g-feedback-retry-rules.json").then((r) => r.json()),
        fetch("./deliverable-h-technical-mapping.json").then((r) => r.json()),
        fetch("./deliverable-i-qa-calibration.json").then((r) => r.json()),
        ...fFiles.map((f) => fetch(`./${f}`).then((r) => r.json()))
      ]);

      state.matrixData = matrixData;
      (matrixData.methodologies || []).forEach((m) => state.methods.set(m.id, m));
      state.companies = f5Data.mockCompanies || [];
      state.companies.forEach((c) => state.companyMap.set(c.mockCompanyRef, c));
      state.fwC = cData;
      state.fwD = dData;
      state.fwE = eData;
      state.fwG = gData;
      state.fwH = hData;
      state.calibration = iData.calibrationCases || [];
      state.activeCalId = state.calibration[0]?.calibrationId || null;

      fDatas.forEach((d, idx) => {
        (d.scenarios || []).forEach((s) => {
          const item = { ...s, _sourceFile: fFiles[idx] };
          state.scenarios.push(item);
          if (s.courseAndLessonRef?.lessonId) state.scenarioByLesson.set(s.courseAndLessonRef.lessonId, item);
        });
      });

      // Read deep-link query params (?scenario=... or ?audit=03)
      const params = new URLSearchParams(window.location.search);
      const qScen = params.get("scenario");
      const qAudit = params.get("audit");
      const qSub = params.get("sub");

      if (qAudit && /^[0][1-9]$/.test(qAudit)) {
        state.auditCourse = qAudit;
        await ensureAuditLoaded(qAudit);
      } else {
        await ensureAuditLoaded("01");
      }

      if (qSub === "matrix") state.auditSub = "matrix";
      if (qScen && state.scenarios.some((s) => s.scenarioId === qScen)) {
        startScenario(qScen);
        state.activeTab = "simulator";
      } else {
        startScenario(state.scenarios[0]?.scenarioId);
        syncTabFromHash();
      }

      // Fetch exact byte counts gracefully in background
      Promise.all(MANIFEST.map(async (item) => {
        try {
          const res = await fetch(`./${item.file}`, { method: "HEAD" });
          const len = Number(res.headers.get("content-length"));
          if (len > 0) state.fileSizes.set(item.file, len);
          else {
            const text = await fetch(`./${item.file}`).then((r) => r.text());
            state.fileSizes.set(item.file, new Blob([text]).size);
          }
        } catch (_) {}
      })).then(() => { if (state.activeTab === "hub" && state.hubSub === "downloads") render(); });

      state.loaded = true;
      render();
    } catch (err) {
      state.error = `Failed to load Voice Training JSON deliverables: ${err.message}`;
      render();
    }
  }

  init();
})();
