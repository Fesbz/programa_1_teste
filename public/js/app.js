const STATUS = {
  ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADO: "Cancelado",
};

const ALL_STATUSES = [STATUS.ANDAMENTO, STATUS.CONCLUIDA, STATUS.CANCELADO];

const els = {
  formCriar: document.getElementById("form-criar"),
  inputNome: document.getElementById("input-nome"),
  msgCriar: document.getElementById("msg-criar"),
  listaVazia: document.getElementById("lista-vazia"),
  listaTarefas: document.getElementById("lista-tarefas"),
  dialog: document.getElementById("dialog-detalhe"),
  dialogFechar: document.getElementById("dialog-fechar"),
  detNome: document.getElementById("det-nome"),
  detStatus: document.getElementById("det-status"),
  detData: document.getElementById("det-data"),
  btnRenomear: document.getElementById("btn-renomear"),
  btnStatus: document.getElementById("btn-status"),
  btnExcluir: document.getElementById("btn-excluir"),
  btnVoltarLista: document.getElementById("btn-voltar-lista"),
  painelRenomear: document.getElementById("painel-renomear"),
  inputNovoNome: document.getElementById("input-novo-nome"),
  btnSalvarNome: document.getElementById("btn-salvar-nome"),
  btnCancelarNome: document.getElementById("btn-cancelar-nome"),
  painelStatus: document.getElementById("painel-status"),
  grupoStatus: document.getElementById("grupo-status"),
  btnCancelarStatus: document.getElementById("btn-cancelar-status"),
  msgDialog: document.getElementById("msg-dialog"),
  toast: document.getElementById("toast"),
  boardAnotacoes: document.getElementById("board-anotacoes"),
  btnNovaAnotacao: document.getElementById("btn-nova-anotacao"),
  msgAnotacoes: document.getElementById("msg-anotacoes"),
  anotacoesVazias: document.getElementById("anotacoes-vazias"),
};

/** @type {Array<{ name: string, status: string, createdAt: string }>} */
let tasksCache = [];

/** @type {Array<{ id: string, text: string }>} */
let notesCache = [];

/** @type {ReturnType<typeof setTimeout> | null} */
let notesSaveTimer = null;

/** @type {string | null} */
let selectedName = null;

async function fetchNotes() {
  const res = await fetch("/api/notes");
  if (!res.ok) throw new Error("Falha ao carregar anotações");
  return res.json();
}

async function persistNotes(arr) {
  const res = await fetch("/api/notes", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(arr),
  });
  if (!res.ok) {
    let msg = "Não foi possível salvar as anotações";
    try {
      const j = await res.json();
      if (j.error) msg = j.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
}

function cancelScheduledNotesSave() {
  if (notesSaveTimer) {
    clearTimeout(notesSaveTimer);
    notesSaveTimer = null;
  }
}

function schedulePersistNotes() {
  cancelScheduledNotesSave();
  notesSaveTimer = setTimeout(async () => {
    notesSaveTimer = null;
    try {
      await persistNotes(notesCache);
      setFeedback(els.msgAnotacoes, "", null);
    } catch (err) {
      setFeedback(els.msgAnotacoes, err.message || "Erro ao salvar anotações.", "error");
    }
  }, 580);
}

function sanitizeNotesLoaded(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((n) => n && typeof n.id === "string" && typeof n.text === "string")
    .map((n) => ({
      id: n.id.trim() || crypto.randomUUID(),
      text: String(n.text),
    }));
}

function renderNotesBoard() {
  const empty = notesCache.length === 0;
  els.anotacoesVazias.hidden = !empty;
  els.boardAnotacoes.innerHTML = "";

  if (empty) return;

  const frag = document.createDocumentFragment();
  for (const n of notesCache) {
    const card = document.createElement("article");
    card.className = "note-square";
    card.dataset.noteId = n.id;

    const textarea = document.createElement("textarea");
    textarea.className = "note-square__input";
    textarea.value = n.text;
    textarea.placeholder = "Escreva aqui…";
    textarea.maxLength = 8000;
    textarea.setAttribute("aria-label", "Texto da anotação");

    const row = document.createElement("div");
    row.className = "note-square__actions";

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn--note-remove";
    removeBtn.setAttribute("data-remove-note", "");
    removeBtn.textContent = "Remover";

    row.append(removeBtn);
    card.append(textarea, row);
    frag.append(card);
  }
  els.boardAnotacoes.append(frag);
}

async function fetchTasks() {
  const res = await fetch("/api/tasks");
  if (!res.ok) throw new Error("Falha ao carregar tarefas");
  return res.json();
}

async function saveTasksAll(list) {
  const res = await fetch("/api/tasks", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(list),
  });
  if (!res.ok) {
    let msg = "Não foi possível salvar";
    try {
      const j = await res.json();
      if (j.error) msg = j.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
}

function badgeClass(status) {
  const s = normalizeStatus(status);
  if (s === STATUS.ANDAMENTO) return "badge badge--andamento";
  if (s === STATUS.CONCLUIDA) return "badge badge--concluida";
  if (s === STATUS.CANCELADO) return "badge badge--cancelado";
  return "badge badge--default";
}

function normalizeStatus(s) {
  if (!s) return STATUS.ANDAMENTO;
  const lower = String(s).toLowerCase();
  if (lower.includes("andamento")) return STATUS.ANDAMENTO;
  if (lower.includes("conclu")) return STATUS.CONCLUIDA;
  if (lower.includes("cancel")) return STATUS.CANCELADO;
  return s;
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return "—";
  }
}

function setFeedback(el, message, variant) {
  el.textContent = message || "";
  el.classList.remove("feedback--error", "feedback--ok");
  if (variant === "error") el.classList.add("feedback--error");
  if (variant === "ok") el.classList.add("feedback--ok");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("toast--visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    els.toast.classList.remove("toast--visible");
  }, 2800);
}

function taskByName(name) {
  return tasksCache.find((t) => t.name === name) ?? null;
}

function duplicateName(name, except) {
  return tasksCache.some((t) => t.name === name && t.name !== except);
}

function renderList() {
  const sorted = [...tasksCache].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }),
  );

  els.listaTarefas.innerHTML = "";
  const empty = sorted.length === 0;
  els.listaVazia.hidden = !empty;

  for (const t of sorted) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "task-card";
    btn.dataset.name = t.name;
    btn.setAttribute("aria-label", `Abrir tarefa ${t.name}`);

    const nameEl = document.createElement("p");
    nameEl.className = "task-card__name";
    nameEl.textContent = t.name;

    const badge = document.createElement("span");
    badge.className = `${badgeClass(t.status)} task-card__meta`;
    badge.textContent = normalizeStatus(t.status);

    btn.append(nameEl, badge);
    li.append(btn);
    els.listaTarefas.append(li);
  }
}

function openDialogFor(name) {
  const task = taskByName(name);
  if (!task) return;

  selectedName = name;
  els.detNome.textContent = task.name;
  els.detStatus.innerHTML = "";
  const b = document.createElement("span");
  b.className = badgeClass(task.status);
  b.textContent = normalizeStatus(task.status);
  els.detStatus.append(b);
  els.detData.textContent = formatDate(task.createdAt);

  hideSubpanels();
  setFeedback(els.msgDialog, "", null);

  if (typeof els.dialog.showModal === "function") {
    els.dialog.showModal();
  } else {
    els.dialog.setAttribute("open", "");
  }

  els.btnRenomear.focus();
}

function hideSubpanels() {
  els.painelRenomear.hidden = true;
  els.painelStatus.hidden = true;
  els.inputNovoNome.value = "";
}

function closeDialog() {
  selectedName = null;
  hideSubpanels();
  if (typeof els.dialog.close === "function") {
    els.dialog.close();
  } else {
    els.dialog.removeAttribute("open");
  }
}

function populateStatusChoices(current) {
  const cur = normalizeStatus(current);
  const options = ALL_STATUSES.filter((s) => s !== cur);
  els.grupoStatus.innerHTML = "";
  for (const s of options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn--secondary btn--sm";
    btn.dataset.newStatus = s;
    btn.textContent = s;
    els.grupoStatus.append(btn);
  }
}

els.formCriar.addEventListener("submit", async (e) => {
  e.preventDefault();
  const raw = els.inputNome.value.trim();
  if (!raw) {
    setFeedback(els.msgCriar, "Informe um nome.", "error");
    return;
  }
  if (duplicateName(raw, null)) {
    setFeedback(els.msgCriar, "Já existe uma tarefa com esse nome.", "error");
    return;
  }

  const task = {
    name: raw,
    status: STATUS.ANDAMENTO,
    createdAt: new Date().toISOString(),
  };

  tasksCache.push(task);

  try {
    await saveTasksAll(tasksCache);
    els.inputNome.value = "";
    setFeedback(els.msgCriar, "Tarefa registrada!", "ok");
    renderList();
    showToast("Tarefa criada");
  } catch (err) {
    tasksCache.pop();
    setFeedback(els.msgCriar, err.message || "Erro ao salvar.", "error");
  }
});

els.listaTarefas.addEventListener("click", (e) => {
  const btn = e.target.closest(".task-card");
  if (!btn || !btn.dataset.name) return;
  openDialogFor(btn.dataset.name);
});

els.dialogFechar.addEventListener("click", () => closeDialog());
els.btnVoltarLista.addEventListener("click", () => closeDialog());

els.dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDialog();
});

els.btnRenomear.addEventListener("click", () => {
  if (!selectedName) return;
  hideSubpanels();
  els.painelRenomear.hidden = false;
  els.inputNovoNome.value = selectedName;
  els.inputNovoNome.focus();
  els.inputNovoNome.select();
});

els.btnCancelarNome.addEventListener("click", () => {
  els.painelRenomear.hidden = true;
  els.inputNovoNome.value = "";
});

els.btnSalvarNome.addEventListener("click", async () => {
  if (!selectedName) return;
  const task = taskByName(selectedName);
  if (!task) return;

  const novo = els.inputNovoNome.value.trim();
  if (!novo) {
    setFeedback(els.msgDialog, "Nome inválido.", "error");
    return;
  }
  if (duplicateName(novo, selectedName)) {
    setFeedback(els.msgDialog, "Já existe uma tarefa com este nome.", "error");
    return;
  }

  const prev = tasksCache.map((t) => ({ ...t }));
  const idx = tasksCache.findIndex((t) => t.name === selectedName);
  if (idx === -1) return;

  const updated = { ...task, name: novo };
  tasksCache[idx] = updated;
  const oldKey = selectedName;
  selectedName = novo;

  try {
    await saveTasksAll(tasksCache);
    hideSubpanels();
    setFeedback(els.msgDialog, "Nome atualizado.", "ok");
    renderList();
    openDialogFor(novo);
    showToast("Nome alterado");
  } catch (err) {
    tasksCache = prev;
    selectedName = oldKey;
    setFeedback(els.msgDialog, err.message || "Erro ao salvar.", "error");
  }
});

els.btnStatus.addEventListener("click", () => {
  if (!selectedName) return;
  const task = taskByName(selectedName);
  if (!task) return;
  hideSubpanels();
  populateStatusChoices(task.status);
  els.painelStatus.hidden = false;
});

els.btnCancelarStatus.addEventListener("click", () => {
  els.painelStatus.hidden = true;
});

els.grupoStatus.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-new-status]");
  if (!btn || !selectedName) return;
  const task = taskByName(selectedName);
  if (!task) return;

  const newStatus = btn.dataset.newStatus;
  const prev = tasksCache.map((t) => ({ ...t }));
  const idx = tasksCache.findIndex((t) => t.name === selectedName);
  if (idx === -1) return;

  tasksCache[idx] = { ...task, status: newStatus };

  try {
    await saveTasksAll(tasksCache);
    els.painelStatus.hidden = true;
    setFeedback(els.msgDialog, "Status atualizado.", "ok");
    renderList();
    openDialogFor(selectedName);
    showToast("Status alterado");
  } catch (err) {
    tasksCache = prev;
    setFeedback(els.msgDialog, err.message || "Erro ao salvar.", "error");
  }
});

els.btnExcluir.addEventListener("click", async () => {
  if (!selectedName) return;
  const ok = window.confirm(`Excluir a tarefa "${selectedName}"?`);
  if (!ok) return;

  const prev = tasksCache.map((t) => ({ ...t }));
  tasksCache = tasksCache.filter((t) => t.name !== selectedName);

  try {
    await saveTasksAll(tasksCache);
    closeDialog();
    renderList();
    showToast("Tarefa excluída");
  } catch (err) {
    tasksCache = prev;
    setFeedback(els.msgDialog, err.message || "Erro ao salvar.", "error");
  }
});

els.boardAnotacoes.addEventListener("input", (e) => {
  const ta = e.target;
  if (!(ta instanceof HTMLTextAreaElement) || !ta.classList.contains("note-square__input")) return;
  const card = ta.closest("[data-note-id]");
  if (!card?.dataset.noteId) return;
  const note = notesCache.find((n) => n.id === card.dataset.noteId);
  if (note) note.text = ta.value;
  schedulePersistNotes();
});

els.boardAnotacoes.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-remove-note]");
  if (!btn) return;
  const card = btn.closest("[data-note-id]");
  if (!card?.dataset.noteId) return;
  const id = card.dataset.noteId;

  const prev = notesCache.map((n) => ({ ...n }));
  notesCache = notesCache.filter((n) => n.id !== id);
  renderNotesBoard();

  try {
    await persistNotes(notesCache);
    setFeedback(els.msgAnotacoes, "", null);
    cancelScheduledNotesSave();
  } catch (err) {
    notesCache = prev;
    renderNotesBoard();
    setFeedback(els.msgAnotacoes, err.message || "Erro ao salvar anotações.", "error");
  }
});

els.btnNovaAnotacao.addEventListener("click", () => {
  notesCache.push({ id: crypto.randomUUID(), text: "" });
  renderNotesBoard();
  const lastInput = els.boardAnotacoes.querySelector(".note-square:last-child .note-square__input");
  lastInput?.focus();
  schedulePersistNotes();
});

async function init() {
  try {
    tasksCache = await fetchTasks();
    if (!Array.isArray(tasksCache)) tasksCache = [];
    tasksCache = tasksCache.map((t) => ({
      ...t,
      status: normalizeStatus(t.status),
    }));
  } catch {
    tasksCache = [];
    setFeedback(els.msgCriar, "Não foi possível carregar as tarefas. Verifique o servidor.", "error");
  }
  renderList();

  try {
    notesCache = sanitizeNotesLoaded(await fetchNotes());
  } catch {
    notesCache = [];
    setFeedback(els.msgAnotacoes, "Não foi possível carregar as anotações. Verifique o servidor.", "error");
  }
  renderNotesBoard();
}

init();
