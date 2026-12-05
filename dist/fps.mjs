// First-person play: the player's own arms and weapon on the bag. The 3D stage loads on demand; without WebGL the
// third-person 2D drawing of DojoScene stays as the fallback, with the same calls from app.mjs.
import { DojoScene, heatOf, comboTier } from './scene.mjs';

// Each weapon plays the song its own way (hands.mjs styleNotes) and a well-played song pays about the same with every one;
// each opens at a dojo reached once (highestStage).
export const WEAPONS=[
  {id:'fists',name:'Poings bandés',stage:1,line:'Le morceau tel qu’il est écrit.'},
  {id:'gloves',name:'Gants de boxe',stage:5,line:'Une note par temps au plus, chacune plus lourde.'},
  {id:'nunchaku',name:'Nunchaku',stage:10,line:'Des rafales de 2 ou 3 coups rapides, mains alternées.'},
  {id:'staff',name:'Bâton',stage:15,line:'Des balayages : tiens la note par-dessus les suivantes.'},
  {id:'bokken',name:'Bokken',stage:20,line:'Une grande coupe tous les deux temps, qui vaut les notes sautées.'}
];
export const weaponOpen=(weapon,state)=>(state.highestStage||1)>=weapon.stage;

export class FirstPersonScene extends DojoScene{
  static webgl=false;// no third-person 3D stage: this scene brings its own
  constructor(canvas,{menu=false}={}){
    super(canvas);this.weapon='fists';
    import('./fps-stage.mjs').then(({FpsStage})=>{this.fps=new FpsStage(canvas,this,{menu});this.fps.setWeapon(this.weapon);this.resize();})
      .catch(error=>console.warn('Vue subjective indisponible, dessin 2D.',error));
  }
  setWeapon(id){this.weapon=WEAPONS.some(w=>w.id===id)?id:'fists';this.fps?.setWeapon(this.weapon);}
  resize(){super.resize();this.fps?.resize(this.width,this.height,this.mobile);}
  hit(options){if(this.fps)return this.fps.hit(options);return super.hit(options);}
  celebrate(...args){if(this.fps)return this.fps.celebrate(...args);return super.celebrate(...args);}
  ejectBag(...args){if(this.fps)return this.fps.ejectBag(...args);return super.ejectBag(...args);}
  render(now,o={}){
    if(!this.fps)return super.render(now,o);
    this.energy=o.energy??.5;
    // Same fire as the third-person stage: it follows the combo, eased.
    const target=this.intense?heatOf(o.combo||0):0,dt=Math.min(.1,(now-(this.heatAt??now))/1000);this.heatAt=now;
    this.heat+=(target-this.heat)*Math.min(1,dt*(target>this.heat?1.2:3));
    this.fps.render(now,{...o,energy:this.energy,comboLevel:comboTier(o.combo||0),heat:this.heat});
  }
}
