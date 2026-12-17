const ORIGIN = "https://openlens-civic-data.devotedimpala64.chatgpt.site";
const ROUTES = new Set(["records","intelligence","reports","diversity","sqb","validation","trends","relationships","search","archive/status","archive/export","archive","evidence","bank-disclosures","risk-study","external-context","cbu-feed","quality","model-study","cases","pilot/status"]);
const MAX_BYTES=4*1024*1024;
const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
function fail(status,error){return Response.json({error},{status,headers})}
function valid(route,value){
  if(!value||typeof value!=="object"||Array.isArray(value)||value.error)return false;
  if(["records","intelligence","diversity","sqb","cases","archive/export","cbu-feed"].includes(route))return Array.isArray(value.records);
  if(route==="reports")return Array.isArray(value.reports);
  if(route==="search")return Array.isArray(value.rows)&&Number.isFinite(value.totalIndexed);
  return true;
}
async function readLimited(body){
  if(!body)throw Error("No response");const reader=body.getReader(), chunks=[];let length=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX_BYTES)throw Error("Response too large");chunks.push(value)}}
  finally{await reader.cancel().catch(()=>{})}
  return Buffer.concat(chunks,length);
}
export function makeHandler({fetcher=fetch,fallback=null,timeoutMs=4500}={}){
  return async function GET(request){
    const url=new URL(request.url);
    const route=url.searchParams.get("route")||url.pathname.replace(/^\/api\//,"");
    if(!ROUTES.has(route))return fail(404,"Unknown public dataset");
    url.searchParams.delete("route");
    // Only allow expected public search filters and no user-provided destinations.
    const upstream=new URL("/api/"+route,ORIGIN);
    for(const key of ["q","kind","year","page","dataset","role","period","name"]) if(url.searchParams.has(key))upstream.searchParams.set(key,url.searchParams.get(key).slice(0,500));
    // No visitor cookies, authorization, credentials, or account headers are forwarded.
    try{
      const result=await fetcher(upstream,{redirect:"error",signal:AbortSignal.timeout(timeoutMs),headers:{Accept:"application/json"},cache:"no-store"});
      if(result.status!==200||!result.headers.get("content-type")?.includes("application/json"))throw Error("Invalid upstream response");
      const bytes=await readLimited(result.body), data=JSON.parse(bytes.toString("utf8"));
      if(!valid(route,data))throw Error("Invalid public data");
      return new Response(bytes,{status:200,headers:{...headers,"X-OpenLens-Data-Mode":"live-upstream"}});
    }catch{
      if(fallback){try{const response=await fallback.fetch(new Request(upstream,{method:"GET"}),{});if(response.ok){const bytes=await readLimited(response.body);const data=JSON.parse(bytes.toString("utf8"));if(valid(route,data))return new Response(bytes,{status:200,headers:{...headers,"X-OpenLens-Data-Mode":"reviewed-snapshot"}})}}catch{}}
      return fail(503,"The public data service is temporarily unavailable. Retry shortly.");
    }
  };
}
export const GET=makeHandler();
