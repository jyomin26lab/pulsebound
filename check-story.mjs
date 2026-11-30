import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PEOPLE,SCENES} from './dist/story-data.mjs';
import {MASTERS} from './dist/masters.mjs';
import {freshState,restoreState} from './dist/core.mjs';

const word=/^[a-z0-9-]{1,24}$/;// the save keeps only these (restoreState)
const html=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8');
for(const id of ['story','story-name','story-title','story-text','story-said','story-choices','story-next','story-card','story-skip'])assert.ok(html.includes('id="'+id+'"'),'Fenêtre d’histoire : #'+id);
// Act I: the opening, masters 1 to 4 before and after, dojos 2 to 4.
for(const id of ['opening','before-1','after-1','before-2','after-2','before-3','after-3','before-4','after-4','dojo-2','dojo-3','dojo-4'])assert.ok(SCENES[id]?.length,'Scène '+id);
for(const [id,person]of Object.entries(PEOPLE)){assert.ok(person.name||MASTERS[person.master-1],'Personnage '+id);}

// Every line under every mix of choices: text present, short enough for the box, speaker known, flags the save can keep.
const flagValues={nova:['loyal','angry',undefined]};for(const id of ['bitume','rouille','tempo','neon'])flagValues[id]=['respect','rival',undefined];
const mixes=Object.entries(flagValues).reduce((all,[key,values])=>all.flatMap(flags=>values.map(value=>value===undefined?flags:{...flags,[key]:value})),[{}]);
let lines=0;const longest=[0,''];
function walk(scene,steps,S){
  for(const step of steps){
    const kinds=['n','t','c','chap'].filter(key=>key in step);
    assert.ok(kinds.length===1||kinds.length===0&&step.set,scene+' : une étape fait une seule chose');
    if(step.req){assert.equal(typeof step.req,'function');if(!step.req(S))continue;}
    for(const [k,v]of Object.entries(step.set||{}))assert.ok(word.test(k)&&word.test(v),scene+' : drapeau '+k);
    if(step.chap){assert.ok(step.chap.length===2&&step.chap.every(s=>typeof s==='string'&&s));continue;}
    if('n' in step||'t' in step){
      if('t' in step)assert.ok(PEOPLE[step.s],scene+' : qui parle ? '+step.s);else assert.ok(!step.s,scene+' : la narration n’a pas de voix');
      const text=typeof (step.n??step.t)==='function'?(step.n??step.t)(S):step.n??step.t;
      assert.ok(typeof text==='string'&&text.trim()&&!/undefined|NaN/.test(text),scene+' : réplique vide ou cassée');
      assert.ok(text.length<=170,scene+' : réplique trop longue pour la boîte ('+text.length+') : '+text);
      lines++;if(text.length>longest[0])longest.splice(0,2,text.length,text);continue;
    }
    if(step.c){
      const shown=step.c.filter(option=>!option.req||option.req(S));
      assert.ok(shown.length>=2&&shown.length<=4,scene+' : 2 à 4 réponses');
      for(const option of shown){assert.ok(typeof option.t==='string'&&option.t.length<=90,scene+' : réponse '+option.t);
        for(const [k,v]of Object.entries(option.set||{}))assert.ok(word.test(k)&&word.test(v),scene+' : drapeau '+k);
        walk(scene,option.then||[],{...S,flags:{...S.flags,...option.set}});}
    }
  }
}
for(const [id,steps]of Object.entries(SCENES)){assert.ok(word.test(id),'Identifiant de scène '+id);for(const flags of mixes)walk(id,steps,{flags,seen:[]});}
// A scene whose last step is a choice would end on buttons with nothing after them.
for(const [id,steps]of Object.entries(SCENES))assert.ok(!steps.at(-1).c,id+' finit sur une réplique');

// The save: a fresh game has no story; restore keeps known words only and drops the rest.
assert.deepEqual(freshState().story,{seen:[],flags:{}});
const raw={...freshState(),story:{seen:['opening','after-1','opening','<img>',42],flags:{nova:'angry',bitume:'respect',__proto__x:'a',neon:'<b>',tempo:7}}};
const back=restoreState(JSON.parse(JSON.stringify(raw)));
assert.deepEqual(back.story.seen,['opening','after-1']);assert.deepEqual(back.story.flags,{nova:'angry',bitume:'respect'});
assert.deepEqual(restoreState({...freshState(),story:'oops'}).story,{seen:[],flags:{}});
console.log('Histoire :',Object.keys(SCENES).length,'scènes,',mixes.length,'combinaisons de choix,',lines,'répliques lues ; la plus longue fait',longest[0],'signes ; sauvegarde validée.');
