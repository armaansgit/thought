(() => {
  const STORAGE_KEY = "thought-drawer-v1";
  const $ = (selector) => document.querySelector(selector);
  const today = localDateKey(new Date());

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.ideas) && saved.draws && typeof saved.draws === "object") {
        return saved;
      }
    } catch (_) {
      // Start with a fresh collection if saved data is unavailable.
    }
    return { ideas: [], draws: {} };
  }

  const state = readState();

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function dateLabel(value) {
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat(undefined, {
      month: "short", day: "numeric", year: "numeric"
    }).format(date);
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
  }

  function currentDraw() {
    const draw = state.draws[today];
    if (!draw) return null;
    const idea = state.ideas.find((item) => item.id === draw.ideaId);
    return idea ? { draw, idea } : null;
  }

  function renderDraw() {
    const host = $("#draw-content");
    const selected = currentDraw();

    if (!selected) {
      const pending = state.ideas.filter((idea) => idea.status === "pending");
      host.innerHTML = `
        <div class="draw-empty">
          <p class="draw-prompt">${pending.length
            ? "Take a breath, then let the bowl choose a thought for you."
            : "Add a thought to your collection, then come back to draw one."}</p>
          <button class="button" id="draw-button" type="button" ${pending.length ? "" : "disabled"}>Draw a thought <span aria-hidden="true">↗</span></button>
        </div>`;
      const button = $("#draw-button");
      button.addEventListener("click", drawThought);
      return;
    }

    const { draw, idea } = selected;
    if (draw.answered && draw.answer === "later") {
      host.innerHTML = `
        <div class="draw-result">
          <p class="draw-status">Tucked away for today. It may return in a future draw.</p>
        </div>`;
      return;
    }

    const answer = draw.answer;
    let followup = "";
    if (!draw.answered) {
      followup = `
        <p class="draw-question">Did you write about it on paper?</p>
        <div class="draw-actions">
          <button class="button" id="wrote-button" type="button">Yes, I did <span aria-hidden="true">↗</span></button>
          <button class="button secondary" id="later-button" type="button">Not yet</button>
        </div>`;
    } else if (answer === "yes") {
      followup = `<p class="draw-status">Lovely. It’s in your written about list.</p>`;
    }

    host.innerHTML = `
      <div class="draw-result">
        <p class="draw-label">A thought from your collection</p>
        <p class="draw-thought">${escapeHTML(idea.text)}</p>
        ${followup}
      </div>`;
    $("#wrote-button")?.addEventListener("click", () => answerDraw("yes", idea));
    $("#later-button")?.addEventListener("click", () => answerDraw("later", idea));
  }

  function drawThought() {
    const pending = state.ideas.filter((idea) => idea.status === "pending");
    if (!pending.length || state.draws[today]) return;
    const chosen = pending[Math.floor(Math.random() * pending.length)];
    state.draws[today] = { ideaId: chosen.id, answered: false, answer: null };
    saveState();
    render();
  }

  function answerDraw(answer, idea) {
    const draw = state.draws[today];
    if (!draw || draw.answered) return;
    draw.answered = true;
    draw.answer = answer;
    if (answer === "yes") {
      idea.status = "done";
      idea.completedAt = today;
    }
    saveState();
    render();
  }

  function renderDoneList() {
    const done = state.ideas
      .filter((idea) => idea.status === "done")
      .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
    const list = $("#done-list");

    if (!done.length) {
      list.innerHTML = `<li class="empty-list">Nothing here yet.</li>`;
      return;
    }

    list.innerHTML = done.map((idea) => `
      <li class="completed-item">
        <p class="completed-thought">${escapeHTML(idea.text)}</p>
        <p class="completed-date">Done ${dateLabel(idea.completedAt || idea.createdAt)}</p>
      </li>`).join("");
  }

  function render() {
    renderDraw();
    renderDoneList();
  }

  $("#today-date").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long", month: "long", day: "numeric"
  }).format(new Date());

  $("#idea-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#idea-input");
    const text = input.value.trim();
    if (!text) return;
    state.ideas.push({
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      text,
      status: "pending",
      createdAt: today
    });
    input.value = "";
    saveState();
    render();
    input.focus();
  });

  render();
})();
