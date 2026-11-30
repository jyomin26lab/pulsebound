// Story scenes, in the format of the visual novel: { n } narration, { s, t } a character's line, { c:[{ t, set, then, req }] } a choice,
// { req } a condition, { set } flags, { chap:[title, sub] } a title card. A text or a condition may be a function of the story (its flags).
// Each scene plays once; the scenes seen and the flags live in the save (state.story).
import { MASTERS } from './masters.mjs';
import { VENUES } from './core.mjs';
import { PEOPLE, SCENES } from './story-data.mjs';

const calm=matchMedia('(prefers-reduced-motion: reduce)');
// Masters wear their colour over Nova's drawing, like in the duel; Sen is only a shadow.
function look(id){
  const person=PEOPLE[id],master=MASTERS[person.master-1];
  if(master)return {name:master.name,title:person.title||VENUES[master.level-1].name,
    filter:`grayscale(1) sepia(1) hue-rotate(${master.color.hue-35}deg) saturate(${1+master.color.sat/18}) brightness(${.45+master.color.light/220}) drop-shadow(-2px 0 0 #fff1c1) drop-shadow(-5px 6px 0 #0a1014)`};
  return {name:person.name,title:person.title,filter:person.shadow?'brightness(0) drop-shadow(0 0 2px #fff1c1) drop-shadow(0 0 18px #ffcc3c66)':''};
}

export function createStory({root,read,save,pause}){
  const $=selector=>root.querySelector(selector);
  const stage=$('.story-stage'),box=$('.story-box'),left=$('.story-actor.left'),right=$('.story-actor.right');
  const name=$('#story-name'),title=$('#story-title'),text=$('#story-text'),said=$('#story-said'),choices=$('#story-choices'),next=$('#story-next'),card=$('#story-card');
  let typing=null,pending=null,skipped=false,queue=Promise.resolve();
  const story=()=>read().story,value=v=>typeof v==='function'?v(story()):v;
  const release=result=>{const done=pending;pending=null;done?.(result);};

  // Typewriter: one span per letter, two letters per tick, so words never jump lines. A tap finishes the line.
  function write(line,done){
    typing?.finish(true);text.textContent=line;
    if(calm.matches){done();return;}
    const letters=[];
    for(const node of [...text.childNodes]){const part=document.createDocumentFragment();for(const ch of node.textContent){const span=document.createElement('span');span.textContent=ch;span.className='story-letter';part.append(span);letters.push(span);}node.replaceWith(part);}
    let i=0;const timer=setInterval(()=>{for(let k=0;k<2&&i<letters.length;k++)letters[i++].classList.add('on');if(i>=letters.length)finish();},28);
    function finish(cancel){clearInterval(timer);for(const span of letters)span.classList.add('on');typing=null;box.classList.remove('typing');if(!cancel)done();}
    box.classList.add('typing');typing={finish};
  }
  function cast(slot,id){const who=look(id);slot.hidden=false;slot.dataset.who=id;slot.querySelector('img').style.filter=who.filter;}

  function say(step,waitAfter){
    const id=step.s,who=id?look(id):null,line=value(step.n??step.t);
    box.classList.toggle('narration',!who);
    name.textContent=who?who.name:'';title.textContent=who?step.title??who.title:'';
    if(id&&id!=='nova'&&right.dataset.who!==id)cast(right,id);
    left.classList.toggle('quiet',id!=='nova');right.classList.toggle('quiet',!id||id==='nova');
    said.textContent=(who?who.name+' : ':'')+line;
    return new Promise(done=>{pending=done;write(line,()=>{if(!waitAfter)release();});});
  }
  function choose(options){
    const shown=options.filter(option=>!option.req||option.req(story()));
    next.hidden=true;
    choices.replaceChildren(...shown.map((option,i)=>{
      const button=document.createElement('button');button.type='button';button.className='story-choice';
      button.append(Object.assign(document.createElement('b'),{textContent:'ABCD'[i]+'.'}),' '+value(option.t));
      button.addEventListener('click',()=>{choices.replaceChildren();next.hidden=false;next.focus({preventScroll:true});release(option);});
      return button;}));
    choices.firstChild?.focus({preventScroll:true});
    return new Promise(done=>{pending=done;});
  }
  async function titleCard([big,small]){
    stage.hidden=true;card.hidden=false;card.querySelector('strong').textContent=big;card.querySelector('span').textContent=small;
    said.textContent=big+'. '+small;card.focus({preventScroll:true});
    const timer=setTimeout(release,2600);await new Promise(done=>{pending=done;});clearTimeout(timer);
    card.hidden=true;stage.hidden=false;next.focus({preventScroll:true});
  }
  async function play(steps){
    for(let i=0;i<steps.length&&!skipped;i++){
      const step=steps[i],flags=story().flags;
      if(step.req&&!step.req(story()))continue;
      if(step.set&&!step.c)Object.assign(flags,step.set);
      if(step.chap){await titleCard(step.chap);continue;}
      if(step.n!=null||step.t!=null){
        const after=steps.slice(i+1).find(next=>!next.req||next.req(story()));
        await say(step,!after?.c);continue;
      }
      if(step.c){const option=await choose(step.c);if(!option)return;if(option.set)Object.assign(flags,option.set);save();if(option.then)await play(option.then);}
    }
  }
  async function run(id){
    if(!SCENES[id]||story().seen.includes(id))return;
    pause();skipped=false;right.hidden=true;delete right.dataset.who;cast(left,'nova');choices.replaceChildren();next.hidden=false;
    root.showModal();next.focus({preventScroll:true});
    await play(SCENES[id]);
    typing?.finish(true);story().seen.push(id);save();root.close();
  }
  function skip(){skipped=true;typing?.finish(true);release(null);}

  // A tap anywhere finishes the line, then moves on; the choices and the skip button answer for themselves.
  root.addEventListener('click',event=>{
    if(event.target.closest('#story-skip,#story-choices'))return;
    if(typing)typing.finish();else if(!choices.childElementCount)release();
  });
  $('#story-skip').addEventListener('click',skip);
  root.addEventListener('cancel',event=>{event.preventDefault();skip();});
  return {
    /** Plays a scene once, after any scene already playing. */
    play:id=>queue=queue.then(()=>run(id)).catch(error=>console.error(error)),
  };
}
