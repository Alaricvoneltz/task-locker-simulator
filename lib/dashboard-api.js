const crypto = require('crypto');

const COOKIE = 'alaric_dash';
const STATE_COOKIE = 'alaric_oauth_state';
const TTL = 7 * 24 * 60 * 60;
const REDIRECT_URI = 'https://alaricbacon.vercel.app/api/auth/callback';

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(x => x.trim()).filter(Boolean).map(x => {
    const i=x.indexOf('='); return [x.slice(0,i), decodeURIComponent(x.slice(i+1))];
  }));
}
function sign(value) {
  return crypto.createHmac('sha256', process.env.DASHBOARD_SESSION_SECRET || '').update(value).digest('hex');
}
function safeEqual(a,b) {
  const x=Buffer.from(String(a)), y=Buffer.from(String(b));
  return x.length===y.length && crypto.timingSafeEqual(x,y);
}
function validSession(req) {
  if (!process.env.DASHBOARD_SESSION_SECRET || !process.env.GOOGLE_ALLOWED_EMAIL) return false;
  const token = cookies(req)[COOKIE] || '';
  const [expires,email,mac] = token.split('.');
  if (!expires || !email || !mac || Number(expires)<Date.now()) return false;
  const decoded=Buffer.from(email,'base64url').toString();
  if (decoded.toLowerCase()!==process.env.GOOGLE_ALLOWED_EMAIL.toLowerCase()) return false;
  return safeEqual(mac,sign(expires+'.'+email));
}
function send(res,status,data,extra={}) {
  res.statusCode=status;
  for(const [k,v] of Object.entries(extra)) res.setHeader(k,v);
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
function redirect(res,url,extra={}) {
  res.statusCode=302; for(const [k,v] of Object.entries(extra))res.setHeader(k,v);res.setHeader('Location',url);res.end();
}
function body(req) {
  return new Promise((resolve,reject)=>{let s='';req.on('data',c=>{s+=c;if(s.length>20000)reject(new Error('Payload too large'));});req.on('end',()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(new Error('Invalid JSON'));}});req.on('error',reject);});
}
async function redis(command,key,value) {
  const base=process.env.UPSTASH_REDIS_REST_URL,token=process.env.UPSTASH_REDIS_REST_TOKEN;
  if(!base||!token)throw new Error('Redis environment belum dikonfigurasi');
  const url=base+(command==='GET'?'/get/':'/set/')+encodeURIComponent(key);
  const response=await fetch(url,{method:command==='GET'?'GET':'POST',headers:{Authorization:'Bearer '+token,...(command==='GET'?{}:{'Content-Type':'application/json'})},...(command==='GET'?{}:{body:JSON.stringify(value)})});
  if(!response.ok)throw new Error('Redis HTTP '+response.status);
  const data=await response.json();
  if(command==='GET'){if(!data.result)return null;try{return JSON.parse(data.result);}catch{return null;}}
  return true;
}
const BLACKLIST='wa_security:group_blacklist',UGC='wa_ugc:state',GROUPS='wa_dashboard:groups';

module.exports=async(req,res,forcedRoute)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  const route=forcedRoute||(req.url||'').split('?')[0].replace(/^\/api\/?/,'');
  try {
    if(route==='auth/google'&&req.method==='GET'){
      if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET||!process.env.GOOGLE_ALLOWED_EMAIL||!process.env.DASHBOARD_SESSION_SECRET)return redirect(res,'/?auth_error=not_configured');
      const state=crypto.randomBytes(24).toString('hex');
      const params=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:REDIRECT_URI,response_type:'code',scope:'openid email profile',state,prompt:'select_account'});
      return redirect(res,'https://accounts.google.com/o/oauth2/v2/auth?'+params.toString(),{'Set-Cookie':STATE_COOKIE+'='+state+'; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=600'});
    }
    if(route==='auth/callback'&&req.method==='GET'){
      const u=new URL(req.url,'https://alaricbacon.vercel.app'),code=u.searchParams.get('code'),state=u.searchParams.get('state');
      const stored=cookies(req)[STATE_COOKIE];
      if(!code||!state||!stored||!safeEqual(state,stored))return redirect(res,'/?auth_error=invalid_state',{'Set-Cookie':STATE_COOKIE+'=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=0'});
      const tokenRes=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,redirect_uri:REDIRECT_URI,grant_type:'authorization_code'})});
      const token=await tokenRes.json();if(!tokenRes.ok||!token.access_token)return redirect(res,'/?auth_error=google_token');
      const userRes=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.access_token}});
      const user=await userRes.json();
      if(!userRes.ok||!user.email_verified||String(user.email||'').toLowerCase()!==String(process.env.GOOGLE_ALLOWED_EMAIL||'').toLowerCase())return redirect(res,'/?auth_error=not_allowed',{'Set-Cookie':STATE_COOKIE+'=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=0'});
      const expires=String(Date.now()+TTL*1000),email=Buffer.from(user.email.toLowerCase()).toString('base64url');
      const session=expires+'.'+email+'.'+sign(expires+'.'+email);
      return redirect(res,'/',{'Set-Cookie':[COOKIE+'='+session+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+TTL,STATE_COOKIE+'=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=0']});
    }
    if(route==='logout'&&req.method==='POST')return send(res,200,{ok:true},{'Set-Cookie':COOKIE+'=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'});
    if(!validSession(req))return send(res,401,{error:'Silakan login dengan Google terlebih dahulu.'});
    if(route==='dashboard'&&req.method==='GET'){
      const [blacklist,ugc,groups]=await Promise.all([redis('GET',BLACKLIST),redis('GET',UGC),redis('GET',GROUPS)]);
      return send(res,200,{blacklist:Array.isArray(blacklist)?blacklist:[],ugc:ugc&&typeof ugc==='object'?{enabled:Boolean(ugc.enabled),initialized:Boolean(ugc.initialized),targets:Array.isArray(ugc.targets)?ugc.targets:[]}:{enabled:false,initialized:false,targets:[]},groups:Array.isArray(groups)?groups:[]});
    }
    if(route==='action'&&req.method==='POST'){
      const data=await body(req),jid=String(data.jid||'');
      if(!['ugc-on','ugc-off'].includes(data.action)&&(!jid.endsWith('@g.us')||jid.length>180))return send(res,400,{error:'ID grup tidak valid.'});
      if(data.action==='blacklist-add'||data.action==='blacklist-remove'){
        const list=await redis('GET',BLACKLIST)||[],next=data.action==='blacklist-add'?[...new Set([...list,jid])]:list.filter(x=>x!==jid);await redis('SET',BLACKLIST,next);
      }else if(data.action==='notif-add'||data.action==='notif-remove'){
        const state=await redis('GET',UGC)||{enabled:false,initialized:false,targets:[]},targets=data.action==='notif-add'?[...new Set([...(state.targets||[]),jid])]:(state.targets||[]).filter(x=>x!==jid);await redis('SET',UGC,{...state,targets});
      }else if(data.action==='ugc-on'||data.action==='ugc-off'){
        const state=await redis('GET',UGC)||{enabled:false,initialized:false,targets:[]};await redis('SET',UGC,{...state,enabled:data.action==='ugc-on'});
      }else return send(res,400,{error:'Aksi tidak dikenal.'});
      return send(res,200,{ok:true});
    }
    return send(res,404,{error:'Endpoint tidak ditemukan.'});
  }catch(err){return send(res,500,{error:err.message||'Server error.'});}
};
