const taskNames = [
  "Baca petunjuk demo",
  "Periksa halaman simulasi",
  "Tunggu hitung mundur",
  "Konfirmasi langkah demo",
  "Selesaikan simulasi"
];

const tasksEl = document.querySelector("#tasks");
const progressFill = document.querySelector("#progress-fill");
const progressLabel = document.querySelector("#progress-label");
const progressPercent = document.querySelector("#progress-percent");
const statusEl = document.querySelector("#status");
const resetButton = document.querySelector("#reset");

let completed = new Set();
let busy = false;

function render() {
  tasksEl.innerHTML = "";
  taskNames.forEach((name, index) => {
    const done = completed.has(index);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `task${done ? " done" : ""}`;
    button.disabled = done || busy;
    button.innerHTML = `
      <span class="task-number">${done ? "✓" : String(index + 1).padStart(2, "0")}</span>
      <span class="task-copy">
        <span class="task-title"></span>
        <span class="task-sub">${done ? "Langkah demo selesai" : "Klik untuk menjalankan simulasi singkat"}</span>
      </span>
      <span class="task-action">${done ? "SELESAI" : "MULAI →"}</span>
    `;
    button.querySelector(".task-title").textContent = name;
    button.addEventListener("click", () => runTask(index));
    tasksEl.appendChild(button);
  });

  const count = completed.size;
  const percent = Math.round((count / taskNames.length) * 100);
  progressFill.style.width = `${percent}%`;
  progressLabel.textContent = `${count} dari ${taskNames.length} selesai`;
  progressPercent.textContent = `${percent}%`;

  if (count === taskNames.length) {
    statusEl.textContent = "Simulasi selesai! Semua langkah demo sudah ditandai selesai.";
  } else if (!busy && count > 0) {
    statusEl.textContent = "Bagus! Pilih langkah demo berikutnya.";
  } else if (!busy) {
    statusEl.textContent = "Pilih tugas demo untuk memulai.";
  }
}

function runTask(index) {
  if (busy || completed.has(index)) return;
  busy = true;
  statusEl.textContent = "Menjalankan simulasi lokal…";
  render();

  let remaining = 2 + (index % 4);
  statusEl.textContent = `Simulasi berjalan: ${remaining} detik…`;
  const timer = window.setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      statusEl.textContent = `Simulasi berjalan: ${remaining} detik…`;
      return;
    }
    window.clearInterval(timer);
    completed.add(index);
    busy = false;
    render();
  }, 1000);
}

resetButton.addEventListener("click", () => {
  completed = new Set();
  busy = false;
  render();
});

render();