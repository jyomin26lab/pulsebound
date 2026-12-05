import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WEAPON_IDS, BRANCHES, MAX_LEVEL, nodeCost, treeLevel, masteryPoints, gainMastery, buyNode, specialBonus, restoreMastery, TREE, BRANCH_INFO, SPECIAL_PAY } from './dist/mastery.mjs';
import { freshState, restoreState } from './dist/core.mjs';
import { WEAPONS } from './dist/fps.mjs';

// Arbre par arme, payé en points de maîtrise de l'arme (1 par morceau joué, 2 avec A ou S), jamais en pièces.
assert.deepEqual(WEAPON_IDS,WEAPONS.map(w=>w.id),'Un arbre par arme du jeu');
for(const id of WEAPON_IDS)assert.ok(BRANCHES.every(b=>typeof TREE[id][b]==='string')&&TREE[id].does,id+' : trois branches nommées');
const s=freshState();
assert.deepEqual(s.mastery,{},'Partie neuve : aucune maîtrise');
assert.equal(gainMastery(s,'fists','B'),1);assert.equal(gainMastery(s,'fists','S'),2);assert.equal(gainMastery(s,'fists',null),1);assert.equal(gainMastery(s,'laser','S'),0);
assert.equal(masteryPoints(s,'fists'),4);assert.equal(masteryPoints(s,'gloves'),0,'Les points restent à leur arme');
const coins=s.coins;
assert.ok(buyNode(s,'fists','style')&&buyNode(s,'fists','style'),'Niveaux 1 puis 2 : 1 + 2 points');
assert.equal(masteryPoints(s,'fists'),1);assert.equal(buyNode(s,'fists','style'),false,'Niveau 3 : 3 points, il en manque');
assert.ok(buyNode(s,'fists','combo'));assert.equal(masteryPoints(s,'fists'),0);assert.equal(s.coins,coins,'L’arbre ne coûte aucune pièce');
assert.equal(buyNode(s,'fists','nope'),false);
s.mastery.fists.xp+=20;assert.ok(buyNode(s,'fists','style'));assert.equal(treeLevel(s,'fists','style'),MAX_LEVEL);assert.equal(buyNode(s,'fists','style'),false,'Niveau 3 au plus');
assert.equal([0,1,2].reduce((n,l)=>n+nodeCost(l),0)*BRANCHES.length,18,'18 points pour maîtriser une arme');
// La spéciale : +5 % par niveau, seulement sur ce que l'arme fait de mieux (au plus +15 %).
const lvl=l=>({mastery:Object.fromEntries(WEAPON_IDS.map(w=>[w,{xp:99,style:0,combo:0,special:l}]))});
assert.equal(specialBonus(lvl(0),'fists',{combo:20}),1,'Sans niveau, rien');
assert.equal(specialBonus(lvl(3),'fists',{combo:8}),1.15);assert.equal(specialBonus(lvl(3),'fists',{combo:7}),1);
assert.equal(specialBonus(lvl(2),'gloves',{bag:true}),1.1);assert.equal(specialBonus(lvl(3),'gloves',{combo:50,grade:'perfect'}),1,'Gants : seulement les sacs');
assert.equal(specialBonus(lvl(3),'nunchaku',{event:{weight:1/3}}),1.15);assert.equal(specialBonus(lvl(3),'nunchaku',{event:{weight:1}}),1);
assert.equal(specialBonus(lvl(1),'staff',{event:{sweep:true}}),1.05);assert.equal(specialBonus(lvl(3),'bokken',{grade:'perfect'}),1.15);assert.equal(specialBonus(lvl(3),'bokken',{grade:'good'}),1);
for(const w of WEAPON_IDS)assert.equal(specialBonus(lvl(3),w,{bag:w!=='gloves'}),1,w+' : les sacs ne paient plus qu’avec les gants');
assert.ok(SPECIAL_PAY*MAX_LEVEL<=.15+1e-9,'Bonus de paie : +15 % au plus');
assert.match(BRANCH_INFO.special.text(3,'gloves'),/\+15 % de pièces sur les sacs brisés/);
// Sauvegardes importées : armes connues, nombres entiers, jamais plus dépensé que gagné.
assert.deepEqual(restoreMastery({fists:{xp:5,style:3,combo:1},laser:{xp:9},staff:{xp:-1},bokken:{xp:2.5}}),{fists:{xp:5,style:2,combo:1,special:0}});
assert.deepEqual(restoreMastery('x'),{});
assert.deepEqual(restoreState({version:1,mastery:{gloves:{xp:3,special:9}}}).mastery,{gloves:{xp:3,style:0,combo:0,special:2}});
// Le jeu : points en fin de morceau, arbre au menu et en fin de morceau, rattrapages de combo, spéciale sur la paie.
const app=fs.readFileSync(new URL('./dist/app.mjs',import.meta.url),'utf8'),html=fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8');
assert.match(app,/gainMastery\(state,settings\.weapon,grade\)/);assert.match(app,/shields=treeLevel\(state,settings\.weapon,'combo'\)/);assert.match(app,/COMBO SAUVÉ/);
assert.match(app,/dealDamage\(damage,grace,bagPay\)/,'Spéciale des gants et fièvre sur les sacs');
for(const id of ['route','route-map','mastery','tree-branches','weapon-tree','end-mastery','end-tree'])assert.ok(html.includes('id="'+id+'"'),id);
console.log('Arbre par arme : 18 points de maîtrise par arme, aucune pièce, spéciale à +15 % au plus.');
