// Build the Vercel-hosted public frontend without bundling private datasets or credentials.
import { cpSync, readFileSync, writeFileSync, rmSync } from "node:fs";
const out = "vercel-dist";
const origin = "https://openlens-civic-data.devotedimpala64.chatgpt.site";
rmSync(out,{recursive:true,force:true});
cpSync("web",out,{recursive:true});
function patch(name, transform) {
  const path=out+"/"+name;
  writeFileSync(path,transform(readFileSync(path,"utf8")));
}
patch("index.html",s=>s.replaceAll("__ARCHIVE_COUNT__","5052"));
patch("about.html",s=>s.replace("</main>",'<p class="quality-panel">This public frontend is hosted on Vercel; live data and research services are supplied by the <a href="'+origin+'">original OpenLens platform</a>.</p></main>'));
console.log("Built Vercel frontend; API and research downloads use the existing public OpenLens backend.");
