// Build the Vercel-hosted public frontend without bundling private datasets or credentials.
import { cpSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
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
// Apply the new brand consistently without modifying the page content or data logic.
const logoMarkup = '<img class="openlens-wordmark" src="openlens-logo.svg" alt="OpenLens" width="2040" height="515">';
const brandStyles = '<style>.brand.openlens-brand{display:flex;flex-direction:column;align-items:flex-start;gap:6px}.brand.openlens-brand .openlens-wordmark{display:block;width:178px;max-width:100%;height:auto;padding:7px 10px;background:#f4f9ff;border-radius:7px;box-sizing:border-box}.brand.openlens-brand small{margin:0;letter-spacing:1.3px;line-height:1.3}.quality-header .brand.openlens-brand .openlens-wordmark{width:166px}@media(max-width:680px){.brand.openlens-brand .openlens-wordmark{width:156px}.brand.openlens-brand small{display:none}}</style>';
for (const name of readdirSync(out).filter(name => name.endsWith(".html"))) {
  patch(name, html => html.replace(/(<(?:a|div)\b[^>]*class="brand"[^>]*>)(?:<span class="mark"><span><\/span><\/span>)?(?:<div>OpenLens(<small>[^<]*<\/small>)<\/div>|OpenLens)/g, (all, tag, small) => tag.replace('class="brand"','class="brand openlens-brand"') + logoMarkup + (small || "")).replace("</head>", '<link rel="icon" type="image/svg+xml" href="openlens-logo.svg#icon">' + brandStyles + "</head>"));
}
console.log("Built Vercel frontend; API and research downloads use the existing public OpenLens backend.");
