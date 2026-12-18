const STORAGE_KEY="task-helper-url-items-v1";
const form=document.querySelector("#task-form"),nameInput=document.querySelector("#task-input"),urlInput=document.querySelector("#url-input");
const tasksEl=document.querySelector("#tasks"),emptyEl=document.querySelector("#empty"),progressFill=document.querySelector("#progress-fill"),progressLabel=document.querySelector("#progress-label"),progressPercent=document.querySelector("#progress-percent"),statusEl=document.querySelector("#status"),clearDone=document.querySelector("#clear-done");
let tasks=loadTasks(),timers=new Map();
function loadTasks(){try{const v=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(tasks))}
function button(label,cls,fn){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.addEventListener("click",fn);return b}
function render(){
 tasksEl.replaceChildren();emptyEl.hidden=tasks.length>0;
 tasks.forEach(t=>{
  const item=document.createElement("article");item.className="task"+(t.done?" done":"");
  const copy=document.createElement("div");copy.className="task-copy";
  const title=document.createElement("span");title.className="task-title";title.textContent=t.name;
  const url=document.createElement("span");url.className="task-url";url.textContent=t.url;
  const meta=document.createElement("span");meta.className="task-meta";meta.textContent=t.done?"Ditandai selesai":timers.has(t.id)?"Timer berjalan":"Menunggu dikerjakan";
  copy.append(title,url,meta);
  const actions=document.createElement("div");actions.className="task-actions";
  actions.append(button("Buka link","small-btn",()=>openTask(t)));
  if(!t.done){actions.append(button(timers.has(t.id)?"Timer aktif":"Timer 10 dtk","small-btn",()=>startTimer(t.id)));actions.append(button("Tandai selesai","small-btn complete",()=>complete(t.id)))}
  else actions.append(button("Hapus","small-btn",()=>remove(t.id)));
  item.append(copy,actions);tasksEl.append(item);
 });
 const done=tasks.filter(t=>t.done).length,pct=tasks.length?Math.round(done/tasks.length*100):0;
 progressFill.style.width=pct+"%";progressLabel.textContent=done+" dari "+tasks.length+" selesai";progressPercent.textContent=pct+"%";
}
function openTask(t){
 const opened=window.open(t.url,"_blank");
 if(opened){try{opened.opener=null}catch{}statusEl.textContent="Link dibuka di tab baru. Selesaikan tugas di situs tersebut, lalu kembali ke sini."}
 else statusEl.textContent="Browser memblokir tab baru. Izinkan pop-up untuk halaman Task Helper, lalu tekan Buka link lagi.";
}
function startTimer(id){if(timers.has(id))return;let seconds=10;statusEl.textContent="Timer dimulai: 10 detik.";const timer=setInterval(()=>{seconds--;statusEl.textContent="Timer: "+seconds+" detik.";if(seconds<=0){clearInterval(timer);timers.delete(id);statusEl.textContent="Timer selesai. Pastikan tugas benar-benar selesai sebelum menandainya.";render()}},1000);timers.set(id,timer);render()}
function complete(id){const t=tasks.find(x=>x.id===id);if(!t)return;t.done=true;if(timers.has(id)){clearInterval(timers.get(id));timers.delete(id)}save();statusEl.textContent="Status dicatat selesai berdasarkan konfirmasi kamu.";render()}
function remove(id){tasks=tasks.filter(t=>t.id!==id);save();render()}
form.addEventListener("submit",e=>{e.preventDefault();const name=nameInput.value.trim(),raw=urlInput.value.trim();let parsed;try{parsed=new URL(raw)}catch{statusEl.textContent="URL tidak valid. Masukkan alamat lengkap yang diawali https://";return}if(!["http:","https:"].includes(parsed.protocol)){statusEl.textContent="Hanya link http atau https yang diterima.";return}tasks.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),name,url:parsed.href,done:false});nameInput.value="";urlInput.value="";save();render();statusEl.textContent="Link ditambahkan. Tekan Buka link untuk membukanya."});
clearDone.addEventListener("click",()=>{tasks=tasks.filter(t=>!t.done);save();render();statusEl.textContent="Tugas selesai dihapus dari daftar."});
render();