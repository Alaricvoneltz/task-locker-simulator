const STORAGE_KEY = "task-helper-url-items-v2";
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

let tasks = loadTasks();
const timers = new Map();

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem("task-helper-url-items-v1") ?? "[]";
    const value = JSON.parse(saved);
    if (!Array.isArray(value)) return [];
    return value.filter(item =>
      item && typeof item.id === "string" &&
      typeof item.name === "string" &&
      typeof item.url === "string" &&
      typeof item.done === "boolean" &&
      isHttpUrl(item.url)
    );
  } catch {
    return [];
  }
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    setStatus("Penyimpanan browser penuh atau dibatasi. Progres mungkin tidak tersimpan.");
    return false;
  }
}

function setStatus(message) {
  statusEl.textContent = message;
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function makeButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function render() {
  tasksEl.replaceChildren();
  emptyEl.hidden = tasks.length > 0;
  clearDone.disabled = !tasks.some(task => task.done);

  for (const task of tasks) {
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
    meta.textContent = task.done
      ? "Ditandai selesai oleh kamu"
      : timers.has(task.id) ? "Timer berjalan" : "Belum ditandai selesai";

    copy.append(title, url, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(makeButton("Buka link", "small-btn", () => openTask(task)));

    if (!task.done) {
      actions.append(makeButton(
        timers.has(task.id) ? "Timer aktif" : "Mulai timer 10 dtk",
        "small-btn",
        () => startTimer(task.id)
      ));
      actions.append(makeButton("Tandai selesai", "small-btn complete", () => completeTask(task.id)));
    } else {
      actions.append(makeButton("Hapus", "small-btn", () => removeTask(task.id)));
    }

    item.append(copy, actions);
    tasksEl.append(item);
  }

  const done = tasks.filter(task => task.done).length;
  const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  progressFill.style.width = percent + "%";
  progressLabel.textContent = done + " dari " + tasks.length + " selesai";
  progressPercent.textContent = percent + "%";
}

function openTask(task) {
  // Open the blank tab synchronously during the click, then navigate it.
  // This is more reliable with mobile popup blockers than opening the URL later.
  const newTab = window.open("about:blank", "_blank");
  if (!newTab) {
    setStatus("Tab baru diblokir browser. Izinkan pop-up untuk situs ini, lalu tekan Buka link lagi.");
    return;
  }

  try {
    newTab.opener = null;
    newTab.location.replace(task.url);
    setStatus("Link dibuka di tab baru. Selesaikan tugas di situs tersebut, lalu kembali ke Task Helper.");
  } catch {
    newTab.close();
    setStatus("Browser tidak mengizinkan tab dibuka. Coba izinkan pop-up atau buka link secara manual.");
  }
}

function startTimer(id) {
  if (timers.has(id)) return;
  let remaining = 10;
  setStatus("Timer dimulai selama 10 detik. Timer ini hanya pengingat, bukan verifikasi tugas.");

  const interval = window.setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      setStatus("Timer pengingat: " + remaining + " detik.");
      return;
    }
    window.clearInterval(interval);
    timers.delete(id);
    setStatus("Timer selesai. Pastikan tugas di situs tujuan benar-benar selesai sebelum menandainya.");
    render();
  }, 1000);

  timers.set(id, interval);
  render();
}

function completeTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  task.done = true;
  if (timers.has(id)) {
    window.clearInterval(timers.get(id));
    timers.delete(id);
  }
  save();
  setStatus("Progres dicatat berdasarkan konfirmasi kamu.");
  render();
}

function removeTask(id) {
  if (timers.has(id)) {
    window.clearInterval(timers.get(id));
    timers.delete(id);
  }
  tasks = tasks.filter(task => task.id !== id);
  save();
  render();
  setStatus("Link dihapus dari daftar.");
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const rawUrl = urlInput.value.trim();

  if (!name) {
    setStatus("Isi nama tugas terlebih dahulu.");
    nameInput.focus();
    return;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    setStatus("URL tidak valid. Masukkan alamat lengkap, misalnya https://example.com");
    urlInput.focus();
    return;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    setStatus("Hanya alamat http:// atau https:// yang diterima.");
    urlInput.focus();
    return;
  }

  if (tasks.some(task => task.url === parsed.href && !task.done)) {
    setStatus("Link ini sudah ada di daftar dan belum selesai.");
    return;
  }

  tasks.push({ id: makeId(), name, url: parsed.href, done: false });
  nameInput.value = "";
  urlInput.value = "";
  save();
  render();
  setStatus("Link berhasil ditambahkan. Tekan Buka link untuk membukanya.");
  nameInput.focus();
});

clearDone.addEventListener("click", () => {
  const before = tasks.length;
  tasks = tasks.filter(task => !task.done);
  save();
  render();
  setStatus((before - tasks.length) + " tugas selesai dihapus dari daftar.");
});

window.addEventListener("pagehide", () => {
  for (const interval of timers.values()) window.clearInterval(interval);
});

render();
