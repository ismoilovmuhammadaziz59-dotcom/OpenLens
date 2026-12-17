const pilotEnum=(v,a)=>typeof v==="string"&&a.includes(v);
async function pilotStatus(env){
 try{if(!env.DB)throw Error();const r=await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(completed),0) AS completed, COALESCE(SUM(understood),0) AS understood, AVG(clarity) AS clarity FROM pilot_feedback").first();return {status:"available",responses:Number(r.n),completed:Number(r.completed),understood:Number(r.understood),meanClarity:Number(r.n)>=5?Math.round(Number(r.clarity)*100)/100:null,definition:"One voluntarily submitted response per signed-in account; project-owner responses excluded. Not a measure of unique visitors or verified experts."}}catch{return {status:"unavailable",responses:null,completed:null,understood:null,meanClarity:null}}
}
async function pilotSubmit(request,env){
 if(request.method!=="POST")return json({error:"Method not allowed"},405);
 const identity=request.headers.get("oai-authenticated-user-id");
 if(!identity||!request.headers.get("oai-authenticated-user-email")||!env.OPENLENS_OWNER_EMAIL)return json({error:"Signed-in participant and configured pilot required."},403);
 if(ownerAuthorized(request,env))return json({error:"Project owner excluded from external pilot responses."},403);
 const origin=request.headers.get("origin");
 if(!origin||origin!==new URL(request.url).origin)return json({error:"Invalid origin."},403);
 if(!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return json({error:"Expected JSON."},415);
 let body;try{const chunks=[],reader=request.body.getReader();let len=0;try{while(true){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>2048)throw Error();chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}const bytes=new Uint8Array(len);let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length}body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))}catch{return json({error:"Invalid or oversized response."},400)}
 const keys=["role","task","completed","clarity","understood","duration","consent"];
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==keys.length||keys.some(k=>!Object.hasOwn(body,k))||body.consent!==true||!pilotEnum(body.role,["student","academic","journalist","civil","other"])||!pilotEnum(body.task,["source","method","network"])||typeof body.completed!=="boolean"||typeof body.understood!=="boolean"||!Number.isInteger(body.clarity)||body.clarity<1||body.clarity>5||!pilotEnum(body.duration,["under2","2to5","5to10","over10"]))return json({error:"Complete the structured form and consent."},400);
 if(!env.DB)return json({error:"Pilot storage unavailable."},503);
 const key=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("openlens-pilot-v1:"+identity))),b=>b.toString(16).padStart(2,"0")).join("");
 try{const result=await env.DB.prepare("INSERT OR IGNORE INTO pilot_feedback(participant_key,submitted_day,role,task,completed,clarity,understood,duration,consent_version) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM pilot_feedback)<1000").bind(key,new Date().toISOString().slice(0,10),body.role,body.task,Number(body.completed),body.clarity,Number(body.understood),body.duration,"pilot-v1").run();if(result.meta?.changes!==1)return json({error:"A response already exists or the pilot is full."},409);return json({accepted:true},201)}catch{return json({error:"Could not save feedback."},503)}
}
