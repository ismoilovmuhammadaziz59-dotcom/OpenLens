"""Generate optional dark-only sheets from the original OpenLens styles.
Original stylesheets remain untouched; all layout and responsive rules are retained.
"""
import re, colorsys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
web=root/'web'
variables={'--ink':'#e6edf7','--muted':'#a4b4ca','--teal':'#70d2ff','--pale':'#20364e','--line':'#2b3c54','--bg':'#090e1a','--amber':'#f2be76','--sidebar':'#10192b'}
color=re.compile(r'#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\bwhite\b|\bblack\b')
def convert(m,prop,selector):
 v=m[0].lower()
 if v=='white':r,g,b=1,1,1
 elif v=='black':r,g,b=0,0,0
 else:
  raw=v[1:]
  if len(raw)==8:return v # preserve translucent shadows/overlays
  if len(raw)==3:raw=''.join(c*2 for c in raw)
  r,g,b=(int(raw[i:i+2],16)/255 for i in (0,2,4))
 h,l,s=colorsys.rgb_to_hls(r,g,b)
 hue=h*360
 accent=s>.28 and l>.20
 warm=s>.20 and (hue<70 or hue>340)
 violet=s>.18 and 240<hue<320
 green=s>.20 and 75<hue<160
 is_text=prop in ('color','fill','stroke','text-decoration-color','caret-color')
 if prop in ('box-shadow','text-shadow'):return '#00000045'
 if 'border' in prop or prop in ('outline','outline-color'):
  if l>.73:return '#2b3c54'
  if accent:return '#9b82e4' if violet else '#b98b51' if warm else '#4b9ac4'
  return '#354761'
 if is_text:
  if l>.8:return '#eaf2ff' 
  if warm:return '#f2c17d' if hue>12 and hue<70 else '#fca5a5'
  if violet:return '#c4b5fd'
  if green:return '#82dcb4'
  if accent and (155<=hue<=240) and l<.58:return '#70d2ff'
  return '#e6edf7' if l<.31 else '#a8bad0' if l<.70 else '#c5d4e6'
 if prop.startswith('background') or prop in ('accent-color',):
  if l>=.92:return '#151e30' if s<.14 or v in ('white','#fff','#ffffff') else '#1a2a3e'
  if l>.74:return '#2e2534' if warm else '#222d45' if violet else '#20354d'
  if l<.24:return '#10192b' if not accent else '#142b45'
  if accent:
   return '#865a25' if warm else '#6956af' if violet else '#1d705a' if green else '#215f91'
  return '#354962'
 return v
decl=re.compile(r'(?<=[{;])\s*([\w-]+)\s*:\s*([^;{}]+)')
def transform(s):
 def rule(m):
  prop,value=m[1],m[2]
  if prop in variables:return prop+':'+variables[prop]
  if prop not in ('color','fill','stroke','accent-color','outline','outline-color','box-shadow','text-shadow','text-decoration-color','caret-color') and not prop.startswith(('background','border')):return m[0]
  if prop.startswith('background'):value=value.replace('var(--teal)','#156189')
  return prop+':'+color.sub(lambda n:convert(n,prop,''),value)
 return decl.sub(rule,s)
extra='''
/* Modern Data Science visual accents */
html[data-theme="dark"]{color-scheme:dark;--ink:#e6edf7;--muted:#a4b4ca;--teal:#70d2ff;--pale:#20364e;--line:#2b3c54;--bg:#090e1a;--amber:#f2be76;--sidebar:#10192b}
html[data-theme="dark"] body{background:#090e1a;color:#e6edf7}
html[data-theme="dark"] .sidebar{background:linear-gradient(170deg,#152238,#0c1424 75%);border-right:1px solid #26364d}
html[data-theme="dark"] .mark,html[data-theme="dark"] .mark span{border-color:#38bdf8}
html[data-theme="dark"] .mark:after,html[data-theme="dark"] .mark span{background:#38bdf8}
html[data-theme="dark"] .sidebar .nav.active{background:#203b58;color:#f0f7ff;box-shadow:inset 3px 0 #38bdf8}
html[data-theme="dark"] .command-hero{background:linear-gradient(125deg,#15243c,#172f50 70%,#273154);border:1px solid #385379}
html[data-theme="dark"] .command-hero h1{color:#f8fafc}
html[data-theme="dark"] .command-metric{background:linear-gradient(145deg,#172339,#151e30);border-color:#2b3b53}
html[data-theme="dark"] .command-metric strong,html[data-theme="dark"] .metric-value,html[data-theme="dark"] .quality-value{color:#79d5ff}
html[data-theme="dark"] .command-metric:before{background:#38bdf8}
html[data-theme="dark"] .command-metric.blue:before{background:#60a5fa}
html[data-theme="dark"] .command-metric.violet:before{background:#a78bfa}
html[data-theme="dark"] .command-metric.gold:before{background:#e7b66a}
html[data-theme="dark"] .coverage-fill,html[data-theme="dark"] .q-bar,html[data-theme="dark"] .int-fill,html[data-theme="dark"] .ready-progress div{background:linear-gradient(90deg,#2589ce,#60a5fa)}
html[data-theme="dark"] .bench-fill.actual{background:#d9a75b}html[data-theme="dark"] .bench-fill:not(.actual){background:#a78bfa}
html[data-theme="dark"] .coverage-track,html[data-theme="dark"] .bench-track,html[data-theme="dark"] .int-track,html[data-theme="dark"] .ready-progress{background:#26344b}
html[data-theme="dark"] .toggle.active,html[data-theme="dark"] .secondary.lang-on,html[data-theme="dark"] .quality-langs .active{background:#25476d;color:#e4f5ff;border-color:#4c8cba}
html[data-theme="dark"] a:focus-visible,html[data-theme="dark"] button:focus-visible,html[data-theme="dark"] input:focus-visible,html[data-theme="dark"] select:focus-visible{outline:2px solid #82d4ff;outline-offset:3px}
html[data-theme="dark"] ::selection{background:#395e93;color:#fff}
html[data-theme="dark"] input,html[data-theme="dark"] select,html[data-theme="dark"] textarea{color-scheme:dark}
@media(max-width:680px){html[data-theme="dark"] .sidebar .nav.active{box-shadow:inset 0 -3px #38bdf8}}
'''
for f in sorted(web.glob('*.html')):
 s=f.read_text()
 sheets=re.findall(r'<link rel="stylesheet" href="([^"]+\.css)">',s)
 sheets=[x for x in sheets if not x.startswith('modern-') and x!='theme-toggle.css']
 if not sheets:raise RuntimeError(f)
 name='modern-'+f.stem+'.css'
 dark='\n'.join('/* '+x+' */\n'+transform((web/x).read_text()) for x in sheets)+extra
 (web/name).write_text(dark)
 if 'id="modernTheme"' not in s:
  s=s.replace('</head>','<link id="modernTheme" rel="stylesheet" href="'+name+'"></head>',1)
  s=s.replace('<html lang="en">','<html lang="en" data-theme="dark">')
  f.write_text(s)
