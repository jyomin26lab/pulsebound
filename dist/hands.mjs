// Two hands: each note says which fist strikes it (L, R, or B for both at once), and some passages throw jars to smash.
export const HAND_KEYS={KeyD:'L',KeyF:'L',ArrowLeft:'L',KeyJ:'R',KeyK:'R',ArrowRight:'R',Space:null};// Space: whichever hand the note asks
export const DOUBLE_MS=150;// the second fist of a double must land within this
// Boxing combinations over 8 notes, read in turn: the 1-2, the double jab, and their switches.
const COMBOS=['LRLRLRLR','LLRLLRLR','LRLRRLRL','LRRLLRRL'];
/**
 * Song phases come from the song's sections, read through the kind of song picked on the map: build-ups throw jars,
 * the final brings the Shadow, and every chorus is a fever (strikes and bags pay double) whatever the kind, so all kinds pay the same.
 * Songs without written sections: notes 0-31 of every 64 are a verse, 32-47 a build-up, 48-63 a chorus, the last 32 (of 128 or more) the final.
 */
export const FEVER_PAY=2;
export const KINDS={
  mix:{montée:'jars',final:'boss'},// the full song, as played from the menu
  bag:{},
  jars:{couplet:'jars',montée:'jars'},
  foe:{montée:'jars',refrain:'boss',final:'boss'},
};
/** The map's routes: the next song and how it plays. */
export const ROUTES=[
  {id:'bag',name:'Sac',line:'Le sac, et la fièvre aux refrains.'},
  {id:'jars',name:'Projectiles',line:'Des jarres aussi dans les couplets.'},
  {id:'foe',name:'Adversaire',line:'L’Ombre aux refrains et au final.'},
];
export function partOf(event,index,count){
  if(event.section)return event.section;
  if(count>=128&&index>=count-32)return 'final';
  const k=index%64;return k<32?'couplet':k<48?'montée':'refrain';
}
/**
 * Gives every note its phase, its fever and its hand. Combinations run on through rests; the note after a rest, and the end of every
 * other one, take both fists (6 notes apart at least). In the final, every 4th note is the Shadow's attack, parried by its hand.
 */
export function assignHands(events,kind='mix'){
  let phrase=0,step=0,lastDouble=-9,bossNotes=0;
  events.forEach((event,i)=>{
    const part=partOf(event,i,events.length);event.phase=(KINDS[kind]||KINDS.mix)[part]??null;event.fever=part==='refrain';
    if(event.roll){const p=events[i-1].side;event.thrown=event.attack=false;event.side=p==='L'?'R':'L';return;}// a flurry alternates fists
    const before=i?event.time-events[i-1].time:9,after=events[i+1]?events[i+1].time-event.time:9,rest=i>0&&before>.9;
    if(step===8){phrase++;step=0;}
    event.thrown=event.phase==='jars';
    event.attack=event.phase==='boss'&&bossNotes++%4===3&&!event.hold;
    const roomy=!event.thrown&&!event.attack&&!event.hold&&before>=.25&&after>=.25&&i-lastDouble>=6;
    event.side=roomy&&(rest||step===7&&phrase%2===1)?'B':COMBOS[phrase%COMBOS.length][step];
    if(event.side==='B')lastDouble=i;
    step++;
  });
  return events;
}
/**
 * Each weapon plays the written song its own way. `weight` is how many written notes a note stands for: it multiplies
 * the coins of the strike, so a well-played song pays about the same with every weapon (damage already follows the spacing).
 * Gloves: one note per beat at most (0.5 s). Bokken: one great cut every 0.95 s. Nunchaku: every other note with room after
 * it becomes a flurry of 2 or 3 quick blows. Staff: a note is held across the next ones (a sweep), then one plain strike.
 */
export function styleNotes(events,weapon){
  let out=events;
  if(weapon==='gloves'||weapon==='bokken'){
    const gap=weapon==='gloves'?.5:.95;out=[];
    for(const e of events){const last=out.at(-1);if(last&&e.time-last.time<gap)last.weight++;else out.push({...e,weight:1});}
  }else if(weapon==='nunchaku'){
    out=[];let heads=0;
    events.forEach((e,i)=>{const gap=(events[i+1]?.time??e.time+1)-e.time;
      if(e.hold||gap<.45||heads++%2){out.push(e);return;}
      const n=gap>=.8?3:2,sub=Math.min(.16,gap/(n+1));
      for(let k=0;k<n;k++)out.push({...e,time:e.time+k*sub,weight:1/n,...k?{roll:true}:null});
    });
  }else if(weapon==='staff'){
    out=[];let sweep=false;
    for(let i=0;i<events.length;){const e=events[i];let j=i+1;
      while(j<events.length&&j-i<=3&&events[j].time-e.time<.7)j++;
      const span=events[j]?events[j].time-e.time:0;
      if(!sweep&&!e.hold&&span>=.7&&span<=2.4){out.push({...e,hold:span-.3,sweep:true,weight:j-i});i=j;sweep=true;}
      else{out.push(e);i++;sweep=false;}
    }
  }
  if(out!==events)out.forEach((e,i)=>e.index=i);
  return out;
}
