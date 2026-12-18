"use strict";
const $ = (s) => document.querySelector(s);
const sourceEl=$("#source"), outputEl=$("#output"), statusEl=$("#status");
const minifyEl=$("#minify"), stringsEl=$("#strings"), runBtn=$("#run");
let hasOutput=false;
const example=`-- Contoh Luau sederhana
local Players = game:GetService("Players")
local greeting = "Halo, Roblox!"
local function welcome(player: Player)
    print(greeting .. " " .. player.Name)
end
Players.PlayerAdded:Connect(welcome)`;
function stats(){
 const value=sourceEl.value;
 $("#input-stats").textContent=value.length.toLocaleString("id-ID")+" karakter · "+(value?value.split("\n").length:0)+" baris";
}
function lex(code){
 const out=[];let i=0;
 const isWord=c=>!!c&&/[A-Za-z0-9_]/.test(c);
 while(i<code.length){
  const start=i,c=code[i];
  if(/\s/.test(c)){i++;continue;}
  if(c==="-"&&code[i+1]==="-"){
   if(code.slice(i,i+3)==="--!"){while(i<code.length&&code[i]!=="\n")i++;out.push({type:"directive",raw:code.slice(start,i)});continue;}
   i+=2;
   if(code[i]==="["){
    let j=i;while(code[j]==="=")j++;
    if(code[j]==="["){const close="]"+ "=".repeat(j-i-1)+"]";const end=code.indexOf(close,j+1);i=end<0?code.length:end+close.length;continue;}
   }
   while(i<code.length&&code[i]!=="\n")i++;
   continue;
  }
  if(c==="'"||c==='"'){
   const quote=c;i++;
   while(i<code.length){if(code[i]==="\\"){i+=2;continue;}if(code[i]===quote){i++;break;}i++;}
   out.push({type:"string",raw:code.slice(start,i)});continue;
  }
  if(c==="["){
   let j=i+1;while(code[j]==="=")j++;
   if(code[j]==="["){const close="]"+ "=".repeat(j-i-1)+"]";const end=code.indexOf(close,j+1);i=end<0?code.length:end+close.length;out.push({type:"longstring",raw:code.slice(start,i)});continue;}
  }
  if(/[A-Za-z_]/.test(c)){i++;while(i<code.length&&/[A-Za-z0-9_]/.test(code[i]))i++;out.push({type:"word",raw:code.slice(start,i)});continue;}
  if(/[0-9]/.test(c)){i++;while(i<code.length&&/[A-Za-z0-9_.]/.test(code[i]))i++;out.push({type:"number",raw:code.slice(start,i)});continue;}
  const op=["...","..=","//=","<<=",">>=","==","~=","<=",">=","..","//","::","->","+=","-=","*=","/=","%=","^=","&=","|=","<<",">>"];
  const found=op.find(x=>code.startsWith(x,i));
  if(found){i+=found.length;out.push({type:"symbol",raw:found});}
  else{i++;out.push({type:"symbol",raw:c});}
 }
 return out;
}
function decodeLuaString(raw){
 const quote=raw[0];let s=raw.slice(1,-1),out="";
 for(let i=0;i<s.length;i++){
  if(s[i]!=="\\"){out+=s[i];continue;}
  i++;if(i>=s.length)break;const c=s[i];
  const simple={a:"\x07",b:"\b",f:"\f",n:"\n",r:"\r",t:"\t",v:"\x0b","\\":"\\",'"':'"',"'":"'", "\n":""};
  if(Object.prototype.hasOwnProperty.call(simple,c)){out+=simple[c];continue;}
  if(c==="z"){while(i+1<s.length&&/\s/.test(s[i+1]))i++;continue;}
  if(c==="x"&&/^[0-9a-fA-F]{2}$/.test(s.slice(i+1,i+3))){out+=String.fromCharCode(parseInt(s.slice(i+1,i+3),16));i+=2;continue;}
  if(c==="u"&&s[i+1]==="{"){const end=s.indexOf("}",i+2);if(end!==-1){const cp=parseInt(s.slice(i+2,end),16);if(Number.isFinite(cp))out+=String.fromCodePoint(cp);i=end;continue;}}
  if(/[0-9]/.test(c)){let digits=c;while(digits.length<3&&/[0-9]/.test(s[i+1]||""))digits+=s[++i];out+=String.fromCharCode(Number(digits)%256);continue;}
  if(c==="\r"||c==="\n"){if(c==="\r"&&s[i+1]==="\n")i++;out+="\n";continue;}
  out+=c;
 }
 return out;
}
function encodeString(raw){
 try{
  const decoded=decodeLuaString(raw);
  const bytes=new TextEncoder().encode(decoded);
  return '"'+Array.from(bytes,b=>"\\"+String(b).padStart(3,"0")).join("")+'"';
 }catch{return raw;}
}
function needsSpace(a,b){
 if(!a||!b)return false;
 const word=t=>t.type==="word"||t.type==="number";
 if(word(a)&&word(b))return true;
 if(a.type==="directive")return true;
 const joined=a.raw+b.raw;
 const pairs=["--","..","//","==","~=","<=",">=","::","+=","-=","*=","/=","%=","^=","&=","|=","<<",">>"];
 return pairs.some(p=>joined.endsWith(p)||joined.includes(p)&&a.raw.length===1&&b.raw.length===1);
}
function transform(code){
 const tokens=lex(code);
 if(!tokens.length)throw new Error("Source kosong atau hanya berisi komentar.");
 const cooked=tokens.map(t=>t.type==="string"&&stringsEl.checked?{...t,raw:encodeString(t.raw)}:t);
 if(!minifyEl.checked)return cooked.map(t=>t.raw).join(" ");
 let result="";
 for(let i=0;i<cooked.length;i++){const t=cooked[i],prev=cooked[i-1];if(needsSpace(prev,t))result+=" ";result+=t.raw;}
 return result;
}
function setStatus(msg,kind=""){statusEl.textContent=msg;statusEl.dataset.kind=kind;}
runBtn.addEventListener("click",()=>{
 const code=sourceEl.value;
 if(!code.trim()){setStatus("Masukkan source Luau terlebih dahulu.","error");return;}
 try{
  const result=transform(code);
  outputEl.value=result;hasOutput=true;
  const before=new TextEncoder().encode(code).length,after=new TextEncoder().encode(result).length;
  const saved=before?Math.max(0,Math.round((1-after/before)*100)):0;
  $("#output-stats").textContent=result.length.toLocaleString("id-ID")+" karakter · "+saved+"% lebih ringkas";
  $("#copy").disabled=false;$("#download").disabled=false;
  setStatus("Selesai diproses di perangkat ini. Tetap uji script di lingkungan milikmu.","success");
 }catch(err){setStatus(err.message||"Gagal memproses source.","error");}
});
$("#copy").addEventListener("click",async()=>{
 if(!hasOutput)return;
 try{await navigator.clipboard.writeText(outputEl.value);setStatus("Hasil berhasil disalin.","success");}
 catch{outputEl.focus();outputEl.select();setStatus("Clipboard tidak tersedia. Tekan lama hasil lalu salin.");}
});
$("#download").addEventListener("click",()=>{
 if(!hasOutput)return;
 const blob=new Blob([outputEl.value],{type:"text/plain;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="alx-obfuscated.lua";a.click();URL.revokeObjectURL(url);
});
$("#clear").addEventListener("click",()=>{sourceEl.value="";outputEl.value="";hasOutput=false;$("#copy").disabled=true;$("#download").disabled=true;$("#output-stats").textContent="Belum ada hasil";stats();setStatus("Editor dibersihkan.");});
$("#load-example").addEventListener("click",()=>{sourceEl.value=example;stats();setStatus("Contoh Luau dimuat.");});
sourceEl.addEventListener("input",stats);
stats();