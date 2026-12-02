from pathlib import Path
from base64 import b64encode
w=Path(__file__).parent
faces='\n'.join("@font-face{font-family:"+p.stem+";src:url(data:font/ttf;base64,"+b64encode(p.read_bytes()).decode()+") format('truetype');font-display:block}" for p in sorted((w/'fonts').glob('*.ttf')))
vendor=w/'engine'/'node_modules'
scripts=[vendor/'opentype.js/dist/opentype.min.js',vendor/'clipper-lib/clipper.js',vendor/'earcut/dist/earcut.min.js',vendor.parent/'three.bundle.js']
scripts.extend(w/name for name in ['render.js','matcap.js','materials.js','geometry.js','triangulation.js','sculpt.js','shapes.js','surface.js','gl.js','fx.js','styles.js','ui.js','agent.js'])
sample=(w/'examples'/'crystal-rush.typeforge').read_text()
code='const crystalRushProject='+sample+';\n'+'\n;\n'.join(p.read_text() for p in scripts)
(w.parent/'outputs'/'Crystal Rush.typeforge').write_text(sample)
html=(w/'index.tmpl').read_text().replace('__FONTS__',faces).replace('__APP__',code)
license_files=list(sorted((w/'licenses').glob('*.txt')))+[vendor/'opentype.js/LICENSE',vendor/'earcut/LICENSE',vendor/'tiny-inflate/LICENSE',vendor/'three/LICENSE',vendor/'string.prototype.codepointat/LICENSE-MIT.txt']
licenses='\n\n'.join(str(p.parent.name if p.name=="LICENSE" else p.stem)+'\n'+p.read_text() for p in license_files)
html=html.replace('</head>', '<script type="text/plain" id="licenses">'+licenses+'</script></head>')
(w.parent/'outputs'/'Typeforge.html').write_text(html)
