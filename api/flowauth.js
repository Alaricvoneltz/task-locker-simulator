const crypto=require("crypto");
const id="[A-Za-z0-9._-]+";
const routes=[
["GET",/^\/v1\/me$/],["GET",/^\/v1\/automation$/],["GET",/^\/v1\/projects$/],["POST",/^\/v1\/projects$/],
["POST",new RegExp("^\\/v1\\/projects\\/"+id+"\\/games$")],
["GET",new RegExp("^\\/v1\\/games\\/"+id+"$")],["PUT",new RegExp("^\\/v1\\/games\\/"+id+"$")],
["POST",new RegExp("^\\/v1\\/projects\\/"+id+"\\/rewards\\/checkpoints$")],
["POST",new RegExp("^\\/v1\\/projects\\/"+id+"\\/keys$")],["GET",new RegExp("^\\/v1\\/keys\\/"+id+"$")],
["POST",new RegExp("^\\/v1\\/keys\\/"+id+"\\/duration$")],["POST",new RegExp("^\\/v1\\/keys\\/"+id+"\\/reset-hwid$")],
["POST",new RegExp("^\\/v1\\/projects\\/"+id+"\\/keys\\/import$")],["GET",new RegExp("^\\/v1\\/projects\\/"+id+"\\/logs$")]];
function eq(a,b){const x=Buffer.from(String(a||"")),y=Buffer.from(String(b||""));return x.length===y.length&&crypto.timingSafeEqual(x,y)}
module.exports=async(req,res)=>{res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
if(req.method!=="POST")return res.status(405).json({ok:false,error:"POST required"});
const pass=process.env.PANEL_PASSWORD,token=process.env.FLOWAUTH_API_TOKEN,base=process.env.FLOWAUTH_API_BASE||"https://flowauth.net";
if(!pass||!token)return res.status(500).json({ok:false,error:"Set PANEL_PASSWORD dan FLOWAUTH_API_TOKEN di Vercel"});
if(!eq(req.headers["x-panel-password"],pass))return res.status(401).json({ok:false,error:"Panel password salah"});
let p=req.body;if(typeof p==="string"){try{p=JSON.parse(p)}catch{return res.status(400).json({ok:false,error:"JSON invalid"})}}
const method=String(p?.method||"").toUpperCase(),path=String(p?.path||"").trim();
if(!routes.some(([m,r])=>m===method&&r.test(path)))return res.status(403).json({ok:false,error:"Endpoint tidak diizinkan"});
let b;try{b=new URL(base);if(b.protocol!=="https:")throw Error()}catch{return res.status(500).json({ok:false,error:"Base URL HTTPS tidak valid"})}
const u=new URL(path,b.origin);if(p.query&&typeof p.query==="object"&&!Array.isArray(p.query))for(const[k,v]of Object.entries(p.query))if(v!=null&&String(v)!=="")u.searchParams.set(k,String(v));
const c=new AbortController(),t=setTimeout(()=>c.abort(),15000),start=Date.now();try{const h={Authorization:"Bearer "+token,Accept:"application/json"},o={method,headers:h,signal:c.signal};if(method!=="GET"&&p.body!==undefined){h["Content-Type"]="application/json";o.body=JSON.stringify(p.body)}
const r=await fetch(u,o),raw=await r.text();let data=raw;try{data=raw?JSON.parse(raw):null}catch{}return res.status(200).json({ok:r.ok,status:r.status,method,path,ms:Date.now()-start,data})}catch(e){return res.status(e.name==="AbortError"?504:502).json({ok:false,error:e.name==="AbortError"?"FlowAuth timeout":"Gagal menghubungi FlowAuth"})}finally{clearTimeout(t)}};
