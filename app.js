/* ==========================================================================
   離散数学アトラス (Discrete Math Atlas) — Interactive Application Logic
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.DISCRETE_MATH_DATA;
  const VIS = window.DISCRETE_MATH_VISUALS;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const THEME_STORAGE = "discrete_math_theme_v1";
  const redrawRegistry = [];

  function registerRedraw(fn) {
    redrawRegistry.push(fn);
  }

  function redrawAll() {
    for (const fn of redrawRegistry) {
      try {
        fn();
      } catch (_) {}
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     1. Theme, Reading Progress & Navigation
     ------------------------------------------------------------------------ */
  function initTheme() {
    const btn = $("#theme-toggle-btn");
    const sun = $("#theme-icon-sun");
    const moon = $("#theme-icon-moon");

    function applyTheme(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      if (sun && moon) {
        sun.style.display = theme === "dark" ? "block" : "none";
        moon.style.display = theme === "dark" ? "none" : "block";
      }
      if (btn) {
        btn.setAttribute("aria-label", theme === "dark" ? "ライトモードに切替" : "ダークモードに切替");
      }
      window.requestAnimationFrame(redrawAll);
    }

    let saved = null;
    try {
      saved = window.localStorage.getItem(THEME_STORAGE);
    } catch (_) {}

    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved === "dark" || saved === "light" ? saved : prefersDark ? "dark" : "light");

    if (btn) {
      btn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme");
        const next = cur === "dark" ? "light" : "dark";
        try {
          window.localStorage.setItem(THEME_STORAGE, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
  }

  function initNavigation() {
    const progressFill = $("#reading-progress-fill");
    const backTop = $("#back-to-top-btn");
    const mobileBtn = $("#mobile-menu-btn");
    const mobileDrawer = $("#mobile-nav-drawer");

    function onScroll() {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      if (progressFill) {
        progressFill.style.width = `${Math.min(100, (scrollTop / maxScroll) * 100).toFixed(2)}%`;
      }
      if (backTop) {
        backTop.classList.toggle("is-visible", scrollTop > 480);
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (backTop) {
      backTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener("click", () => {
        const open = mobileDrawer.classList.toggle("is-open");
        mobileBtn.setAttribute("aria-expanded", open ? "true" : "false");
      });
      $$(".nav-link", mobileDrawer).forEach((link) => {
        link.addEventListener("click", () => {
          mobileDrawer.classList.remove("is-open");
          mobileBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    // Active section highlight
    const navLinks = $$(".main-nav .nav-link");
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute("href")))
      .filter(Boolean);

    if ("IntersectionObserver" in window && sections.length) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = `#${entry.target.id}`;
            navLinks.forEach((link) => {
              link.classList.toggle("is-active", link.getAttribute("href") === id);
            });
          });
        },
        { rootMargin: "-22% 0px -65% 0px", threshold: 0 }
      );
      sections.forEach((s) => obs.observe(s));
    }

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(redrawAll, 120);
    });
  }

  /* ------------------------------------------------------------------------
     2. Hero Interactive Graph Stage
     ------------------------------------------------------------------------ */
  function initHeroGraph() {
    const canvas = $("#hero-graph-canvas");
    const presetWrap = $("#hero-graph-presets");
    if (!canvas || !presetWrap) return;

    let currentId = "petersen";
    let nodes = [];
    let edges = [];
    let activeIdx = -1;
    let dragging = false;

    function loadPreset(id) {
      const g = DATA.HERO_GRAPHS[id] || DATA.HERO_GRAPHS.petersen;
      currentId = g.id;
      nodes = g.nodes.map((n) => ({ ...n }));
      edges = g.edges.map((e) => [...e]);
      activeIdx = -1;

      $$(".pill-btn", presetWrap).forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.graph === currentId);
      });

      const vEl = $("#hero-stat-v");
      const eEl = $("#hero-stat-e");
      const degEl = $("#hero-stat-deg");
      const chiEl = $("#hero-stat-chi");
      const subEl = $("#hero-graph-subtitle");

      if (vEl) vEl.textContent = String(nodes.length);
      if (eEl) eEl.textContent = String(edges.length);
      if (degEl) degEl.textContent = String(edges.length * 2);
      if (chiEl) chiEl.textContent = g.chromatic;
      if (subEl) subEl.textContent = `${g.name} — ${g.subtitle}`;

      draw();
    }

    function draw() {
      VIS.drawHeroGraph(canvas, nodes, edges, activeIdx);
    }

    function hitNode(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      for (let i = 0; i < nodes.length; i++) {
        const nx = nodes[i].x * rect.width;
        const ny = nodes[i].y * rect.height;
        if (Math.hypot(x - nx, y - ny) <= 22) return i;
      }
      return -1;
    }

    canvas.addEventListener("pointerdown", (ev) => {
      const hit = hitNode(ev.clientX, ev.clientY);
      if (hit >= 0) {
        activeIdx = hit;
        dragging = true;
        canvas.setPointerCapture(ev.pointerId);
        draw();
      }
    });

    canvas.addEventListener("pointermove", (ev) => {
      const rect = canvas.getBoundingClientRect();
      if (dragging && activeIdx >= 0) {
        const nx = Math.min(0.93, Math.max(0.07, (ev.clientX - rect.left) / rect.width));
        const ny = Math.min(0.90, Math.max(0.10, (ev.clientY - rect.top) / rect.height));
        nodes[activeIdx].x = nx;
        nodes[activeIdx].y = ny;
        draw();
      } else {
        const hit = hitNode(ev.clientX, ev.clientY);
        if (hit !== activeIdx) {
          activeIdx = hit;
          draw();
        }
      }
    });

    canvas.addEventListener("pointerup", () => {
      dragging = false;
    });

    canvas.addEventListener("pointerleave", () => {
      if (!dragging) {
        activeIdx = -1;
        draw();
      }
    });

    // Build preset buttons with concise single-row labels
    const shortLabels = {
      petersen: "ピーターセン",
      cube: "立方体 Q₃",
      k5: "K₅",
      k33: "K₃,₃",
      wheel: "車輪 W₆"
    };
    presetWrap.innerHTML = Object.values(DATA.HERO_GRAPHS)
      .map(
        (g) =>
          `<button type="button" class="pill-btn" data-graph="${g.id}">${escapeHtml(shortLabels[g.id] || g.name)}</button>`
      )
      .join("");

    presetWrap.addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-graph]");
      if (btn) loadPreset(btn.dataset.graph);
    });

    registerRedraw(draw);
    loadPreset("petersen");
  }

  /* ------------------------------------------------------------------------
     3. Chapter 1: Propositional Logic Parser & Truth Table Generator
     ------------------------------------------------------------------------ */
  function tokenizeLogic(input) {
    const tokens = [];
    let i = 0;
    const s = input.trim();
    while (i < s.length) {
      const ch = s[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (s.startsWith("<->", i)) {
        tokens.push({ type: "IFF", text: "↔" });
        i += 3;
        continue;
      }
      if (s.startsWith("->", i)) {
        tokens.push({ type: "IMP", text: "→" });
        i += 2;
        continue;
      }
      if (s.startsWith("&&", i)) {
        tokens.push({ type: "AND", text: "∧" });
        i += 2;
        continue;
      }
      if (s.startsWith("||", i)) {
        tokens.push({ type: "OR", text: "∨" });
        i += 2;
        continue;
      }
      if (ch === "↔" || ch === "=") {
        tokens.push({ type: "IFF", text: "↔" });
        i++;
        continue;
      }
      if (ch === "→") {
        tokens.push({ type: "IMP", text: "→" });
        i++;
        continue;
      }
      if (ch === "∧" || ch === "&" || ch === "*") {
        tokens.push({ type: "AND", text: "∧" });
        i++;
        continue;
      }
      if (ch === "∨" || ch === "|" || ch === "+") {
        tokens.push({ type: "OR", text: "∨" });
        i++;
        continue;
      }
      if (ch === "^" || ch === "⊕") {
        tokens.push({ type: "XOR", text: "⊕" });
        i++;
        continue;
      }
      if (ch === "!" || ch === "~" || ch === "¬") {
        tokens.push({ type: "NOT", text: "¬" });
        i++;
        continue;
      }
      if (ch === "(") {
        tokens.push({ type: "LP" });
        i++;
        continue;
      }
      if (ch === ")") {
        tokens.push({ type: "RP" });
        i++;
        continue;
      }
      if (ch === "1") {
        tokens.push({ type: "CONST", val: true });
        i++;
        continue;
      }
      if (ch === "0") {
        tokens.push({ type: "CONST", val: false });
        i++;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        const name = ch.toUpperCase();
        if (name === "T") tokens.push({ type: "CONST", val: true });
        else if (name === "F") tokens.push({ type: "CONST", val: false });
        else tokens.push({ type: "VAR", name });
        i++;
        continue;
      }
      throw new Error(`未対応の文字「${ch}」が含まれています。`);
    }
    return tokens;
  }

  function parseLogicExpr(input) {
    const tokens = tokenizeLogic(input);
    if (!tokens.length) throw new Error("論理式を入力してください。");
    let pos = 0;
    const vars = new Set();

    function peek() {
      return tokens[pos] || null;
    }

    function consume() {
      return tokens[pos++];
    }

    function parseIff() {
      let left = parseImp();
      while (peek() && peek().type === "IFF") {
        consume();
        const right = parseImp();
        left = { op: "IFF", left, right };
      }
      return left;
    }

    function parseImp() {
      let left = parseOr();
      if (peek() && peek().type === "IMP") {
        consume();
        const right = parseImp(); // right-associative
        return { op: "IMP", left, right };
      }
      return left;
    }

    function parseOr() {
      let left = parseXor();
      while (peek() && peek().type === "OR") {
        consume();
        const right = parseXor();
        left = { op: "OR", left, right };
      }
      return left;
    }

    function parseXor() {
      let left = parseAnd();
      while (peek() && peek().type === "XOR") {
        consume();
        const right = parseAnd();
        left = { op: "XOR", left, right };
      }
      return left;
    }

    function parseAnd() {
      let left = parseUnary();
      while (peek() && peek().type === "AND") {
        consume();
        const right = parseUnary();
        left = { op: "AND", left, right };
      }
      return left;
    }

    function parseUnary() {
      if (peek() && peek().type === "NOT") {
        consume();
        return { op: "NOT", arg: parseUnary() };
      }
      const tok = peek();
      if (!tok) throw new Error("式の途中で入力が終了しました。");
      if (tok.type === "LP") {
        consume();
        const inner = parseIff();
        if (!peek() || peek().type !== "RP") throw new Error("閉じ括弧「)」が不足しています。");
        consume();
        return inner;
      }
      if (tok.type === "VAR") {
        consume();
        vars.add(tok.name);
        return { op: "VAR", name: tok.name };
      }
      if (tok.type === "CONST") {
        consume();
        return { op: "CONST", val: tok.val };
      }
      throw new Error("構文エラー：演算子や変数の並びを確認してください。");
    }

    const ast = parseIff();
    if (pos < tokens.length) throw new Error("余分なトークンが残っています。");
    const varList = Array.from(vars).sort();
    if (varList.length > 4) throw new Error("変数は4種類以内（最大16行）にしてください。");
    return { ast, vars: varList };
  }

  function evalLogicAst(node, env) {
    switch (node.op) {
      case "CONST": return node.val;
      case "VAR": return Boolean(env[node.name]);
      case "NOT": return !evalLogicAst(node.arg, env);
      case "AND": return evalLogicAst(node.left, env) && evalLogicAst(node.right, env);
      case "OR": return evalLogicAst(node.left, env) || evalLogicAst(node.right, env);
      case "XOR": return evalLogicAst(node.left, env) !== evalLogicAst(node.right, env);
      case "IMP": return !evalLogicAst(node.left, env) || evalLogicAst(node.right, env);
      case "IFF": return evalLogicAst(node.left, env) === evalLogicAst(node.right, env);
      default: return false;
    }
  }

  function initLogicSection() {
    // Render proof method cards
    const proofGrid = $("#proof-methods-grid");
    if (proofGrid) {
      proofGrid.innerHTML = DATA.PROOF_METHODS.map(
        (m) => `
        <article class="concept-card">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <h3>${escapeHtml(m.name)}</h3>
            <span class="mono" style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(m.en)}</span>
          </div>
          <div class="formula-box">${escapeHtml(m.schema)}</div>
          <p>${escapeHtml(m.desc)}</p>
          <p style="font-size:0.81rem;color:var(--accent);margin-top:auto;"><strong>例：</strong>${escapeHtml(m.example)}</p>
        </article>`
      ).join("");
    }

    const presetsWrap = $("#logic-presets");
    const inputEl = $("#logic-expr-input");
    const evalBtn = $("#logic-eval-btn");
    const statusRow = $("#logic-status-row");
    const noteEl = $("#logic-preset-note");
    const tableHead = $("#truth-table-head");
    const tableBody = $("#truth-table-body");
    const dnfEl = $("#logic-dnf-output");

    if (!inputEl || !tableHead || !tableBody) return;

    function evaluate(exprText, customNote) {
      try {
        const { ast, vars } = parseLogicExpr(exprText);
        const rowCount = 1 << vars.length;
        const rows = [];
        let trueCount = 0;

        for (let mask = rowCount - 1; mask >= 0; mask--) {
          const env = {};
          vars.forEach((v, idx) => {
            env[v] = Boolean((mask >> (vars.length - 1 - idx)) & 1);
          });
          const res = evalLogicAst(ast, env);
          if (res) trueCount++;
          rows.push({ env, res });
        }

        // Pretty print expression
        const prettyExpr = exprText
          .replace(/<->/g, "↔")
          .replace(/->/g, "→")
          .replace(/&&/g, "∧")
          .replace(/\|\|/g, "∨")
          .replace(/!/g, "¬")
          .replace(/\^/g, "⊕");

        // Status tags
        let clsTag = "";
        if (trueCount === rowCount) {
          clsTag = `<span class="tag tag-jade">恒真式（トートロジー）</span>`;
        } else if (trueCount === 0) {
          clsTag = `<span class="tag tag-danger">矛盾式（常に偽）</span>`;
        } else {
          clsTag = `<span class="tag tag-accent">充足可能（偶然命題）</span>`;
        }

        statusRow.innerHTML = `${clsTag} <span class="tag">真の行：${trueCount} / ${rowCount}</span>`;
        if (noteEl && customNote !== undefined) {
          noteEl.textContent = customNote;
        }

        // Render table
        tableHead.innerHTML =
          `<tr>${vars.map((v) => `<th class="is-center mono">${escapeHtml(v)}</th>`).join("")}<th class="is-center mono">${escapeHtml(prettyExpr)}</th></tr>`;

        tableBody.innerHTML = rows
          .map((r) => {
            const cells = vars
              .map(
                (v) =>
                  `<td class="is-center mono ${r.env[v] ? "truth-true" : "truth-false"}">${r.env[v] ? "T" : "F"}</td>`
              )
              .join("");
            return `<tr class="${r.res ? "truth-row-true" : ""}">${cells}<td class="is-center mono ${r.res ? "truth-true" : "truth-false"}">${r.res ? "T (真)" : "F (偽)"}</td></tr>`;
          })
          .join("");

        // Compute Principal DNF
        if (dnfEl) {
          if (trueCount === 0) {
            dnfEl.textContent = "⊥（常に偽のため選言標準形なし）";
          } else if (vars.length === 0) {
            dnfEl.textContent = "⊤（恒真定数）";
          } else {
            const terms = rows
              .filter((r) => r.res)
              .map((r) => "(" + vars.map((v) => (r.env[v] ? v : `¬${v}`)).join(" ∧ ") + ")");
            dnfEl.textContent = terms.length <= 6 ? terms.join(" ∨ ") : `${terms.slice(0, 4).join(" ∨ ")} ∨ …（全 ${terms.length} 項）`;
          }
        }
      } catch (err) {
        statusRow.innerHTML = `<span class="logic-error">⚠ ${escapeHtml(err.message)}</span>`;
      }
    }

    if (presetsWrap) {
      presetsWrap.innerHTML = DATA.LOGIC_PRESETS.map(
        (p, idx) => `<button type="button" class="pill-btn" data-preset="${idx}">${escapeHtml(p.label)}</button>`
      ).join("");

      presetsWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-preset]");
        if (!btn) return;
        const p = DATA.LOGIC_PRESETS[Number(btn.dataset.preset)];
        if (!p) return;
        $$(".pill-btn", presetsWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
        inputEl.value = p.expr;
        evaluate(p.expr, p.note);
      });
    }

    if (evalBtn) {
      evalBtn.addEventListener("click", () => {
        $$(".pill-btn", presetsWrap).forEach((b) => b.classList.remove("is-active"));
        evaluate(inputEl.value, "カスタム論理式を評価中。変数は P, Q, R, S など（最大4変数）に対応。");
      });
    }

    inputEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        $$(".pill-btn", presetsWrap).forEach((b) => b.classList.remove("is-active"));
        evaluate(inputEl.value, "カスタム論理式を評価中。");
      }
    });

    // Initial load: Contrapositive preset
    const firstBtn = presetsWrap ? presetsWrap.querySelector('button[data-preset="1"]') : null;
    if (firstBtn) firstBtn.click();
    else evaluate("(P -> Q) <-> (!Q -> !P)", "");
  }

  /* ------------------------------------------------------------------------
     4. Chapter 2: Venn Visualizer & Binary Relation Checker
     ------------------------------------------------------------------------ */
  function initSetsAndRelations() {
    // --- A) Venn Diagram ---
    const vennCanvas = $("#venn-canvas");
    const vennPresetsWrap = $("#venn-presets");
    const vennExprEl = $("#venn-expr-display");
    const vennDescEl = $("#venn-desc-display");
    const vennElemsEl = $("#venn-elements-display");

    if (vennCanvas && vennPresetsWrap) {
      const bitToElem = { 4: 1, 2: 2, 1: 3, 6: 4, 5: 5, 3: 6, 7: 7, 0: 8 };
      const bitToTerm = {
        7: "A∩B∩C",
        6: "A∩B∩Cᶜ",
        5: "A∩Bᶜ∩C",
        4: "A∩Bᶜ∩Cᶜ",
        3: "Aᶜ∩B∩C",
        2: "Aᶜ∩B∩Cᶜ",
        1: "Aᶜ∩Bᶜ∩C",
        0: "(A∪B∪C)ᶜ"
      };

      let activeBits = new Set([2, 3, 4, 5, 6, 7]);
      let hoverBit = -1;
      let activePresetMeta = DATA.VENN_PRESETS[0];

      function updateVennInfo() {
        const elems = Array.from(activeBits)
          .map((b) => bitToElem[b])
          .sort((a, b) => a - b);

        if (vennElemsEl) {
          vennElemsEl.textContent = elems.length ? `{ ${elems.join(", ")} }（${elems.length} / 8 領域）` : "∅（空集合）";
        }
        if (activePresetMeta) {
          if (vennExprEl) vennExprEl.textContent = activePresetMeta.expr;
          if (vennDescEl) vennDescEl.textContent = activePresetMeta.desc;
        } else {
          const sortedBits = Array.from(activeBits).sort((a, b) => b - a);
          if (vennExprEl) {
            vennExprEl.textContent =
              sortedBits.length === 0
                ? "∅"
                : sortedBits.length === 8
                ? "U（全体集合）"
                : sortedBits.map((b) => bitToTerm[b]).join(" ∪ ");
          }
          if (vennDescEl) {
            vennDescEl.textContent = "領域を直接クリックしてカスタム集合を構成中。プリセットに戻すと代表的な集合法則を確認できます。";
          }
        }
      }

      function drawVenn() {
        VIS.drawVennDiagram(vennCanvas, activeBits, hoverBit);
      }

      vennPresetsWrap.innerHTML = DATA.VENN_PRESETS.map(
        (p) => `<button type="button" class="pill-btn" data-venn="${p.id}">${escapeHtml(p.label)}</button>`
      ).join("");

      vennPresetsWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-venn]");
        if (!btn) return;
        const p = DATA.VENN_PRESETS.find((x) => x.id === btn.dataset.venn);
        if (!p) return;
        activePresetMeta = p;
        activeBits = new Set(p.bits);
        $$(".pill-btn", vennPresetsWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
        updateVennInfo();
        drawVenn();
      });

      vennCanvas.addEventListener("pointermove", (ev) => {
        const b = VIS.hitTestVenn(vennCanvas, ev.clientX, ev.clientY);
        if (b !== hoverBit) {
          hoverBit = b;
          drawVenn();
        }
      });

      vennCanvas.addEventListener("pointerleave", () => {
        if (hoverBit !== -1) {
          hoverBit = -1;
          drawVenn();
        }
      });

      vennCanvas.addEventListener("click", (ev) => {
        const b = VIS.hitTestVenn(vennCanvas, ev.clientX, ev.clientY);
        if (b < 0) return;
        if (activeBits.has(b)) activeBits.delete(b);
        else activeBits.add(b);
        activePresetMeta = null;
        $$(".pill-btn", vennPresetsWrap).forEach((btn) => btn.classList.remove("is-active"));
        updateVennInfo();
        drawVenn();
      });

      registerRedraw(drawVenn);
      const firstVenn = vennPresetsWrap.querySelector('button[data-venn="union_ab"]');
      if (firstVenn) firstVenn.click();
    }

    // --- B) Binary Relation Checker ---
    const matrixWrap = $("#relation-matrix");
    const relCanvas = $("#relation-canvas");
    const relPresetsWrap = $("#relation-presets");
    const relPropsWrap = $("#relation-props");
    const relSummaryEl = $("#relation-summary");

    if (matrixWrap && relCanvas) {
      let matrix = DATA.RELATION_PRESETS[0].matrix.map((r) => [...r]);

      function analyzeRelation() {
        const n = 4;
        // Reflexive
        let reflFail = null;
        for (let i = 0; i < n; i++) {
          if (!matrix[i][i]) {
            reflFail = `(${i + 1}, ${i + 1}) ∉ R`;
            break;
          }
        }
        // Symmetric
        let symFail = null;
        for (let i = 0; i < n && !symFail; i++) {
          for (let j = 0; j < n; j++) {
            if (matrix[i][j] && !matrix[j][i]) {
              symFail = `(${i + 1}, ${j + 1}) ∈ R だが (${j + 1}, ${i + 1}) ∉ R`;
              break;
            }
          }
        }
        // Antisymmetric
        let antiFail = null;
        for (let i = 0; i < n && !antiFail; i++) {
          for (let j = i + 1; j < n; j++) {
            if (matrix[i][j] && matrix[j][i]) {
              antiFail = `(${i + 1}, ${j + 1}) と (${j + 1}, ${i + 1}) の両方が存在`;
              break;
            }
          }
        }
        // Transitive
        let transFail = null;
        for (let i = 0; i < n && !transFail; i++) {
          for (let j = 0; j < n && !transFail; j++) {
            if (!matrix[i][j]) continue;
            for (let k = 0; k < n; k++) {
              if (matrix[j][k] && !matrix[i][k]) {
                transFail = `(${i + 1},${j + 1}), (${j + 1},${k + 1}) ∈ R だが (${i + 1},${k + 1}) ∉ R`;
                break;
              }
            }
          }
        }

        const isRefl = !reflFail;
        const isSym = !symFail;
        const isAnti = !antiFail;
        const isTrans = !transFail;
        const isEquiv = isRefl && isSym && isTrans;
        const isPoset = isRefl && isAnti && isTrans;

        let isTotal = isPoset;
        if (isTotal) {
          for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
              if (!matrix[i][j] && !matrix[j][i]) isTotal = false;
            }
          }
        }

        const items = [
          { name: "反射律", ok: isRefl, note: isRefl ? "すべての (a, a) が成立" : `反例: ${reflFail}` },
          { name: "対称律", ok: isSym, note: isSym ? "aRb ⇒ bRa が常に成立" : `反例: ${symFail}` },
          { name: "反対称律", ok: isAnti, note: isAnti ? "異なる2元で相互矢印なし" : `反例: ${antiFail}` },
          { name: "推移律", ok: isTrans, note: isTrans ? "aRb ∧ bRc ⇒ aRc が成立" : `反例: ${transFail}` }
        ];

        if (relPropsWrap) {
          relPropsWrap.innerHTML = items
            .map(
              (it) => `
              <div class="relation-prop-item">
                <div class="relation-prop-head">
                  <span>${it.name}</span>
                  <span class="tag ${it.ok ? "tag-jade" : "tag-danger"}">${it.ok ? "成立 ✓" : "不成立 ✗"}</span>
                </div>
                <div class="relation-prop-note mono">${escapeHtml(it.note)}</div>
              </div>`
            )
            .join("");
        }

        if (relSummaryEl) {
          const badges = [];
          if (isEquiv) {
            // Compute equivalence classes
            const seen = new Set();
            const classes = [];
            for (let i = 0; i < n; i++) {
              if (seen.has(i)) continue;
              const cls = [];
              for (let j = 0; j < n; j++) {
                if (matrix[i][j]) {
                  cls.push(j + 1);
                  seen.add(j);
                }
              }
              classes.push(`{${cls.join(", ")}}`);
            }
            badges.push(`<span class="tag tag-jade">同値関係</span> 商集合 A/R = { ${classes.join(", ")} }`);
          }
          if (isTotal) {
            badges.push(`<span class="tag tag-accent">全順序（鎖）</span>`);
          } else if (isPoset) {
            badges.push(`<span class="tag tag-accent">半順序（ポセット）</span>`);
          }
          if (!badges.length) {
            badges.push(`<span class="tag">一般の二項関係</span>（同値関係・半順序の条件は未達成）`);
          }
          relSummaryEl.innerHTML = badges.join(" ");
        }
      }

      function renderMatrix() {
        let html = `<span class="matrix-axis"></span>`;
        for (let j = 1; j <= 4; j++) html += `<span class="matrix-axis">${j}</span>`;
        for (let i = 0; i < 4; i++) {
          html += `<span class="matrix-axis">${i + 1}</span>`;
          for (let j = 0; j < 4; j++) {
            const on = matrix[i][j] === 1;
            html += `<button type="button" class="matrix-cell ${on ? "is-on" : ""}" data-r="${i}" data-c="${j}" aria-label="(${i + 1},${j + 1}) を切替">${on ? "1" : "0"}</button>`;
          }
        }
        matrixWrap.innerHTML = html;
      }

      function refreshRelation() {
        renderMatrix();
        analyzeRelation();
        VIS.drawRelationDigraph(relCanvas, matrix);
      }

      matrixWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button.matrix-cell");
        if (!btn) return;
        const r = Number(btn.dataset.r);
        const c = Number(btn.dataset.c);
        matrix[r][c] = matrix[r][c] ? 0 : 1;
        $$(".pill-btn", relPresetsWrap).forEach((b) => b.classList.remove("is-active"));
        refreshRelation();
      });

      if (relPresetsWrap) {
        relPresetsWrap.innerHTML = DATA.RELATION_PRESETS.map(
          (p) => `<button type="button" class="pill-btn" data-rel="${p.id}">${escapeHtml(p.label.split("（")[0])}</button>`
        ).join("");

        relPresetsWrap.addEventListener("click", (ev) => {
          const btn = ev.target.closest("button[data-rel]");
          if (!btn) return;
          const p = DATA.RELATION_PRESETS.find((x) => x.id === btn.dataset.rel);
          if (!p) return;
          matrix = p.matrix.map((row) => [...row]);
          $$(".pill-btn", relPresetsWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
          const noteEl = $("#relation-preset-note");
          if (noteEl) noteEl.textContent = p.desc;
          refreshRelation();
        });
      }

      registerRedraw(() => VIS.drawRelationDigraph(relCanvas, matrix));
      const firstRel = relPresetsWrap ? relPresetsWrap.querySelector('button[data-rel="divides"]') : null;
      if (firstRel) firstRel.click();
      else refreshRelation();
    }
  }

  /* ------------------------------------------------------------------------
     5. Chapter 3: Pascal's Triangle & BigInt Counting / Birthday Paradox
     ------------------------------------------------------------------------ */
  function bigFact(n) {
    let res = 1n;
    for (let i = 2n; i <= BigInt(n); i++) res *= i;
    return res;
  }

  function bigComb(n, k) {
    if (k < 0 || k > n) return 0n;
    if (k === 0 || k === n) return 1n;
    const kk = Math.min(k, n - k);
    let num = 1n;
    let den = 1n;
    for (let i = 1; i <= kk; i++) {
      num *= BigInt(n - i + 1);
      den *= BigInt(i);
    }
    return num / den;
  }

  function bigPerm(n, r) {
    if (r < 0 || r > n) return 0n;
    let res = 1n;
    for (let i = 0; i < r; i++) res *= BigInt(n - i);
    return res;
  }

  function bigPow(base, exp) {
    return BigInt(base) ** BigInt(exp);
  }

  // Stirling numbers of the second kind S(n, k)
  function bigStirling2(n, k) {
    if (n === 0 && k === 0) return 1n;
    if (k <= 0 || k > n) return 0n;
    const dp = Array.from({ length: n + 1 }, () => Array(k + 1).fill(0n));
    dp[0][0] = 1n;
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= Math.min(i, k); j++) {
        dp[i][j] = BigInt(j) * dp[i - 1][j] + dp[i - 1][j - 1];
      }
    }
    return dp[n][k];
  }

  function formatBig(val) {
    const s = val.toString();
    if (s.length <= 15) return Number(val).toLocaleString("ja-JP");
    return `${s.slice(0, 1)}.${s.slice(1, 5)} × 10^${s.length - 1}`;
  }

  function initCombinatoricsSection() {
    // --- A) Pascal's Triangle ---
    const pascalStage = $("#pascal-stage");
    const rowsRange = $("#pascal-rows-range");
    const rowsLabel = $("#pascal-rows-val");
    const modWrap = $("#pascal-mod-controls");
    const infoEl = $("#pascal-selection-info");

    if (pascalStage && rowsRange) {
      let numRows = 10;
      let modVal = 0; // 0 = exact, 2, 3, 5, -1 = fibonacci diagonal
      let selected = { n: 5, k: 2 };

      function renderPascal() {
        if (rowsLabel) rowsLabel.textContent = `${numRows} 段 (n = 0..${numRows - 1})`;
        // Precompute triangle with BigInt
        const tri = [];
        for (let n = 0; n < numRows; n++) {
          const row = [];
          for (let k = 0; k <= n; k++) {
            row.push(k === 0 || k === n ? 1n : tri[n - 1][k - 1] + tri[n - 1][k]);
          }
          tri.push(row);
        }

        // Clamp selected
        if (selected.n >= numRows) selected = { n: numRows - 1, k: Math.floor((numRows - 1) / 2) };
        if (selected.k > selected.n) selected.k = selected.n;

        // Fibonacci diagonal cells for diagonal D = selected.n
        const fibDiagIndex = Math.min(numRows - 1, selected.n);
        let fibSum = 0n;
        const fibCells = new Set();
        if (modVal === -1) {
          for (let k = 0; 2 * k <= fibDiagIndex; k++) {
            const rn = fibDiagIndex - k;
            fibCells.add(`${rn}-${k}`);
            fibSum += tri[rn][k];
          }
        }

        let html = "";
        for (let n = 0; n < numRows; n++) {
          html += `<div class="pascal-row">`;
          for (let k = 0; k <= n; k++) {
            const val = tri[n][k];
            let cls = "pascal-cell";
            let label = val.toString();

            if (modVal > 0) {
              const rem = Number(val % BigInt(modVal));
              label = String(rem);
              if (rem === 1) cls += " is-mod-nonzero";
              else if (rem > 1) cls += " is-mod-alt";
            } else if (modVal === -1) {
              if (fibCells.has(`${n}-${k}`)) cls += " is-fib";
            }

            if (modVal <= 0) {
              if (n === selected.n && k === selected.k) cls += " is-selected";
              else if (
                modVal === 0 &&
                selected.n > 0 &&
                n === selected.n - 1 &&
                (k === selected.k - 1 || k === selected.k)
              ) {
                cls += " is-parent";
              }
            }

            html += `<button type="button" class="${cls}" data-n="${n}" data-k="${k}" title="C(${n},${k}) = ${val}">${label}</button>`;
          }
          html += `</div>`;
        }
        pascalStage.innerHTML = html;

        if (infoEl) {
          const val = tri[selected.n][selected.k];
          if (modVal === -1) {
            infoEl.innerHTML = `浅い斜め和（対角 #${fibDiagIndex + 1}）：ハイライトされた二項係数の和 = <strong>${fibSum.toString()}</strong>（フィボナッチ数列 F<sub>${fibDiagIndex + 1}</sub>！）`;
          } else if (modVal === 2) {
            infoEl.innerHTML = `<strong>Mod 2（奇数を着色）：</strong>段数を 12〜16 に増やすと、有名なフラクタル図形<strong>「シェルピンスキーの三角形」</strong>が浮かび上がります！選択中：C(${selected.n}, ${selected.k}) = ${val} ≡ ${val % 2n} (mod 2)`;
          } else if (modVal > 2) {
            infoEl.innerHTML = `<strong>Mod ${modVal}：</strong>素数法 p で剰余を取ると、リュカの定理により自己相似フラクタル構造が現れます。選択中：C(${selected.n}, ${selected.k}) = ${val} ≡ ${val % BigInt(modVal)} (mod ${modVal})`;
          } else if (selected.n > 0 && selected.k > 0 && selected.k < selected.n) {
            const p1 = tri[selected.n - 1][selected.k - 1];
            const p2 = tri[selected.n - 1][selected.k];
            infoEl.innerHTML = `選択中：<strong>C(${selected.n}, ${selected.k}) = ${val}</strong>　｜　パスカルの恒等式：C(${selected.n - 1}, ${selected.k - 1}) + C(${selected.n - 1}, ${selected.k}) = <strong>${p1} + ${p2} = ${val}</strong>`;
          } else {
            infoEl.innerHTML = `選択中：<strong>C(${selected.n}, ${selected.k}) = ${val}</strong>（両端は常に 1）。内側のセルをクリックすると親2セルとの和が確認できます。`;
          }
        }
      }

      rowsRange.addEventListener("input", () => {
        numRows = Number(rowsRange.value);
        renderPascal();
      });

      if (modWrap) {
        modWrap.addEventListener("click", (ev) => {
          const btn = ev.target.closest("button[data-mod]");
          if (!btn) return;
          modVal = Number(btn.dataset.mod);
          $$(".pill-btn", modWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
          if (modVal === 2 && numRows < 14) {
            numRows = 15;
            rowsRange.value = "15";
          }
          renderPascal();
        });
      }

      pascalStage.addEventListener("click", (ev) => {
        const cell = ev.target.closest("button.pascal-cell");
        if (!cell) return;
        selected = { n: Number(cell.dataset.n), k: Number(cell.dataset.k) };
        renderPascal();
      });

      renderPascal();
    }

    // --- B) Counting Calculator & Birthday Paradox ---
    const nSlider = $("#count-n-range");
    const rSlider = $("#count-r-range");
    const kSlider = $("#bday-k-range");
    const bdayCanvas = $("#birthday-canvas");

    function updateCounting() {
      if (!nSlider || !rSlider) return;
      const n = Number(nSlider.value);
      const r = Number(rSlider.value);
      const nVal = $("#count-n-val");
      const rVal = $("#count-r-val");
      if (nVal) nVal.textContent = String(n);
      if (rVal) rVal.textContent = String(r);

      const permEl = $("#res-perm");
      const combEl = $("#res-comb");
      const repPermEl = $("#res-rep-perm");
      const repCombEl = $("#res-rep-comb");
      const stirEl = $("#res-stirling");

      if (permEl) permEl.textContent = r <= n ? formatBig(bigPerm(n, r)) : "0 (r > n)";
      if (combEl) combEl.textContent = r <= n ? formatBig(bigComb(n, r)) : "0 (r > n)";
      if (repPermEl) repPermEl.textContent = formatBig(bigPow(n, r));
      if (repCombEl) repCombEl.textContent = formatBig(bigComb(n + r - 1, r));
      if (stirEl) stirEl.textContent = r <= n && r > 0 ? formatBig(bigStirling2(n, r)) : r === 0 && n === 0 ? "1" : "0";
    }

    function updateBirthday() {
      if (!kSlider || !bdayCanvas) return;
      const k = Number(kSlider.value);
      const kLabel = $("#bday-k-val");
      const probEl = $("#bday-prob-val");
      const pairsEl = $("#bday-pairs-val");
      const p = VIS.birthdayProb(k);
      if (kLabel) kLabel.textContent = `${k} 人`;
      if (probEl) probEl.textContent = `${(p * 100).toFixed(2)}%`;
      if (pairsEl) pairsEl.textContent = `${((k * (k - 1)) / 2).toLocaleString("ja-JP")} 組`;
      VIS.drawBirthdayChart(bdayCanvas, k);
    }

    if (nSlider) nSlider.addEventListener("input", updateCounting);
    if (rSlider) rSlider.addEventListener("input", updateCounting);
    if (kSlider) kSlider.addEventListener("input", updateBirthday);

    updateCounting();
    if (bdayCanvas) {
      registerRedraw(updateBirthday);
      updateBirthday();
    }
  }

  /* ------------------------------------------------------------------------
     6. Chapter 4: Interactive Graph Algorithm Lab
     ------------------------------------------------------------------------ */
  function edgeKey(u, v) {
    return u < v ? `${u}-${v}` : `${v}-${u}`;
  }

  function buildAdjacency(graph) {
    const adj = Array.from({ length: graph.nodes.length }, () => []);
    graph.edges.forEach((e) => {
      adj[e.u].push({ to: e.v, w: e.w });
      adj[e.v].push({ to: e.u, w: e.w });
    });
    adj.forEach((list) => list.sort((a, b) => a.to - b.to));
    return adj;
  }

  function generateGraphSteps(graph, algoId) {
    const adj = buildAdjacency(graph);
    const n = graph.nodes.length;
    const labelOf = (id) => graph.nodes[id].label;
    const steps = [];

    function snap(msg, partial) {
      steps.push({
        msg,
        visited: new Set(partial.visited || []),
        frontier: new Set(partial.frontier || []),
        activeEdges: new Set(partial.activeEdges || []),
        pathEdges: new Set(partial.pathEdges || []),
        pathNodes: new Set(partial.pathNodes || []),
        rejectedEdges: new Set(partial.rejectedEdges || []),
        currentEdge: partial.currentEdge || null,
        currentNode: partial.currentNode !== undefined ? partial.currentNode : -1,
        dists: { ...(partial.dists || {}) },
        colors: { ...(partial.colors || {}) }
      });
    }

    if (algoId === "bfs") {
      const start = graph.startNode;
      const visited = new Set([start]);
      const queue = [start];
      const dists = { [start]: 0 };
      const activeEdges = new Set();

      snap(`BFS 開始：始点 ${labelOf(start)} を距離 0 でキューへ追加します。`, {
        visited, frontier: new Set(queue), dists, currentNode: start
      });

      while (queue.length) {
        const u = queue.shift();
        snap(`キューの先頭 ${labelOf(u)}（距離 ${dists[u]}）を取り出し、隣接頂点を調べます。`, {
          visited, frontier: new Set(queue), activeEdges, dists, currentNode: u
        });
        for (const { to } of adj[u]) {
          if (!visited.has(to)) {
            visited.add(to);
            dists[to] = dists[u] + 1;
            queue.push(to);
            activeEdges.add(edgeKey(u, to));
            snap(`未訪問の ${labelOf(to)} を発見！辺 (${labelOf(u)}, ${labelOf(to)}) を探索木に追加（距離 ${dists[to]}）。`, {
              visited, frontier: new Set(queue), activeEdges, dists, currentNode: to, currentEdge: edgeKey(u, to)
            });
          }
        }
      }
      snap(`BFS 完了：始点 ${labelOf(start)} から到達可能な全 ${visited.size} 頂点への最小ホップ数が確定しました。`, {
        visited, activeEdges, dists
      });
      return steps;
    }

    if (algoId === "dfs") {
      const start = graph.startNode;
      const visited = new Set();
      const activeEdges = new Set();
      const order = [];

      snap(`DFS 開始：始点 ${labelOf(start)} から行けるところまで深く潜ります。`, {
        currentNode: start
      });

      function dfs(u) {
        visited.add(u);
        order.push(labelOf(u));
        snap(`頂点 ${labelOf(u)} に到達（訪問順 #${order.length}）。隣接する未訪問頂点を探します。`, {
          visited, activeEdges, currentNode: u
        });
        for (const { to } of adj[u]) {
          if (!visited.has(to)) {
            activeEdges.add(edgeKey(u, to));
            snap(`辺 (${labelOf(u)}, ${labelOf(to)}) を辿って ${labelOf(to)} へ深く進みます。`, {
              visited, activeEdges, currentNode: to, currentEdge: edgeKey(u, to)
            });
            dfs(to);
            snap(`${labelOf(to)} の探索を終え、${labelOf(u)} へバックトラックします。`, {
              visited, activeEdges, currentNode: u
            });
          }
        }
      }
      dfs(start);
      snap(`DFS 完了！訪問順：${order.join(" → ")}`, { visited, activeEdges });
      return steps;
    }

    if (algoId === "dijkstra") {
      const start = graph.startNode;
      const target = graph.targetNode;
      const dists = {};
      const prev = {};
      for (let i = 0; i < n; i++) dists[i] = Infinity;
      dists[start] = 0;

      const visited = new Set();
      const frontier = new Set([start]);
      const activeEdges = new Set();

      snap(`ダイクストラ法開始：始点 ${labelOf(start)} の距離を 0、他を ∞ に初期化します（目標：${labelOf(target)}）。`, {
        visited, frontier, dists, currentNode: start
      });

      while (visited.size < n) {
        let u = -1;
        let best = Infinity;
        for (let i = 0; i < n; i++) {
          if (!visited.has(i) && dists[i] < best) {
            best = dists[i];
            u = i;
          }
        }
        if (u === -1) break;
        visited.add(u);
        frontier.delete(u);
        if (prev[u] !== undefined) activeEdges.add(edgeKey(prev[u], u));

        snap(`未確定の中で最小距離の頂点 ${labelOf(u)}（d = ${dists[u]}）を確定します。`, {
          visited, frontier, activeEdges, dists, currentNode: u
        });

        for (const { to, w } of adj[u]) {
          if (visited.has(to)) continue;
          const cand = dists[u] + w;
          if (cand < dists[to]) {
            const oldStr = dists[to] === Infinity ? "∞" : String(dists[to]);
            dists[to] = cand;
            prev[to] = u;
            frontier.add(to);
            snap(`緩和成功：${labelOf(u)} → ${labelOf(to)}（重み ${w}）で距離が ${oldStr} → ${cand} に短縮！`, {
              visited, frontier, activeEdges, dists, currentNode: to, currentEdge: edgeKey(u, to)
            });
          }
        }
      }

      // Reconstruct shortest path
      const pathNodes = new Set();
      const pathEdges = new Set();
      const pathList = [];
      let cur = target;
      while (cur !== undefined && dists[target] < Infinity) {
        pathNodes.add(cur);
        pathList.unshift(labelOf(cur));
        if (prev[cur] !== undefined) pathEdges.add(edgeKey(prev[cur], cur));
        cur = prev[cur];
      }

      snap(
        dists[target] < Infinity
          ? `完了！最短経路 ${pathList.join(" → ")}（総コスト = ${dists[target]}）が確定しました。`
          : `頂点 ${labelOf(target)} へは到達できませんでした。`,
        { visited, activeEdges, pathNodes, pathEdges, dists }
      );
      return steps;
    }

    if (algoId === "kruskal") {
      const sorted = [...graph.edges].sort((a, b) => a.w - b.w);
      const parent = Array.from({ length: n }, (_, i) => i);
      const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
      const activeEdges = new Set();
      const rejectedEdges = new Set();
      const visited = new Set();
      let totalWeight = 0;

      snap(`クルスカル法開始：全 ${sorted.length} 本の辺を重みの小さい順に並べ、閉路を作らない辺を採用します。`, {});

      for (const e of sorted) {
        const ek = edgeKey(e.u, e.v);
        const ru = find(e.u);
        const rv = find(e.v);
        if (ru !== rv) {
          parent[ru] = rv;
          activeEdges.add(ek);
          visited.add(e.u);
          visited.add(e.v);
          totalWeight += e.w;
          snap(`辺 (${labelOf(e.u)}, ${labelOf(e.v)}) 重み ${e.w} を採用！閉路を作らないため MST に追加（累計重み ${totalWeight}）。`, {
            visited, activeEdges, rejectedEdges, currentEdge: ek
          });
          if (activeEdges.size === n - 1) break;
        } else {
          rejectedEdges.add(ek);
          snap(`辺 (${labelOf(e.u)}, ${labelOf(e.v)}) 重み ${e.w} はスキップ：既に連結であり閉路（サイクル）を形成します。`, {
            visited, activeEdges, rejectedEdges, currentEdge: ek
          });
        }
      }
      snap(`最小全域木 (MST) 完成！辺数 ${activeEdges.size} = |V|−1、総重み = ${totalWeight}。`, {
        visited, activeEdges, rejectedEdges
      });
      return steps;
    }

    if (algoId === "coloring") {
      const colors = {};
      snap(`貪欲グラフ彩色開始：隣接する頂点が同じ色にならないよう、最小の色番号から割り当てます。`, { colors });
      let maxColor = 0;
      for (let u = 0; u < n; u++) {
        const used = new Set();
        for (const { to } of adj[u]) {
          if (colors[to] !== undefined) used.add(colors[to]);
        }
        let c = 0;
        while (used.has(c)) c++;
        colors[u] = c;
        if (c > maxColor) maxColor = c;
        snap(`頂点 ${labelOf(u)} に「色 ${c + 1}」を割当て（隣接使用色：${used.size ? Array.from(used).map((x) => `色${x + 1}`).join(", ") : "なし"}）。`, {
          colors, currentNode: u
        });
      }
      snap(`グラフ彩色完了！合計 ${maxColor + 1} 色で隣接頂点の衝突ゼロを達成しました。`, { colors });
      return steps;
    }

    return steps;
  }

  function initGraphLab() {
    const canvas = $("#graph-lab-canvas");
    const presetWrap = $("#graph-lab-presets");
    const algoWrap = $("#graph-algo-buttons");
    const stepBanner = $("#graph-step-banner");
    const stepCounter = $("#graph-step-counter");
    const playBtn = $("#graph-play-btn");
    const prevBtn = $("#graph-prev-btn");
    const nextBtn = $("#graph-next-btn");
    const resetBtn = $("#graph-reset-btn");
    if (!canvas) return;

    let currentPreset = "network";
    let currentAlgo = "dijkstra";
    let graph = null;
    let steps = [];
    let stepIdx = 0;
    let timer = 0;
    let dragIdx = -1;

    function stopPlay() {
      if (timer) {
        window.clearInterval(timer);
        timer = 0;
      }
      if (playBtn) playBtn.textContent = "▶ 自動再生";
    }

    function loadGraph(presetId) {
      stopPlay();
      const src = DATA.GRAPH_LAB_PRESETS[presetId] || DATA.GRAPH_LAB_PRESETS.network;
      currentPreset = src.id;
      graph = {
        nodes: src.nodes.map((n) => ({ ...n })),
        edges: src.edges.map((e) => ({ ...e })),
        startNode: src.defaultStart,
        targetNode: src.defaultTarget
      };
      if (presetWrap) {
        $$(".pill-btn", presetWrap).forEach((b) =>
          b.classList.toggle("is-active", b.dataset.preset === currentPreset)
        );
      }
      rebuildSteps();
    }

    function rebuildSteps() {
      stopPlay();
      steps = generateGraphSteps(graph, currentAlgo);
      stepIdx = 0;
      render();
    }

    function render() {
      const st = steps[stepIdx] || {};
      VIS.drawGraphLab(canvas, graph, st, currentAlgo);
      if (stepBanner) stepBanner.textContent = st.msg || "";
      if (stepCounter) stepCounter.textContent = `STEP ${stepIdx + 1} / ${steps.length}`;
    }

    if (presetWrap) {
      presetWrap.innerHTML = Object.values(DATA.GRAPH_LAB_PRESETS)
        .map((p) => `<button type="button" class="pill-btn" data-preset="${p.id}">${escapeHtml(p.name)}</button>`)
        .join("");
      presetWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-preset]");
        if (btn) loadGraph(btn.dataset.preset);
      });
    }

    if (algoWrap) {
      algoWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-algo]");
        if (!btn) return;
        currentAlgo = btn.dataset.algo;
        $$(".pill-btn", algoWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
        rebuildSteps();
      });
    }

    if (playBtn) {
      playBtn.addEventListener("click", () => {
        if (timer) {
          stopPlay();
          return;
        }
        if (stepIdx >= steps.length - 1) stepIdx = 0;
        playBtn.textContent = "❚❚ 一時停止";
        timer = window.setInterval(() => {
          if (stepIdx < steps.length - 1) {
            stepIdx++;
            render();
          } else {
            stopPlay();
          }
        }, 720);
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        stopPlay();
        if (stepIdx > 0) {
          stepIdx--;
          render();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        stopPlay();
        if (stepIdx < steps.length - 1) {
          stepIdx++;
          render();
        }
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        stopPlay();
        stepIdx = 0;
        render();
      });
    }

    // Allow dragging nodes smoothly inside Graph Lab
    canvas.addEventListener("pointerdown", (ev) => {
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      for (let i = 0; i < graph.nodes.length; i++) {
        const nx = graph.nodes[i].x * rect.width;
        const ny = graph.nodes[i].y * rect.height;
        if (Math.hypot(x - nx, y - ny) <= 22) {
          dragIdx = i;
          canvas.setPointerCapture(ev.pointerId);
          return;
        }
      }
    });

    canvas.addEventListener("pointermove", (ev) => {
      if (dragIdx < 0) return;
      const rect = canvas.getBoundingClientRect();
      graph.nodes[dragIdx].x = Math.min(0.93, Math.max(0.07, (ev.clientX - rect.left) / rect.width));
      graph.nodes[dragIdx].y = Math.min(0.86, Math.max(0.10, (ev.clientY - rect.top) / rect.height));
      render();
    });

    canvas.addEventListener("pointerup", () => {
      dragIdx = -1;
    });

    registerRedraw(render);
    loadGraph("network");
  }

  /* ------------------------------------------------------------------------
     7. Chapter 5: Extended Euclidean Algorithm & Mini RSA Simulator
     ------------------------------------------------------------------------ */
  function extendedGcd(a, b) {
    const steps = [];
    let r0 = a;
    let r1 = b;
    let s0 = 1;
    let s1 = 0;
    let t0 = 0;
    let t1 = 1;

    while (r1 !== 0) {
      const q = Math.floor(r0 / r1);
      const r2 = r0 - q * r1;
      const s2 = s0 - q * s1;
      const t2 = t0 - q * t1;
      steps.push({ a: r0, b: r1, q, r: r2 });
      r0 = r1;
      r1 = r2;
      s0 = s1;
      s1 = s2;
      t0 = t1;
      t1 = t2;
    }
    return { gcd: r0, x: s0, y: t0, steps };
  }

  function isPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n % 2 === 0) return n === 2;
    for (let i = 3; i * i <= n; i += 2) {
      if (n % i === 0) return false;
    }
    return true;
  }

  function modPowBig(base, exp, mod) {
    let result = 1n;
    let b = BigInt(base) % BigInt(mod);
    let e = BigInt(exp);
    const m = BigInt(mod);
    while (e > 0n) {
      if (e & 1n) result = (result * b) % m;
      e >>= 1n;
      b = (b * b) % m;
    }
    return result;
  }

  function initNumberTheorySection() {
    // --- A) Extended Euclidean ---
    const inputA = $("#euclid-a");
    const inputB = $("#euclid-b");
    const tbody = $("#euclid-steps-body");
    const gcdEl = $("#euclid-gcd-val");
    const bezoutEl = $("#euclid-bezout-val");
    const invEl = $("#euclid-inv-val");

    function calcEuclid() {
      if (!inputA || !inputB) return;
      const a = Math.max(1, Math.min(999999, parseInt(inputA.value, 10) || 1));
      const b = Math.max(1, Math.min(999999, parseInt(inputB.value, 10) || 1));
      const res = extendedGcd(a, b);

      if (gcdEl) gcdEl.textContent = String(res.gcd);
      if (bezoutEl) {
        const ySign = res.y >= 0 ? `+ ${res.y}` : `− ${Math.abs(res.y)}`;
        bezoutEl.textContent = `${a}×(${res.x}) ${ySign}×${b} = ${res.gcd}`;
      }
      if (invEl) {
        if (res.gcd === 1 && b > 1) {
          const inv = ((res.x % b) + b) % b;
          invEl.textContent = `${inv} （${a}×${inv} ≡ ${(a * inv) % b} mod ${b}）`;
        } else {
          invEl.textContent = "存在しない（互いに素でない）";
        }
      }

      if (tbody) {
        tbody.innerHTML = res.steps
          .map(
            (st, idx) => `
            <tr>
              <td class="mono">${idx + 1}</td>
              <td class="mono">${st.a} = ${st.q} × ${st.b} + <strong>${st.r}</strong></td>
              <td class="mono is-center">${st.q}</td>
              <td class="mono is-center">${st.r}</td>
            </tr>`
          )
          .join("");
      }
    }

    if (inputA && inputB) {
      inputA.addEventListener("input", calcEuclid);
      inputB.addEventListener("input", calcEuclid);
      const euclidPresets = $("#euclid-presets");
      if (euclidPresets) {
        euclidPresets.addEventListener("click", (ev) => {
          const btn = ev.target.closest("button[data-pair]");
          if (!btn) return;
          const [pa, pb] = btn.dataset.pair.split(",");
          inputA.value = pa;
          inputB.value = pb;
          calcEuclid();
        });
      }
      calcEuclid();
    }

    // --- B) Mini RSA Simulator ---
    const pSel = $("#rsa-p-select");
    const qSel = $("#rsa-q-select");
    const msgInput = $("#rsa-msg-input");
    const rsaError = $("#rsa-error");
    const rsaKeysEl = $("#rsa-keys-display");
    const rsaPlainEl = $("#rsa-plain-codes");
    const rsaCipherEl = $("#rsa-cipher-codes");
    const rsaDecEl = $("#rsa-decrypted-text");

    function updateRSA() {
      if (!pSel || !qSel || !msgInput) return;
      const p = Number(pSel.value);
      const q = Number(qSel.value);

      if (!isPrime(p) || !isPrime(q) || p === q) {
        if (rsaError) rsaError.textContent = "p と q には互いに異なる素数を選んでください。";
        return;
      }
      const N = p * q;
      const phi = (p - 1) * (q - 1);
      if (N <= 127) {
        if (rsaError) rsaError.textContent = `積 N = ${N} が小さいため ASCII 文字を区別できません（N > 127 になる組を選んでください）。`;
        return;
      }
      if (rsaError) rsaError.textContent = "";

      // Pick a small public exponent e coprime to phi, preferring e !== d for pedagogical clarity
      const candidates = [17, 7, 5, 11, 13, 19, 23, 3, 65537];
      let e = null;
      let d = null;
      const allCand = [...candidates];
      for (let c = 3; c < phi && allCand.length < 40; c += 2) {
        if (!allCand.includes(c)) allCand.push(c);
      }
      for (const c of allCand) {
        if (c >= phi || extendedGcd(c, phi).gcd !== 1) continue;
        const eg = extendedGcd(c, phi);
        const candD = ((eg.x % phi) + phi) % phi;
        if (e === null) {
          e = c;
          d = candD;
        }
        if (candD !== c) {
          e = c;
          d = candD;
          break;
        }
      }

      if (rsaKeysEl) {
        rsaKeysEl.innerHTML = `
          <div class="stat-tile"><div class="stat-tile-label">法 N = p × q</div><div class="stat-tile-value">${N}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">φ(N) = (p−1)(q−1)</div><div class="stat-tile-value">${phi}</div></div>
          <div class="stat-tile"><div class="stat-tile-label">公開鍵 (e, N)</div><div class="stat-tile-value is-accent">(${e}, ${N})</div></div>
          <div class="stat-tile"><div class="stat-tile-label">秘密鍵 (d, N)</div><div class="stat-tile-value is-warm">(${d}, ${N})</div></div>
        `;
      }

      const rawText = (msgInput.value || "MATH").replace(/[^\x20-\x7E]/g, "").slice(0, 12) || "MATH";
      const plainCodes = Array.from(rawText).map((ch) => ch.charCodeAt(0));
      const cipherCodes = plainCodes.map((m) => Number(modPowBig(m, e, N)));
      const decCodes = cipherCodes.map((c) => Number(modPowBig(c, d, N)));
      const decText = decCodes.map((c) => String.fromCharCode(c)).join("");

      if (rsaPlainEl) {
        rsaPlainEl.innerHTML = plainCodes
          .map((code, i) => `<code>${escapeHtml(rawText[i])}:${code}</code>`)
          .join(" ");
      }
      if (rsaCipherEl) {
        rsaCipherEl.innerHTML = cipherCodes.map((c) => `<code>${c}</code>`).join(" ");
      }
      if (rsaDecEl) {
        rsaDecEl.innerHTML = `<div>コード: ${decCodes.map((c) => `<code>${c}</code>`).join(" ")}</div><div style="margin-top:6px;font-weight:700;color:var(--jade);">復元文字列: "${escapeHtml(decText)}" ✓</div>`;
      }
    }

    if (pSel && qSel && msgInput) {
      pSel.addEventListener("change", updateRSA);
      qSel.addEventListener("change", updateRSA);
      msgInput.addEventListener("input", updateRSA);
      updateRSA();
    }
  }

  /* ------------------------------------------------------------------------
     8. Chapter 6: DFA Simulator & Complexity Growth Lab
     ------------------------------------------------------------------------ */
  function initAutomataAndComplexity() {
    // --- A) DFA Simulator ---
    const dfaCanvas = $("#dfa-canvas");
    const machineWrap = $("#dfa-machine-presets");
    const inputEl = $("#dfa-bit-input");
    const tapeWrap = $("#dfa-tape");
    const descEl = $("#dfa-machine-desc");
    const verdictEl = $("#dfa-verdict");
    const stepBtn = $("#dfa-step-btn");
    const playBtn = $("#dfa-play-btn");
    const resetBtn = $("#dfa-reset-btn");

    if (dfaCanvas && machineWrap && inputEl) {
      let machine = DATA.DFA_MACHINES.mod3;
      let bits = machine.defaultInput;
      let cursor = 0; // next index to read
      let curState = machine.start;
      let lastTrans = null;
      let timer = 0;

      function stopDfa() {
        if (timer) {
          window.clearInterval(timer);
          timer = 0;
        }
        if (playBtn) playBtn.textContent = "▶ 自動実行";
      }

      function sanitizeBits(raw) {
        return raw.replace(/[^01]/g, "").slice(0, 16);
      }

      function resetDfa(newBits) {
        stopDfa();
        bits = sanitizeBits(newBits !== undefined ? newBits : inputEl.value);
        inputEl.value = bits;
        cursor = 0;
        curState = machine.start;
        lastTrans = null;
        renderDfa();
      }

      function stepOnce() {
        if (cursor >= bits.length) return false;
        const sym = bits[cursor];
        const next = machine.transitions[curState][sym];
        lastTrans = { from: curState, to: next, sym };
        curState = next;
        cursor++;
        renderDfa();
        return cursor < bits.length;
      }

      function renderDfa() {
        VIS.drawDFA(dfaCanvas, machine, curState, lastTrans);
        if (tapeWrap) {
          if (!bits.length) {
            tapeWrap.innerHTML = `<span class="tag">ε（空文字列）</span>`;
          } else {
            tapeWrap.innerHTML = Array.from(bits)
              .map((ch, idx) => {
                let cls = "tape-cell";
                if (idx < cursor) cls += " is-done";
                else if (idx === cursor) cls += " is-current";
                return `<span class="${cls}">${ch}</span>`;
              })
              .join("");
          }
        }

        if (verdictEl) {
          const isAccept = machine.accept.includes(curState);
          const finished = cursor >= bits.length;
          let extra = "";
          if (machine.id === "mod3" && bits.length > 0) {
            const dec = parseInt(bits, 2);
            extra = `（2進 ${bits}₂ = 10進 ${dec}、${dec} mod 3 = ${dec % 3}）`;
          }
          if (finished) {
            verdictEl.innerHTML = isAccept
              ? `<span class="tag tag-jade">受理 (ACCEPT) ✓</span> 終了状態 <strong>${curState}</strong> ${escapeHtml(extra)}`
              : `<span class="tag tag-danger">拒否 (REJECT) ✗</span> 終了状態 <strong>${curState}</strong> ${escapeHtml(extra)}`;
          } else {
            verdictEl.innerHTML = `<span class="tag tag-accent">実行中 (${cursor}/${bits.length})</span> 現在状態 <strong>${curState}</strong> → 次の入力ビット: <code>${bits[cursor]}</code>`;
          }
        }
      }

      machineWrap.innerHTML = Object.values(DATA.DFA_MACHINES)
        .map((m) => `<button type="button" class="pill-btn" data-dfa="${m.id}">${escapeHtml(m.name)}</button>`)
        .join("");

      machineWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-dfa]");
        if (!btn) return;
        machine = DATA.DFA_MACHINES[btn.dataset.dfa];
        $$(".pill-btn", machineWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
        if (descEl) descEl.textContent = machine.desc;
        resetDfa(machine.defaultInput);
      });

      inputEl.addEventListener("input", () => resetDfa(inputEl.value));

      if (stepBtn) {
        stepBtn.addEventListener("click", () => {
          stopDfa();
          if (cursor >= bits.length) resetDfa();
          stepOnce();
        });
      }

      if (playBtn) {
        playBtn.addEventListener("click", () => {
          if (timer) {
            stopDfa();
            return;
          }
          if (cursor >= bits.length) resetDfa();
          playBtn.textContent = "❚❚ 停止";
          timer = window.setInterval(() => {
            const more = stepOnce();
            if (!more) stopDfa();
          }, 560);
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => resetDfa());
      }

      registerRedraw(renderDfa);
      const firstDfa = machineWrap.querySelector('button[data-dfa="mod3"]');
      if (firstDfa) firstDfa.click();
    }

    // --- B) Complexity Order Comparison ---
    const nRange = $("#complexity-n-range");
    const nValEl = $("#complexity-n-val");
    const cCanvas = $("#complexity-canvas");
    const cTableBody = $("#complexity-table-body");

    function formatCpuTime(ops) {
      // Assume 10^9 ops/sec
      const sec = ops / 1e9;
      if (sec < 1e-6) return `${(sec * 1e9).toFixed(1)} ナノ秒`;
      if (sec < 1e-3) return `${(sec * 1e6).toFixed(2)} マイクロ秒`;
      if (sec < 1) return `${(sec * 1e3).toFixed(2)} ミリ秒`;
      if (sec < 60) return `${sec.toFixed(2)} 秒`;
      if (sec < 3600) return `${(sec / 60).toFixed(1)} 分`;
      if (sec < 86400) return `${(sec / 3600).toFixed(1)} 時間`;
      if (sec < 86400 * 365.25) return `${(sec / 86400).toFixed(1)} 日`;
      const years = sec / (86400 * 365.25);
      if (years < 1e6) return `${Math.round(years).toLocaleString("ja-JP")} 年`;
      return `${years.toExponential(1)} 年`;
    }

    function updateComplexity() {
      if (!nRange || !cCanvas) return;
      const n = Number(nRange.value);
      if (nValEl) nValEl.textContent = `n = ${n}`;

      VIS.drawComplexityChart(cCanvas, n, DATA.COMPLEXITY_CLASSES);

      if (cTableBody) {
        cTableBody.innerHTML = DATA.COMPLEXITY_CLASSES.map((cls) => {
          const ops = cls.fn(n);
          const opsStr = ops < 1e9 ? Math.round(ops).toLocaleString("ja-JP") : ops.toExponential(2);
          return `
            <tr>
              <td class="mono"><strong>${escapeHtml(cls.order)}</strong></td>
              <td>${escapeHtml(cls.name)}</td>
              <td class="mono">${opsStr} 回</td>
              <td class="mono">${escapeHtml(formatCpuTime(ops))}</td>
              <td style="font-size:0.81rem;color:var(--text-secondary);">${escapeHtml(cls.example)}</td>
            </tr>`;
        }).join("");
      }
    }

    if (nRange) {
      nRange.addEventListener("input", updateComplexity);
      registerRedraw(updateComplexity);
      updateComplexity();
    }
  }

  /* ------------------------------------------------------------------------
     9. Chapter 7: Quiz (12 Questions) & Glossary (36 Terms)
     ------------------------------------------------------------------------ */
  function initQuizAndGlossary() {
    // --- Quiz ---
    const qWrap = $("#quiz-container");
    if (qWrap) {
      const total = DATA.QUIZ_QUESTIONS.length;
      let idx = 0;
      let score = 0;
      let answered = false;

      function renderQuiz() {
        if (idx >= total) {
          const pct = Math.round((score / total) * 100);
          let rank = "集合論見習い";
          if (pct >= 92) rank = "オイラー級・離散数学マスター";
          else if (pct >= 75) rank = "アルゴリズム＆証明の達人";
          else if (pct >= 50) rank = "グラフ理論の航海士";

          qWrap.innerHTML = `
            <div class="quiz-box">
              <div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:100%;"></div></div>
              <div style="text-align:center;padding:12px 0;">
                <p class="mono" style="font-size:0.8rem;color:var(--accent);margin-bottom:6px;">QUIZ COMPLETE</p>
                <h3 style="font-size:1.55rem;margin-bottom:8px;">${score} / ${total} 問正解（${pct}%）</h3>
                <p style="font-size:1rem;font-weight:700;color:var(--warm);margin-bottom:14px;">称号：${rank}</p>
                <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:18px;">
                  間違えた分野の動く実験室へ戻って手を動かすと、さらに記憶が定着します。
                </p>
                <button type="button" class="btn btn-primary" id="quiz-restart-btn">もう一度最初から挑戦する</button>
              </div>
            </div>`;
          const restart = $("#quiz-restart-btn");
          if (restart) {
            restart.addEventListener("click", () => {
              idx = 0;
              score = 0;
              answered = false;
              renderQuiz();
            });
          }
          return;
        }

        const item = DATA.QUIZ_QUESTIONS[idx];
        const pct = Math.round((idx / total) * 100);

        qWrap.innerHTML = `
          <div class="quiz-box">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <span class="tag tag-accent">${escapeHtml(item.cat)}</span>
              <span class="mono" style="font-size:0.8rem;color:var(--text-muted);">問題 ${idx + 1} / ${total}　｜　現在 ${score} 正解</span>
            </div>
            <div class="quiz-progress-bar"><div class="quiz-progress-fill" style="width:${pct}%;"></div></div>
            <p class="quiz-question">${escapeHtml(item.q)}</p>
            <div class="quiz-options">
              ${item.options
                .map(
                  (opt, i) =>
                    `<button type="button" class="quiz-opt-btn" data-opt="${i}"><strong>${String.fromCharCode(65 + i)}.</strong> ${escapeHtml(opt)}</button>`
                )
                .join("")}
            </div>
            <div id="quiz-feedback-slot"></div>
          </div>`;

        const optBtns = $$(".quiz-opt-btn", qWrap);
        optBtns.forEach((btn) => {
          btn.addEventListener("click", () => {
            if (answered) return;
            answered = true;
            const picked = Number(btn.dataset.opt);
            const ok = picked === item.answer;
            if (ok) score++;

            optBtns.forEach((b, i) => {
              b.disabled = true;
              if (i === item.answer) b.classList.add("is-correct");
              else if (i === picked && !ok) b.classList.add("is-wrong");
            });

            const fb = $("#quiz-feedback-slot");
            if (fb) {
              fb.innerHTML = `
                <div class="quiz-feedback">
                  <p style="font-weight:700;color:${ok ? "var(--jade)" : "var(--danger)"};margin-bottom:6px;">
                    ${ok ? "正解！✓" : "惜しい！正解は " + String.fromCharCode(65 + item.answer)}
                  </p>
                  <p>${escapeHtml(item.explain)}</p>
                  <div style="margin-top:12px;">
                    <button type="button" class="btn btn-primary btn-sm" id="quiz-next-btn">
                      ${idx + 1 < total ? "次の問題へ →" : "結果を見る →"}
                    </button>
                  </div>
                </div>`;
              const nextBtn = $("#quiz-next-btn");
              if (nextBtn) {
                nextBtn.addEventListener("click", () => {
                  idx++;
                  answered = false;
                  renderQuiz();
                });
              }
            }
          });
        });
      }

      renderQuiz();
    }

    // --- Glossary ---
    const grid = $("#glossary-grid");
    const filterInput = $("#glossary-filter-input");
    const catWrap = $("#glossary-cat-filters");
    const countLabel = $("#glossary-count-label");

    if (grid && catWrap) {
      let activeCat = "すべて";
      const cats = ["すべて", ...new Set(DATA.GLOSSARY.map((g) => g.cat))];
      catWrap.innerHTML = cats
        .map(
          (c) =>
            `<button type="button" class="pill-btn ${c === "すべて" ? "is-active" : ""}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join("");

      function renderGlossary() {
        const q = (filterInput ? filterInput.value : "").trim().toLowerCase();
        const filtered = DATA.GLOSSARY.filter((g) => {
          const catOk = activeCat === "すべて" || g.cat === activeCat;
          if (!catOk) return false;
          if (!q) return true;
          return (
            g.term.toLowerCase().includes(q) ||
            g.en.toLowerCase().includes(q) ||
            g.def.toLowerCase().includes(q) ||
            g.cat.toLowerCase().includes(q)
          );
        });

        if (countLabel) countLabel.textContent = `${filtered.length} / ${DATA.GLOSSARY.length} 語を表示中`;

        if (!filtered.length) {
          grid.innerHTML = `<p style="color:var(--text-muted);font-size:0.9rem;">該当する用語が見つかりませんでした。</p>`;
          return;
        }

        grid.innerHTML = filtered
          .map(
            (g) => `
            <article class="glossary-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span class="tag">${escapeHtml(g.cat)}</span>
              </div>
              <h4 class="glossary-term">${escapeHtml(g.term)}</h4>
              <div class="glossary-en">${escapeHtml(g.en)}</div>
              <p class="glossary-def">${escapeHtml(g.def)}</p>
            </article>`
          )
          .join("");
      }

      catWrap.addEventListener("click", (ev) => {
        const btn = ev.target.closest("button[data-cat]");
        if (!btn) return;
        activeCat = btn.dataset.cat;
        $$(".pill-btn", catWrap).forEach((b) => b.classList.toggle("is-active", b === btn));
        renderGlossary();
      });

      if (filterInput) filterInput.addEventListener("input", renderGlossary);
      renderGlossary();
    }
  }

  /* ------------------------------------------------------------------------
     10. Global Quick Search Modal ("/" shortcut)
     ------------------------------------------------------------------------ */
  function initGlobalSearch() {
    const openBtn = $("#open-search-btn");
    const closeBtn = $("#close-search-btn");
    const backdrop = $("#search-modal-backdrop");
    const input = $("#global-search-input");
    const resultsWrap = $("#global-search-results");
    if (!backdrop || !input || !resultsWrap) return;

    const allItems = [
      ...DATA.SEARCH_SECTIONS,
      ...DATA.GLOSSARY.map((g) => ({
        title: `${g.term} (${g.en})`,
        type: `用語 · ${g.cat}`,
        href: "#glossary-panel",
        term: g.term,
        desc: g.def
      }))
    ];

    function renderResults(query) {
      const q = query.trim().toLowerCase();
      const hits = q
        ? allItems.filter(
            (it) =>
              it.title.toLowerCase().includes(q) ||
              it.desc.toLowerCase().includes(q) ||
              it.type.toLowerCase().includes(q)
          )
        : DATA.SEARCH_SECTIONS;

      if (!hits.length) {
        resultsWrap.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:0.88rem;">一致する項目がありません。</div>`;
        return;
      }

      resultsWrap.innerHTML = hits
        .slice(0, 18)
        .map(
          (it) => `
          <a class="search-result-item" href="${it.href}" data-term="${escapeHtml(it.term || "")}">
            <div class="search-result-head">
              <span class="search-result-title">${escapeHtml(it.title)}</span>
              <span class="search-result-type">${escapeHtml(it.type)}</span>
            </div>
            <span class="search-result-desc">${escapeHtml(it.desc)}</span>
          </a>`
        )
        .join("");
    }

    function openModal() {
      backdrop.hidden = false;
      input.value = "";
      renderResults("");
      window.setTimeout(() => input.focus(), 20);
    }

    function closeModal() {
      backdrop.hidden = true;
    }

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) closeModal();
    });

    input.addEventListener("input", () => renderResults(input.value));

    resultsWrap.addEventListener("click", (ev) => {
      const link = ev.target.closest("a.search-result-item");
      if (!link) return;
      const term = link.dataset.term;
      if (term) {
        const gf = $("#glossary-filter-input");
        if (gf) {
          gf.value = term;
          gf.dispatchEvent(new Event("input"));
        }
      }
      closeModal();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && !backdrop.hidden) {
        closeModal();
        return;
      }
      if (
        ev.key === "/" &&
        backdrop.hidden &&
        !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")
      ) {
        ev.preventDefault();
        openModal();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    initNavigation();
    initHeroGraph();
    initLogicSection();
    initSetsAndRelations();
    initCombinatoricsSection();
    initGraphLab();
    initNumberTheorySection();
    initAutomataAndComplexity();
    initQuizAndGlossary();
    initGlobalSearch();
    if (typeof window.initDiscreteMathVisitorCounter === "function") {
      window.initDiscreteMathVisitorCounter();
    }
  });
})();
