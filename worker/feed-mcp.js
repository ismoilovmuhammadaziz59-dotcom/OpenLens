// Site-authenticated MCP: discovery is read-only; every tool call is owner-only.
const feedTools=[
 {name:"siat_status",description:"Read national SIAT monthly price index snapshot status.",inputSchema:{type:"object",properties:{},additionalProperties:false}},
 {name:"submit_siat_snapshot",description:"Owner-only: ingest original bytes of official SIAT indicator 1.11.01.0002 (sdmx_data_1286.json) as standard base64; preserve coverage.",inputSchema:{type:"object",properties:{snapshot_base64:{type:"string",minLength:4,maxLength:2796204}},required:["snapshot_base64"],additionalProperties:false}},
 {name:"feed_status",description:"Read the persisted CBU procurement feed state without triggering a network request.",inputSchema:{type:"object",properties:{},additionalProperties:false}},
 {name:"submit_cbu_snapshot",description:"Validate and persist bytes fetched from the official fixed Central Bank JSON URL. Send original bytes as standard base64. Owner only; no other source URL is accepted.",inputSchema:{type:"object",properties:{snapshot_base64:{type:"string",minLength:4,maxLength:2796204}},required:["snapshot_base64"],additionalProperties:false}}
];
const ownerAuthorized=(request,env)=>!!env.OPENLENS_OWNER_EMAIL&&!!request.headers.get("oai-authenticated-user-id")&&request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase()===env.OPENLENS_OWNER_EMAIL.trim().toLowerCase();
async function readFeedStatus(env){
 if(!env.DB)throw Error("Database unavailable");
 const row=await env.DB.prepare("SELECT payload,next_check,last_attempt,status FROM public_feed_cache WHERE id=?").bind("central-bank-0054").first();
 if(!row)return {status:"not initialized"};
 const payload=JSON.parse(row.payload);
 return {status:row.status,source:payload.source,sha256:payload.sha256,checkedAt:payload.checkedAt,accepted:payload.records.length,sourceRows:payload.sourceRows,summary:payload.summary,invalid:payload.invalid,conflicting:payload.conflicting,nextCheck:new Date(row.next_check).toISOString(),acquisition:payload.acquisition||"hosted or initial snapshot"};
}
async function acceptExternalSnapshot(env,base64){
 if(typeof base64!=="string"||base64.length>2796204||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64))throw Error("Invalid encoded file");
 const bytes=Uint8Array.from(atob(base64),x=>x.charCodeAt(0));
 if(!bytes.length||bytes.length>MAX_BYTES)throw Error("Invalid file size");
 const parsed=normalizeCBU(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
 if(!env.DB)throw Error("Database unavailable");
 const db=env.DB,id="central-bank-0054",now=Date.now();
 await db.prepare("INSERT OR IGNORE INTO public_feed_cache(id,payload,next_check,last_attempt,status) VALUES(?,?,?,?,?)").bind(id,JSON.stringify(CBU_SEED),0,null,"seeded").run();
 const row=await db.prepare("SELECT payload,next_check,last_attempt,status FROM public_feed_cache WHERE id=?").bind(id).first();
 const prior=JSON.parse(row.payload);
 if(parsed.records.length<prior.records.length*.7)throw Error("Coverage drop requires review; last good snapshot preserved");
 if(parsed.conflicting>prior.conflicting+Math.max(5,Math.ceil(prior.sourceRows*.1)))throw Error("Increased conflicting rows require review");
 const same=digest===prior.sha256;
 const payload={...parsed,sha256:digest,checkedAt:new Date(now).toISOString(),acquisition:"owner-authorized external source copy"};
 const result=await db.prepare("UPDATE public_feed_cache SET payload=?,next_check=?,last_attempt=?,status=? WHERE id=? AND payload=?").bind(JSON.stringify(payload),now+DAY,now,same?"external unchanged":"external updated",id,row.payload).run();
 if(result.meta?.changes!==1)throw Error("Concurrent change; re-read feed status and retry once");
 return readFeedStatus(env);
}
async function feedMcp(request,env) {
 const respond=(id,result)=>json({jsonrpc:"2.0",id,result});
 const error=(id,code,message)=>json({jsonrpc:"2.0",id,error:{code,message}});
 if(request.method!=="POST")return new Response("Method not allowed",{status:405});
 let input;
 try{
  // Bound the request body before parsing; allow JSON-escaped base64 and protocol envelope.
  const reader=request.body?.getReader();if(!reader)throw Error();
  const chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>3*1024*1024)throw Error();chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
  const bytes=new Uint8Array(size);let index=0;for(const c of chunks){bytes.set(c,index);index+=c.length}
  input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 }catch{return error(null,-32700,"Invalid or oversized request")}
 const {id=null,method,params}=input||{};
 if(method==="server/discover")return respond(id,{supportedVersions:["2026-07-28"],capabilities:{tools:{}}});
 if(method==="initialize")return respond(id,{protocolVersion:params?.protocolVersion||"2026-07-28",capabilities:{tools:{}},serverInfo:{name:"OpenLens",version:"1.0"}});
 if(method==="notifications/initialized")return new Response(null,{status:202});
 if(method==="tools/list")return respond(id,{tools:feedTools});
 if(method!=="tools/call")return error(id,-32601,"Method not found");
 if(!ownerAuthorized(request,env))return respond(id,{isError:true,content:[{type:"text",text:"Owner authorization required."}]});
 try{
  let result;
  if(params?.name==="siat_status")result=await siatStatus(env);
  else if(params?.name==="submit_siat_snapshot")result=await acceptSiat(env,params.arguments?.snapshot_base64);
  else if(params?.name==="feed_status")result=await readFeedStatus(env);
  else if(params?.name==="submit_cbu_snapshot")result=await acceptExternalSnapshot(env,params.arguments?.snapshot_base64);
  else throw Error("Unknown tool");
  return respond(id,{content:[{type:"text",text:JSON.stringify(result)}]});
 }catch(e){return respond(id,{isError:true,content:[{type:"text",text:String(e.message||e).slice(0,180)}]})}
}
