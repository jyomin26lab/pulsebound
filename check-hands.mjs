import assert from 'node:assert/strict';
import fs from 'node:fs';
import { assignHands, styleNotes, HAND_KEYS, DOUBLE_MS, KINDS, ROUTES } from './dist/hands.mjs';
import { createSongChart } from './dist/song-chart.mjs';

// Deux mains : chaque note dit quel poing frappe (gauche, droite ou les deux) ; les montées lancent des jarres.
const chart=(id,density='standard')=>assignHands(createSongChart({id,builtin:true,bpm:112,duration:200,chart:{source:'grid',bpm:112,offset:0}},{density}).events);
for(const id of ['neon','chrome','after'])for(const density of ['relaxed','standard','intense']){
  const notes=chart(id,density),name=id+' '+density+' : ',count=side=>notes.filter(n=>n.side===side).length;
  assert.ok(notes.every(n=>['L','R','B'].includes(n.side)),name+'chaque note a sa main');
  assert.ok(notes.every(n=>n.side!=='B'||!n.hold&&!n.thrown),name+'ni tenue ni jarre à deux mains');
  const doubles=notes.flatMap((n,i)=>n.side==='B'?[i]:[]);
  assert.ok(doubles.length>0&&doubles.every((d,k)=>!k||d-doubles[k-1]>=6),name+'des doubles, espacés');
  assert.ok(Math.abs(count('L')-count('R'))<notes.length*.15,name+'mains équilibrées');
  assert.ok(notes.some(n=>n.thrown)&&notes.every(n=>n.thrown===(n.section==='montée')),name+'jarres pendant les montées');
  assert.ok(notes.every(n=>n.fever===(n.section==='refrain')&&(n.phase==='boss')===(n.section==='final')),name+'fièvre aux refrains, l’Ombre au final');
  assert.ok(notes.some(n=>n.attack)&&notes.every(n=>!n.attack||n.phase==='boss'&&n.side!=='B'&&!n.hold),name+'les attaques de l’Ombre, au final, d’une main');
}
assert.equal(JSON.stringify(chart('neon')),JSON.stringify(chart('neon')),'Même morceau, mêmes mains');
const imported=assignHands(Array.from({length:128},(_,i)=>({time:i*.4})));
assert.equal(imported.filter(n=>n.thrown).length,16,'Morceau importé : 16 jarres par bloc de 64, sauf dans le final');
assert.equal(imported.filter(n=>n.fever).length,16,'Morceau importé : 16 notes de fièvre par bloc de 64, sauf dans le final');
assert.ok(imported.slice(-32).every(n=>n.phase==='boss')&&imported.filter(n=>n.attack).length===8,'Morceau importé : l’Ombre sur les 32 dernières notes, une attaque sur 4');
assert.deepEqual([HAND_KEYS.KeyD,HAND_KEYS.KeyF,HAND_KEYS.KeyJ,HAND_KEYS.KeyK],['L','L','R','R']);
assert.ok('Space' in HAND_KEYS&&HAND_KEYS.Space===null,'Espace : la main que la note demande');
assert.ok(DOUBLE_MS>=100&&DOUBLE_MS<=200);
// Chaque arme joue le morceau à sa façon, pour la même paie : la somme des poids = les notes écrites ; les dégâts (espacement + tenues) à ±12 %.
const written=id=>createSongChart({id,builtin:true,bpm:112,duration:200,chart:{source:'grid',bpm:112,offset:0}},{density:'standard'}).events;
const value=notes=>notes.reduce((sum,n,i)=>{const p=notes[i-1],q=notes[i+1],gap=Math.max(.12,Math.min(1.5,p&&q?(q.time-p.time)/2:q?q.time-n.time:p?n.time-p.time:.536));
  return [sum[0]+(n.weight??1),sum[1]+2.7*gap/(60/112)+(n.hold?Math.floor(n.hold/.18)*.56*(n.sweep?.5:1):0)];},[0,0]);
for(const id of ['neon','chrome','after']){
  const fists=written(id),[coins,damage]=value(fists),count=w=>styleNotes(written(id),w).length;
  assert.equal(styleNotes(fists,'fists'),fists,'Poings : le morceau tel quel');
  for(const weapon of ['gloves','nunchaku','staff','bokken']){
    const notes=assignHands(styleNotes(written(id),weapon)),[c,d]=value(notes);
    assert.ok(Math.abs(c-coins)<1e-6,id+' '+weapon+' : même paie en pièces');
    assert.ok(Math.abs(d/damage-1)<.12,id+' '+weapon+' : dégâts à ±12 % ('+Math.round(d/damage*100)+' %)');
    assert.ok(notes.every((n,i)=>n.index===i&&(!i||n.time>notes[i-1].time)),id+' '+weapon+' : notes en ordre');
  }
  assert.ok(count('bokken')<count('gloves')&&count('gloves')<fists.length&&fists.length<count('nunchaku'),id+' : bokken < gants < poings < nunchaku');
  assert.ok(styleNotes(written(id),'staff').filter(n=>n.sweep).length>fists.length/4,id+' : le bâton balaie');
  const rolls=assignHands(styleNotes(written(id),'nunchaku'));
  assert.ok(rolls.every((n,i)=>!n.roll||n.side!==rolls[i-1].side&&n.side!=='B'),id+' : une rafale alterne les poings');
}
// The map's kinds change how a song plays, never what it pays: same notes, same chorus fever.
const raw=id=>createSongChart({id,builtin:true,bpm:112,duration:200,chart:{source:'grid',bpm:112,offset:0}},{density:'standard'}).events;
assert.deepEqual(ROUTES.map(r=>r.id),['bag','jars','foe']);
for(const id of ['neon','chrome','after']){
  const same=notes=>JSON.stringify(notes.map(n=>[n.time,n.weight??1,n.hold??0,n.fever])),mix=same(assignHands(raw(id)));
  for(const kind of Object.keys(KINDS)){
    const notes=assignHands(raw(id),kind),name=id+' '+kind+' : ',where=p=>new Set(notes.filter(n=>n.phase===p).map(n=>n.section));
    assert.equal(same(notes),mix,name+'mêmes notes et même fièvre');
    assert.deepEqual([...where('jars')].sort(),Object.keys(KINDS[kind]).filter(s=>KINDS[kind][s]==='jars').sort(),name+'jarres là où le type les met');
    assert.deepEqual([...where('boss')].sort(),Object.keys(KINDS[kind]).filter(s=>KINDS[kind][s]==='boss').sort(),name+'l’Ombre là où le type la met');
    assert.ok(notes.every(n=>n.thrown===(n.phase==='jars')&&(!n.attack||n.phase==='boss')),name+'jarres et attaques suivent les phases');
  }
}
const app=fs.readFileSync(new URL('./dist/app.mjs',import.meta.url),'utf8'),stage=fs.readFileSync(new URL('./dist/fps-stage.mjs',import.meta.url),'utf8');
assert.match(app,/assignHands\(rhythm\.events\)/,'Le jeu donne une main à chaque note');
assert.match(app,/MAUVAISE MAIN/,'La mauvaise main gâche la note');
assert.match(stage,/posJars\(/,'Les jarres volent dans la scène 3D');
assert.match(app,/styleNotes\(rhythm\.events,/,'Les notes suivent l’arme');
assert.match(app,/coinsEarned=strikeCoins\(state\)\*\(judgment\.event\?\.weight\?\?1\)\*fever\*specialBonus\([^;]*\);addCoins\(state,coinsEarned\);/,'Une note paie les notes qu’elle remplace, double en fièvre (et l’appel n’est pas dans un commentaire)');
assert.match(app,/if\(pay>1\)addCoins\(/,'Un sac brisé en fièvre paie double');
assert.match(stage,/posFoe\(/,'L’Ombre se bat dans la scène 3D');
assert.match(app,/'PARADE !'/,'Une attaque parée de la bonne main');
assert.match(app,/feedback\('ENCAISSÉ'/,'Une attaque non parée touche');
assert.match(app,/assignHands\(styleNotes\([^)]*\),songKind\)/,'Le type choisi sur la carte règle les phases');
assert.match(app,/judgePlayable\(rhythm,[^;]*,styleFocus\(\),lastExpired,resolved\)/,'La technique de style élargit la fenêtre de frappe');
assert.match(app,/windows\(expired,styleFocus\(\)\)\.good/,'… et la note expire avec la même fenêtre');
console.log('Deux mains, cinq styles d’armes (même paie), fièvre ×2 aux refrains et l’Ombre au final, sur 3 morceaux.');
