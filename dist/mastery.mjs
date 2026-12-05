// Each weapon has its own small technique tree (style, combo, special), paid with that weapon's mastery points:
// 1 per song played with it, 2 with an A or S. No coins: the tree takes nothing from the dojo.
// Style widens the timing window, combo saves a combo from a miss, special adds a little pay on what the weapon does best.
export const WEAPON_IDS=['fists','gloves','nunchaku','staff','bokken'];
export const BRANCHES=['style','combo','special'];
export const MAX_LEVEL=3;
export const nodeCost=level=>level+1;// 1, 2 then 3 points: 6 a branch, 18 a weapon
const spent=level=>level*(level+1)/2;
export const SPECIAL_PAY=.05;// per level, so +15 % at most, and only on the weapon's specialty
export const STYLE_MS=[6,4];// per level: the perfect and good windows widen by this many ms (before the dense-note cap)
export const TREE={
  fists:{style:'Garde',combo:'Souffle',special:'Une-deux',does:'les coups d’un combo de 8 ou plus'},
  gloves:{style:'Allonge',combo:'Endurance',special:'Butin lourd',does:'les sacs brisés'},
  nunchaku:{style:'Fouet',combo:'Moulinet',special:'Rafale',does:'les coups des rafales'},
  staff:{style:'Portée',combo:'Ancrage',special:'Balayage',does:'les balayages'},
  bokken:{style:'Kamae',combo:'Zanshin',special:'Coupe nette',does:'les parfaits'},
};
export const BRANCH_INFO={
  style:{label:'Style',text:level=>`Timing plus large : +${STYLE_MS[0]*level} ms pour un parfait, +${STYLE_MS[1]*level} ms pour un bien.`},
  combo:{label:'Combo',text:level=>`${level} raté${level>1?'s':''} par morceau ne casse${level>1?'nt':''} pas un combo de 8 ou plus.`},
  special:{label:'Spéciale',text:(level,weapon)=>`+${Math.round(SPECIAL_PAY*level*100)} % de pièces sur ${TREE[weapon].does}.`},
};
export function treeLevel(s,weapon,branch){return s.mastery?.[weapon]?.[branch]||0;}
export function masteryPoints(s,weapon){const m=s.mastery?.[weapon];return m?m.xp-BRANCHES.reduce((n,b)=>n+spent(m[b]||0),0):0;}
/** Points for a song played with this weapon (a played song: not on Auto, 20 strikes at least). */
export function gainMastery(s,weapon,grade){
  if(!WEAPON_IDS.includes(weapon))return 0;
  const n=grade==='A'||grade==='S'?2:1;(s.mastery[weapon]??={xp:0}).xp+=n;return n;
}
export function buyNode(s,weapon,branch){
  const level=treeLevel(s,weapon,branch);
  if(!BRANCHES.includes(branch)||level>=MAX_LEVEL||masteryPoints(s,weapon)<nodeCost(level))return false;
  s.mastery[weapon][branch]=level+1;return true;
}
/** Pay multiplier of the special branch for one strike (or, with bag, for a broken bag). */
export function specialBonus(s,weapon,{event=null,grade='',combo=0,bag=false}={}){
  const level=treeLevel(s,weapon,'special');if(!level)return 1;
  const hit=bag?weapon==='gloves':weapon==='fists'?combo>=8:weapon==='nunchaku'?(event?.weight??1)<1:weapon==='staff'?Boolean(event?.sweep):weapon==='bokken'&&grade==='perfect';
  return hit?1+SPECIAL_PAY*level:1;
}
/** Mastery from a save (saves can be imported): known weapons, whole numbers, never more spent than earned. */
export function restoreMastery(raw){
  const out={};if(!raw||typeof raw!=='object')return out;
  for(const weapon of WEAPON_IDS){const m=raw[weapon];if(!m||!Number.isInteger(m.xp)||m.xp<0)continue;
    const node={xp:Math.min(1e6,m.xp)};
    for(const b of BRANCHES){let level=Number.isInteger(m[b])?Math.max(0,Math.min(MAX_LEVEL,m[b])):0;node[b]=level;while(level>0&&masteryPoints({mastery:{[weapon]:node}},weapon)<0)node[b]=--level;}
    out[weapon]=node;}
  return out;
}
