const crypto=require("crypto");
const ID="[A-Za-z0-9._-]+",COOKIE="alaric_panel_session";
const routes=[
["POST",/^\/v1\/obfuscate$/],
["GET",/^\/v1\/me$/],["GET",/^\/v1\/automation$/],["GET",/^\/v1\/projects$/],["POST",/^\/v1\/projects$/],
["POST",new RegExp("^\\/v1\\/projects\\/"+ID+"\\/games$")],
["GET",new RegExp("^\\/v1\\/games\\/"+ID+"$")],["PUT",new RegExp("^\\/v1\\/games\\/"+ID+"$")],
["POST",new RegExp("^\\/v1\\/projects\\/"+ID+"\\/rewards\\/checkpoints$")],
["POST",new RegExp("^\\/v1\\/projects\\/"+ID+"\\/keys$")],["GET",new RegExp("^\\/v1\\/keys\\/"+ID+"$")],
["POST",new RegExp("^\\/v1\\/keys\\/"+ID+"\\/duration$")],["POST",new RegExp("^\\/v1\\/keys\\/"+ID+"\\/reset-hwid$")],
["POST",new RegExp("^\\/v1\\/projects\\/"+ID+"\\/keys\\/import$")],["GET",new RegExp("^\\/v1\\/projects\\/"+ID+"\\/logs$")]];
function valid(req,secret){const raw=String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));if(!raw)return false;const token=raw.slice(COOKIE.length+1).split(".");if(token.length!==2)return false;const mac=crypto.createHmac("sha256",secret).update(token[0]).digest("base64url");const a=Buffer.from(mac),b=Buffer.from(token[1]);if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return false;try{return JSON.parse(Buffer.from(token[0],"base64url").toString()).exp>Date.now()}catch{return false}}
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 if(req.method!=="POST")return res.status(405).json({ok:false,error:"POST required"});
 const secret=process.env.PANEL_PASSWORD,token=process.env.FLOWAUTH_API_TOKEN,base=process.env.FLOWAUTH_API_BASE||"https://flowauth.net";
 if(!secret||!token)return res.status(500).json({ok:false,error:"Environment variables belum lengkap"});
 if(!valid(req,secret))return res.status(401).json({ok:false,error:"Sesi berakhir. Silakan login lagi."});
 let p=req.body;if(typeof p==="string"){try{p=JSON.parse(p)}catch{return res.status(400).json({ok:false,error:"JSON tidak valid"})}}
 const method=String(p?.method||"").toUpperCase(),path=String(p?.path||"").trim();
 if(!routes.some(([m,r])=>m===method&&r.test(path)))return res.status(403).json({ok:false,error:"Endpoint tidak diizinkan"});
 let b;try{b=new URL(base);if(b.protocol!=="https:")throw Error()}catch{return res.status(500).json({ok:false,error:"FLOWAUTH_API_BASE harus HTTPS"})}
 const u=new URL(path,b.origin);if(p.query&&typeof p.query==="object"&&!Array.isArray(p.query))for(const[k,v]of Object.entries(p.query))if(v!=null&&String(v)!=="")u.searchParams.set(k,String(v));
 const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
 try{const h={Authorization:"Bearer "+token,Accept:"application/json"},o={method,headers:h,signal:c.signal};if(method!=="GET"&&p.body!==undefined){h["Content-Type"]="application/json";o.body=JSON.stringify(p.body)}
 const r=await fetch(u,o),raw=await r.text();let data=raw;try{data=raw?JSON.parse(raw):null}catch{}return res.status(200).json({ok:r.ok,status:r.status,method,path,data})}
 catch(e){return res.status(e.name==="AbortError"?504:502).json({ok:false,error:e.name==="AbortError"?"FlowAuth timeout":"Gagal menghubungi FlowAuth"})}finally{clearTimeout(t)}
};