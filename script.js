const STORAGE_KEY = "task-helper-items-v1";
const form = document.querySelector("#task-form");
const input = document.querySelector("#task-input");
const tasksEl = document.querySelector("#tasks");
const emptyEl = document.querySelector("#empty");
const progressFill = document.querySelector("#progress-fill");
const progressLabel = document.querySelector("#progress-label");
const progressPercent = document.querySelector("#progress-percent");
const statusEl = document.querySelector("#status");
const clearDone = document.querySelector("#clear-done");
let tasks = loadTasks();
let activeTimers = new Map();

function loadTasks(){try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");return Array.isArray(value)?value:[]}catch{return []}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(tasks))}
function makeButton(label,className,handler){const button=document.createElement("button");button.type="button";button.className=className;button.textContent=label;button.addEventListener("click",handler);return button}
function render(){
  tasksEl.replaceChildren();
  emptyEl.hidden=tasks.length>0;
  tasks.forEach(task=>{
    const item=document.createElement("article");item.className="task"+(task.done?" done":"");
    const copy=document.createElement("div");copy.className="task-copy";
    const title=document.createElement("span");title.className="task-title";title.textContent=task.title;
    const meta=document.createElement("span");meta.className="task-meta";meta.textContent=task.done?"Ditandai selesai":activeTimers.has(task.id)?"Timer sedang berjalan":"Belum selesai";
    copy.append(title,meta);
    const actions=document.createElement("div");actions.className="task-actions";
    if(!task.done){
      actions.append(makeButton(activeTimers.has(task.id)?"Timer aktif":"Timer 10 dtk","small-btn",()=>startTimer(task.id)));
      actions.append(makeButton("Tandai selesai","small-btn complete",()=>completeTask(task.id)));
    }else actions.append(makeButton("Hapus","small-btn",()=>removeTask(task.id)));
    item.append(copy,actions);tasksEl.append(item);
  });
  const done=tasks.filter(t=>t.done).length;
  const percent=tasks.length?Math.round(done/tasks.length*100):0;
  progressFill.style.width=percent+"%";progressLabel.textContent=done+" dari "+tasks.length+" selesai";progressPercent.textContent=percent+"%";
}
function startTimer(id){
  if(activeTimers.has(id))return;
  let remaining=10;statusEl.textContent="Timer dimulai: 10 detik.";
  const timer=setInterval(()=>{remaining--;statusEl.textContent="Timer: "+remaining+" detik.";if(remaining<=0){clearInterval(timer);activeTimers.delete(id);statusEl.textContent="Timer selesai. Periksa tugasmu, lalu tandai selesai jika memang sudah.";render()}},1000);
  activeTimers.set(id,timer);render();
}
function completeTask(id){const task=tasks.find(t=>t.id===id);if(!task)return;task.done=true;if(activeTimers.has(id)){clearInterval(activeTimers.get(id));activeTimers.delete(id)}save();statusEl.textContent="Status tugas diperbarui.";render()}
function removeTask(id){tasks=tasks.filter(t=>t.id!==id);save();render()}
form.addEventListener("submit",event=>{event.preventDefault();const title=input.value.trim();if(!title)return;tasks.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),title,done:false});input.value="";save();render();statusEl.textContent="Tugas berhasil ditambahkan."});
clearDone.addEventListener("click",()=>{tasks=tasks.filter(t=>!t.done);save();render();statusEl.textContent="Tugas yang selesai sudah dihapus."});
render();