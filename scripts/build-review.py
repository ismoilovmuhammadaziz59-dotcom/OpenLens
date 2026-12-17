from pathlib import Path
import zipfile,re
p=Path('research/review')
html=Path('web/review.html').read_text().replace('<link rel="stylesheet" href="review.css">','<style>'+Path('web/review.css').read_text()+'</style>')
js=Path('web/review.js').read_text().split("fetch('review-results.json')")[0]+'show('+(p/'results.json').read_text()+');'
html=html.replace('<script src="review.js"></script>','<script>'+js+'</script>')
html=re.sub('<header>.*?</header>','<header>OpenLens · Offline research review</header>',html)
html=re.sub('<div class="actions">.*?</div>','<div class="actions"><button id="print">Print study</button></div>',html)
html=html.replace('<a href="research-hub.html#pilot">Open voluntary pilot</a>','See REVIEW-FORM.txt for the voluntary review questions.')
html=re.sub('<p><a href="research-hub.html">.*?</p>','<p>See README.txt and the source URLs in study-input.csv.</p>',html)
(p/'review.html').write_text(html)
with zipfile.ZipFile('research/OpenLens-Review.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in sorted(p.iterdir()):z.write(f,f.name)
