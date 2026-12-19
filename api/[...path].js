const crypto = require('crypto');

const COOKIE = 'alaric_dash';
const TTL = 7 * 24 * 60 * 60;

function cookieValue(req) {
  const raw = req.headers.cookie || '';
  const part = raw.split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
  return part ? decodeURIComponent(part.slice(COOKIE.length + 1)) : '';
}
function sign(value) {
  return crypto.createHmac('sha256', process.env.DASHBOARD_SESSION_SECRET || '').update(value).digest('hex');
}
function validSession(req) {
  if (!process.env.DASHBOARD_SESSION_SECRET || !process.env.DASHBOARD_PASSWORD) return false;
  const token = cookieValue(req);
  const [expires, mac] = token.split('.');
  if (!expires || !mac || Number(expires) < Date.now()) return false;
  const expected = sign(expires);
  return mac.length === expected.length && crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected));
}
function send(res, status, data, extra = {}) {
  res.statusCode = status;
  for (const [k,v] of Object.entries(extra)) res.setHeader(k,v);
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
function body(req) {
  return new Promise((resolve,reject) => {
    let s=''; req.on('data',c=>{s+=c;if(s.length>20000) reject(new Error('Payload too large'));});
    req.on('end',()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(new Error('Invalid JSON'));}});
    req.on('error',reject);
  });
}
async function redis(command, key, value) {
  const base = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!base || !token) throw new Error('Redis environment belum dikonfigurasi');
  const url = command === 'GET'
    ? base + '/get/' + encodeURIComponent(key)
    : base + '/set/' + encodeURIComponent(key);
  const response = await fetch(url, {
    method: command === 'GET' ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer ' + token, ...(command === 'GET' ? {} : {'Content-Type':'application/json'}) },
    ...(command === 'GET' ? {} : {body: JSON.stringify(value)})
  });
  if (!response.ok) throw new Error('Redis HTTP ' + response.status);
  const data = await response.json();
  if (command === 'GET') {
    if (!data.result) return null;
    try { return JSON.parse(data.result); } catch { return null; }
  }
  return true;
}
const BLACKLIST = 'wa_security:group_blacklist';
const UGC = 'wa_ugc:state';
const GROUPS = 'wa_dashboard:groups';

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  const route = (req.url || '').split('?')[0].replace(/^\/api\/?/, '');
  try {
    if (route === 'login' && req.method === 'POST') {
      const data = await body(req);
      if (!process.env.DASHBOARD_PASSWORD || !process.env.DASHBOARD_SESSION_SECRET) return send(res,503,{error:'Set DASHBOARD_PASSWORD dan DASHBOARD_SESSION_SECRET di Vercel.'});
      const a = Buffer.from(String(data.password || ''));
      const b = Buffer.from(process.env.DASHBOARD_PASSWORD);
      if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return send(res,401,{error:'Password salah.'});
      const expires = String(Date.now() + TTL * 1000);
      return send(res,200,{ok:true},{'Set-Cookie': COOKIE + '=' + encodeURIComponent(expires + '.' + sign(expires)) + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=' + TTL});
    }
    if (route === 'logout' && req.method === 'POST') return send(res,200,{ok:true},{'Set-Cookie':COOKIE+'=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'});
    if (!validSession(req)) return send(res,401,{error:'Silakan login terlebih dahulu.'});
    if (route === 'dashboard' && req.method === 'GET') {
      const [blacklist,ugc,groups] = await Promise.all([redis('GET',BLACKLIST),redis('GET',UGC),redis('GET',GROUPS)]);
      return send(res,200,{
        blacklist:Array.isArray(blacklist)?blacklist:[],
        ugc:ugc && typeof ugc === 'object' ? {enabled:Boolean(ugc.enabled),initialized:Boolean(ugc.initialized),targets:Array.isArray(ugc.targets)?ugc.targets:[]} : {enabled:false,initialized:false,targets:[]},
        groups:Array.isArray(groups)?groups:[]
      });
    }
    if (route === 'action' && req.method === 'POST') {
      const data = await body(req);
      const jid = String(data.jid || '');
      if (!jid.endsWith('@g.us') || jid.length > 180) return send(res,400,{error:'ID grup tidak valid.'});
      if (data.action === 'blacklist-add' || data.action === 'blacklist-remove') {
        const list = await redis('GET',BLACKLIST) || [];
        const next = data.action === 'blacklist-add' ? [...new Set([...list,jid])] : list.filter(x=>x!==jid);
        await redis('SET',BLACKLIST,next);
      } else if (data.action === 'notif-add' || data.action === 'notif-remove') {
        const state = await redis('GET',UGC) || {enabled:false,initialized:false,targets:[]};
        const targets = data.action === 'notif-add' ? [...new Set([...(state.targets||[]),jid])] : (state.targets||[]).filter(x=>x!==jid);
        await redis('SET',UGC,{...state,targets});
      } else if (data.action === 'ugc-on' || data.action === 'ugc-off') {
        const state = await redis('GET',UGC) || {enabled:false,initialized:false,targets:[]};
        await redis('SET',UGC,{...state,enabled:data.action==='ugc-on'});
      } else return send(res,400,{error:'Aksi tidak dikenal.'});
      return send(res,200,{ok:true});
    }
    return send(res,404,{error:'Endpoint tidak ditemukan.'});
  } catch (err) {
    return send(res,500,{error:err.message || 'Server error.'});
  }
};
