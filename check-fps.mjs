import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WEAPONS, weaponOpen } from './dist/fps.mjs';

// Vue subjective : armes cosmétiques débloquées par la meilleure série, repli 2D, menu pause et menu 3D.
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
assert.deepEqual(WEAPONS.map(w=>w.id),['fists','gloves','nunchaku','staff','bokken']);
assert.deepEqual(WEAPONS.map(w=>w.stage),[1,5,10,15,20],'Une arme tous les 5 combats');
assert.ok(WEAPONS.every(w=>w.name&&w.line),'Chaque arme a un nom et une phrase');
assert.equal(WEAPONS.filter(w=>weaponOpen(w,{})).length,1,'Nouvelle sauvegarde : poings seulement');
assert.equal(WEAPONS.filter(w=>weaponOpen(w,{highestStage:12})).length,3);
const fps=read('./dist/fps.mjs'),stage=read('./dist/fps-stage.mjs'),app=read('./dist/app.mjs'),html=read('./dist/index.html');
assert.match(fps,/static webgl=false/,'Pas de 2e contexte WebGL sous la vue subjective');
assert.match(fps,/import\('\.\/fps-stage\.mjs'\)\.then\([^\n]*\s*\.catch\(/,'La vue subjective charge à part et garde le dessin 2D si elle échoue');
assert.match(stage,/webglcontextlost[^\n]*scene\.fps=null/,'Contexte perdu : retour au dessin 2D');
assert.match(stage,/export class FpsStage/);
assert.doesNotMatch(stage,/Math\.random/,'Effets déterministes (RNG à graine)');
assert.doesNotMatch(read('./dist/core.mjs'),/weapon/i,'Les armes ne touchent pas l’économie');
assert.match(app,/settings\.weapon/,'L’arme choisie est un réglage, pas une donnée de sauvegarde');
for(const id of ['pause-menu','game-pause','menu-canvas','weapon-name','weapon-prev','weapon-next','end-shop','end-weapon'])assert.match(html,new RegExp(`id="${id}"`),'#'+id);
for(const value of ['resume','restart','options','quit'])assert.match(html,new RegExp(`value="${value}"`),'Pause : '+value);
console.log('Vue subjective : '+WEAPONS.length+' armes cosmétiques, repli 2D, pause et menu 3D en place.');
