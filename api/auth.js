const crypto=require("crypto");
const COOKIE="alaric_panel_session";
function sign(payload,secret){const body=Buffer.from(JSON.stringify(payload)).toString("base64url");const mac=crypto.createHmac("sha256",secret).update(body).digest("base64url");return body+"."+mac}
module.exports=async(req,res)=>{
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({ok:false});
 const secret=process.env.PANEL_PASSWORD;
 if(!secret)return res.status(500).json({ok:false,error:"PANEL_PASSWORD belum diatur"});
 let body=req.body;if(typeof body==="string"){try{body=JSON.parse(body)}catch{}}
 const a=Buffer.from(String(body?.password||"")),b=Buffer.from(secret);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({ok:false,error:"Password panel salah"});
 const token=sign({exp:Date.now()+7*24*60*60*1000},secret);
 res.setHeader("Set-Cookie",COOKIE+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800");
 return res.status(200).json({ok:true,expiresIn:604800});
};
