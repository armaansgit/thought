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
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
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
          <button class="button button-dark" id="draw-button" type="button" ${pending.length ? "" : "disabled"}>Draw a thought <span aria-hidden="true">↗</span></button>
        </div>`;
      const button = $("#draw-button");
      button.addEventListener("click", drawThought);
      return;
    }

    const { draw, idea } = selected;
    const answer = draw.answer;
    let followup = "";
    if (!draw.answered) {
      followup = `
        <p class="draw-question">Did you write about it on paper?</p>
        <div class="draw-actions">
          <button class="button button-dark" id="wrote-button" type="button">Yes, I did <span aria-hidden="true">↗</span></button>
          <button class="button button-outline" id="later-button" type="button">Not yet</button>
        </div>`;
    } else if (answer === "yes") {
      followup = `<p class="draw-status">Lovely. It’s in your written about list.</p>`;
    } else {
      followup = `<p class="draw-status">Still in your collection. It’ll be here when you’re ready.</p>`;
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

  function renderList(selector, ideas, emptyMessage, completed = false) {
    const list = $(selector);
    if (!ideas.length) {
      list.innerHTML = `<li class="empty-list">${emptyMessage}</li>`;
      return;
    }
    list.innerHTML = ideas.map((idea) => {
      const date = completed && idea.completedAt ? `Written about ${dateLabel(idea.completedAt)}` : `Added ${dateLabel(idea.createdAt)}`;
      return `<li class="thought-item"><p class="thought-text">${escapeHTML(idea.text)}</p><p class="idea-date">${date}</p></li>`;
    }).join("");
  }

  function render() {
    const pending = state.ideas.filter((idea) => idea.status === "pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const done = state.ideas.filter((idea) => idea.status === "done").sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || ""));
    $("#pending-count").textContent = pending.length;
    $("#done-count").textContent = done.length;
    renderDraw();
    renderList("#pending-list", pending, "Your saved thoughts will appear here.");
    renderList("#done-list", done, "Thoughts you write about will find a home here.", true);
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
