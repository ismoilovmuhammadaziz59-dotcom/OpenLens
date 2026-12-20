// Build the Vercel-hosted public frontend without bundling private datasets or credentials.
import { cpSync, readFileSync, writeFileSync, rmSync, appendFileSync } from "node:fs";
const out = "vercel-dist";
const origin = "https://openlens-civic-data.devotedimpala64.chatgpt.site";
rmSync(out,{recursive:true,force:true});
cpSync("web",out,{recursive:true});
function patch(name, transform) {
  const path=out+"/"+name;
  writeFileSync(path,transform(readFileSync(path,"utf8")));
}
patch("index.html",s=>s.replaceAll("__ARCHIVE_COUNT__","5052"));
patch("research-hub.html",s=>{
  if(!s.includes('<form id="feedback"')) throw Error("Pilot markup changed; review before deployment");
  return s.replace('<form id="feedback"','<p><a href="'+origin+'/research-hub.html#pilot">Submit feedback on the original OpenLens site (sign-in) · Asl saytda fikr yuborish · Оставить отзыв на основном сайте</a></p><form hidden id="feedback"');
});
appendFileSync(out+"/research-hub.css","\n#feedback[hidden]{display:none!important}\n");
patch("about.html",s=>s.replace("</main>",'<p class="quality-panel">This public frontend is hosted on Vercel; live data and research services are supplied by the <a href="'+origin+'">original OpenLens platform</a>.</p></main>'));
console.log("Built Vercel frontend; API and research downloads use the existing public OpenLens backend.");

if (process.env.VERCEL_ENV === "preview") {
  cpSync("data/budget-2025.json", out+"/budget-2025.json");
  patch("intelligence.html",s=>{
    if(!s.includes("<body")) throw Error("Missing budget preview entry point");
    return s.replace("<body",'<body data-budget-preview="true"');
  });
}
