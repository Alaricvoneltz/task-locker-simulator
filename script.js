const STORAGE_KEY = "task-helper-url-items-v3";
const TIMER_KEY = "task-helper-reminder-end-v1";
const form = document.querySelector("#task-form");
const nameInput = document.querySelector("#task-input");
const urlInput = document.querySelector("#url-input");
const tasksEl = document.querySelector("#tasks");
const emptyEl = document.querySelector("#empty");
const progressFill = document.querySelector("#progress-fill");
const progressLabel = document.querySelector("#progress-label");
const progressPercent = document.querySelector("#progress-percent");
const statusEl = document.querySelector("#status");
const clearDone = document.querySelector("#clear-done");
const openNextButton = document.querySelector("#open-next");
const timerButton = document.querySelector("#start-global-timer");
const timerPanel = document.querySelector("#timer-panel");
const timerCount = document.querySelector("#timer-count");
const cancelTimerButton = document.querySelector("#cancel-timer");

let tasks = loadTasks();
let timerInterval = null;

function isHttpUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; }
  catch { return false; }
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem("task-helper-url-items-v2") ??
      localStorage.getItem("task-helper-url-items-v1") ?? "[]";
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(t =>
      t && typeof t.id === "string" && typeof t.name === "string" &&
      typeof t.url === "string" && typeof t.done === "boolean" && isHttpUrl(t.url)
    ) : [];
  } catch { return []; }
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); return true; }
  catch { setStatus("Penyimpanan browser gagal. Pastikan ruang penyimpanan tersedia."); return false; }
}

function setStatus(message) { statusEl.textContent = message; }
function makeId() { return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2); }

function makeButton(label, className, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", action);
  return button;
}

function render() {
  tasksEl.replaceChildren();
  emptyEl.hidden = tasks.length > 0;
  clearDone.disabled = !tasks.some(t => t.done);
  openNextButton.disabled = !tasks.some(t => !t.done);

  tasks.forEach(task => {
    const item = document.createElement("article");
    item.className = "task" + (task.done ? " done" : "");
    const copy = document.createElement("div");
    copy.className = "task-copy";
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.name;
    const url = document.createElement("span");
    url.className = "task-url";
    url.textContent = task.url;
    const meta = document.createElement("span");
    meta.className = "task-meta";
    meta.textContent = task.done ? "Selesai — dikonfirmasi oleh kamu" : "Menunggu dikerjakan";
    copy.append(title, url, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(makeButton("Buka", "small-btn", () => openTask(task)));
    if (!task.done) {
      actions.append(makeButton("Selesai", "small-btn complete", () => completeTask(task.id)));
    } else {
      actions.append(makeButton("Hapus", "small-btn", () => removeTask(task.id)));
    }
    item.append(copy, actions);
    tasksEl.append(item);
  });

  const done = tasks.filter(t => t.done).length;
  const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  progressFill.style.width = percent + "%";
  progressLabel.textContent = done + " dari " + tasks.length + " selesai";
  progressPercent.textContent = percent + "%";
}

function openTask(task) {
  // Called directly from a tap so Chrome can associate the new tab with user action.
  // Do not pass "noopener" to window.open here: browsers may then return null
  // even when the new tab was opened successfully.
  let tab = null;
  try {
    tab = window.open(task.url, "_blank");
  } catch {
    setStatus("Chrome tidak mengizinkan tab baru. Coba buka tautan secara langsung.");
    return;
  }
  if (!tab) {
    setStatus("Chrome mungkin memblokir tab baru. Izinkan pop-up untuk situs ini atau buka tautan secara langsung.");
    return;
  }
  // Prevent the destination page from controlling this page.
  try { tab.opener = null; } catch {}
  setStatus("Tautan dibuka di tab baru. Setelah selesai, kembali ke Task Helper.");
}

function openNextTask() {
  const next = tasks.find(t => !t.done);
  if (!next) { setStatus("Semua link sudah ditandai selesai."); return; }
  openTask(next);
}

function completeTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.done = true;
  save();
  render();
  setStatus("Progres dicatat berdasarkan konfirmasi kamu.");
}

function removeTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save();
  render();
  setStatus("Link dihapus.");
}

function startTimer(seconds = 10) {
  const endAt = Date.now() + seconds * 1000;
  try { localStorage.setItem(TIMER_KEY, String(endAt)); }
  catch { setStatus("Timer tidak dapat disimpan di browser ini."); return; }
  updateTimer();
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(updateTimer, 250);
  setStatus("Pengingat dimulai. Kamu bisa berpindah tab; saat kembali, sisa waktunya diperbarui.");
}

function updateTimer() {
  let endAt = 0;
  try { endAt = Number(localStorage.getItem(TIMER_KEY) || 0); } catch {}
  const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
  if (!endAt) {
    timerPanel.hidden = true;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
    return;
  }
  timerPanel.hidden = false;
  timerCount.textContent = remaining + " dtk";
  if (remaining <= 0) {
    localStorage.removeItem(TIMER_KEY);
    timerPanel.hidden = true;
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
    setStatus("Pengingat selesai. Periksa tugas di situs tujuan; timer bukan verifikasi.");
  }
}

function cancelTimer() {
  try { localStorage.removeItem(TIMER_KEY); } catch {}
  updateTimer();
  setStatus("Pengingat dibatalkan.");
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const raw = urlInput.value.trim();
  if (!name) { setStatus("Isi nama tugas terlebih dahulu."); nameInput.focus(); return; }
  let parsed;
  try { parsed = new URL(raw); }
  catch { setStatus("URL tidak valid. Gunakan alamat lengkap yang diawali https://"); urlInput.focus(); return; }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    setStatus("Hanya URL http dan https yang diperbolehkan."); return;
  }
  if (tasks.some(t => t.url === parsed.href && !t.done)) {
    setStatus("Link ini sudah ada dan belum selesai."); return;
  }
  tasks.push({ id: makeId(), name, url: parsed.href, done: false });
  save();
  form.reset();
  render();
  setStatus("Link ditambahkan. Gunakan Buka tugas berikutnya untuk mulai.");
  nameInput.focus();
});

clearDone.addEventListener("click", () => {
  const count = tasks.filter(t => t.done).length;
  tasks = tasks.filter(t => !t.done);
  save();
  render();
  setStatus(count + " tugas selesai dihapus dari daftar.");
});

openNextButton.addEventListener("click", openNextTask);
timerButton.addEventListener("click", () => startTimer(10));
cancelTimerButton.addEventListener("click", cancelTimer);
document.addEventListener("visibilitychange", () => { if (!document.hidden) updateTimer(); });
window.addEventListener("pageshow", updateTimer);

render();
updateTimer();
