import assert from 'node:assert/strict';
import fs from 'node:fs';

// The Three.js stage: vendored files load without a bundler or import map, and the game keeps its 2D drawing as a fallback.
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const vendor=fs.readdirSync(new URL('./dist/vendor/three/',import.meta.url));
for(const file of ['three.module.min.js','EffectComposer.js','RenderPass.js','UnrealBloomPass.js','ShaderPass.js','OutputPass.js','RoomEnvironment.js','LICENSE'])assert.ok(vendor.includes(file),'Three.js livré : '+file);
for(const file of vendor.filter(f=>f.endsWith('.js'))){
  const imports=[...read('./dist/vendor/three/'+file).matchAll(/from\s*['"]([^'"]+)['"]/g)].map(m=>m[1]);
  assert.ok(imports.every(p=>p.startsWith('./')&&vendor.includes(p.slice(2))),file+' importe un fichier livré à côté : '+imports);
}
assert.match(read('./dist/vendor/three/three.module.min.js'),/const t="169"/,'Three.js r169');
assert.match(read('./dist/vendor/three/LICENSE'),/MIT License/);
const stage=read('./dist/stage3d.mjs');
assert.ok([...stage.matchAll(/^import .* from '([^']+)'/gm)].every(m=>m[1].startsWith('./')),'stage3d.mjs : imports relatifs seulement');
const scene=read('./dist/scene.mjs');
assert.match(scene,/webgl!==false\)import\('\.\/stage3d\.mjs'\)[^\n]*\.catch\(/,'La scène charge la 3D à part et garde son dessin 2D si elle échoue');
assert.match(stage,/webglcontextlost[^\n]*scene\.gl=null/,'Contexte WebGL perdu : retour au dessin 2D');
if(fs.existsSync(new URL('./dist/silence.mjs',import.meta.url)))assert.match(read('./dist/silence.mjs'),/static webgl=false/,'Le prototype garde la 2D');
assert.match(read('./serve.mjs'),/'\.js': 'text\/javascript/,'Le serveur local sert les modules .js');
console.log('Scène 3D : Three.js r169 livré sans import map ('+vendor.length+' fichiers), repli 2D en place.');
