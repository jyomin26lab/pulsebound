// Act I of the story: Nova looks for Sen, her master, gone at midnight a year ago. The sixteen masters were his students;
// each one beaten tells a piece of that night. Scenes: 'opening' at the first launch, 'before-N' when master N's duel opens,
// 'after-N' on the first win against master N, 'dojo-N' when dojo N opens. Choices only change later lines (flags), never the economy.
// The format is read by story.mjs; check-story.mjs checks every scene.

/** master: index in MASTERS (name and colour come from there). shadow: drawn as a silhouette. */
export const PEOPLE={
  nova:{name:'Nova',title:'Dernière élève de Sen'},
  sen:{name:'Maître Sen',title:'Disparu à minuit',shadow:true},
  bitume:{master:1,title:'Gardien de la Rue'},
  rouille:{master:2},
  tempo:{master:3},
  neon:{master:4}
};
const respected=S=>['bitume','rouille','tempo','neon'].filter(id=>S.flags[id]==='respect');
const NAMES={bitume:'Bitume',rouille:'Rouille',tempo:'Tempo',neon:'Néon'};

export const SCENES={
  opening:[
    {chap:['MIDNIGHT DOJO','Acte I · La rue']},
    {n:'Il y a un an, à minuit pile, Maître Sen a éteint les lumières de son dojo. Personne ne l’a revu depuis.'},
    {n:'Le dojo a été vendu le lendemain. À Nova, sa dernière élève, il n’est resté qu’un sac de frappe, une paire de bandes… et une enveloppe.'},
    {s:'nova',t:'« Le rythme te mènera à moi. » Un an de silence, et c’est tout ce que tu m’écris ?'},
    {n:'Au dos, seize noms. Seize anciens élèves de Sen. Chacun tient aujourd’hui son propre dojo.'},
    {s:'nova',t:'Seize maîtres. Si chacun sait un petit bout de ce qui s’est passé cette nuit-là…'},
    {c:[
      {t:'« Je vais te retrouver, Maître. »',set:{nova:'loyal'},then:[{s:'nova',t:'Tu m’as appris à ne jamais lâcher un combat. Je ne vais pas commencer par toi.'}]},
      {t:'« Tu me dois des explications. »',set:{nova:'angry'},then:[{s:'nova',t:'Tu es parti sans un mot. Alors j’irai les chercher moi-même, tes mots.'}]}
    ]},
    {n:'Premier nom de la liste : Bitume. Il fait la loi dans cette rue. Sans son accord, aucune salle ne t’ouvrira ses portes.'},
    {s:'nova',t:'Alors on commence ici. Sous le lampadaire. Un coup sur chaque temps.'},
    {n:'Frappe en rythme : les passants s’arrêtent, et certains voudront apprendre. Quand ton coin de rue sera équipé, Bitume viendra voir.'}
  ],

  'before-1':[
    {s:'bitume',t:'Tiens. La petite de Sen. On m’a dit que tu tapais dans un sac sous mon lampadaire.'},
    {s:'nova',t:'Votre lampadaire ?'},
    {s:'bitume',t:'Ma rue, mon lampadaire. J’étais le premier élève de Sen, gamine. Avant toi, avant tous les autres.'},
    {s:'bitume',t:S=>S.flags.nova==='angry'?'Et je vois que tu as gardé sa manie de froncer les sourcils.':'Et je vois que tu as gardé son regard d’illuminé.'},
    {c:[
      {t:'« Je viens pour la liste, pas pour discuter. »',set:{bitume:'rival'},then:[{s:'bitume',t:'Ha ! Ça me plaît. Pas de discours, alors.'}]},
      {t:'« Vous l’avez connu avant moi. Aidez-moi à le retrouver. »',set:{bitume:'respect'},then:[{s:'bitume',t:'Polie, en plus. Il t’a bien élevée. Mais ici, on parle avec les poings.'}]}
    ]},
    {s:'bitume',t:'Des coups nets, sur le temps, comme il nous l’a appris. Tiens le rythme, et je te dirai ce que je sais.'}
  ],
  'after-1':[
    {s:'bitume',t:'… Bon. Tu frappes comme lui. C’est presque vexant.'},
    {s:'bitume',t:S=>S.flags.bitume==='respect'?'Assieds-toi. Tu as demandé poliment, tu auras la vérité.':'Arrête de me fixer comme ça. Je tiens parole.'},
    {s:'bitume',t:'La nuit où il a disparu, Sen est passé ici, vers onze heures. Il avait peur. En trente ans, je ne l’avais jamais vu avoir peur.'},
    {s:'nova',t:'Peur de quoi ?'},
    {s:'bitume',t:'Il m’a posé une seule question : « As-tu des nouvelles d’Éclipse ? » Puis il est reparti.'},
    {s:'nova',t:'Éclipse… Le dernier nom de la liste.'},
    {s:'bitume',t:'Un nom qu’on ne prononce plus. Va voir Rouille, à la vieille salle. Il en sait plus que moi.'},
    {req:S=>S.flags.bitume==='respect',s:'bitume',t:'Et prends ça. Mes vieilles bandes. Sen me les avait données le jour où j’ai pris cette rue.'},
    {req:S=>S.flags.bitume!=='respect',s:'bitume',t:'Et la prochaine fois qu’on se croise, je ne retiens plus mes coups.'}
  ],

  'dojo-2':[
    {n:'La Salle délabrée. Des tapis troués, une odeur de poussière et de vieux cuir. Ta première vraie salle.'},
    {s:'nova',t:'Ça ne paie pas de mine. Mais il y a un toit, et un sol pour tomber.'},
    {s:'sen',title:'Un souvenir',t:'« Un dojo, ce ne sont pas des murs, Nova. Ce sont ceux qui reviennent le lendemain. »'},
    {s:'nova',t:S=>S.flags.nova==='angry'?'Facile à dire, pour quelqu’un qui n’est pas revenu.':'Alors je vais faire en sorte qu’ils reviennent.'},
    {n:'Au fond de la rue, quelqu’un cogne sur une vieille cuve en métal. Fort. Très fort. Rouille t’attend.'}
  ],
  'before-2':[
    {s:'rouille',t:'Alors c’est toi. Bitume m’a prévenu. Il a dit : « Elle frappe comme le vieux. »'},
    {s:'rouille',t:'Moi, je me fiche de comment tu frappes. Je veux savoir pourquoi c’est à toi qu’il a écrit.'},
    {s:'rouille',t:'Quinze ans que je l’attends, ce mot. Il ne m’a jamais rien laissé. Pas même un au revoir.'},
    {c:[
      {t:'« Parce que moi, je suis restée. »',set:{rouille:'rival'},then:[{s:'rouille',t:'Aïe. Celle-là, je la sens passer. Tu vas sentir la mienne.'}]},
      {t:'« Je ne sais pas. C’est pour ça que je suis là. »',set:{rouille:'respect'},then:[{s:'rouille',t:'… Honnête. Ça change de lui.'}]},
      {req:S=>S.flags.nova==='angry',t:'« Moi aussi, je lui en veux. »',set:{rouille:'respect'},then:[{s:'rouille',t:'Enfin quelqu’un qui le dit à voix haute.'}]}
    ]},
    {s:'rouille',t:'Je ne fais pas dans la finesse. Peu de coups, mais un coup lourd à chaque manche. Ne le prends pas en pleine face.'}
  ],
  'after-2':[
    {s:'rouille',t:'Pff. Je n’avais pas pris une raclée pareille depuis… depuis lui.'},
    {s:'rouille',t:S=>S.flags.rouille==='respect'?'Tu m’as dit la vérité. Je te dois la mienne.':'Tu m’as énervé, mais tu as gagné. Écoute bien, je ne le répéterai pas.'},
    {s:'rouille',t:'Éclipse était son meilleur élève. Le plus doué de nous tous. Il lisait un rythme comme toi tu lis une rue.'},
    {s:'rouille',t:'Une nuit, Sen l’a chassé du dojo. Devant tout le monde. Sans un mot d’explication.'},
    {s:'nova',t:'Il a chassé son meilleur élève ? Pourquoi ?'},
    {s:'rouille',t:'Personne ne l’a jamais su. Sauf peut-être Tempo : il était là, cette nuit-là. Il tient le gymnase, maintenant.'},
    {req:S=>S.flags.rouille==='respect',s:'rouille',t:'Et Nova… s’il te dit que tout était la faute d’Éclipse, demande-lui pourquoi Sen a pleuré, après.'}
  ],

  'dojo-3':[
    {n:'Le Dojo gymnase. Un vrai parquet, des paniers de basket repliés au plafond, et l’écho de chaque coup.'},
    {req:S=>S.flags.bitume==='respect',s:'bitume',t:'Pas mal, ta nouvelle cabane. Je t’ai apporté un sac digne de ce nom. Ne me remercie pas.'},
    {req:S=>S.flags.bitume!=='respect',n:'Sur la porte, un mot scotché, d’une écriture de gamin : « Pas mal. — B. »'},
    {req:S=>S.flags.rouille==='respect',n:'Et sur le banc, un thermos de thé brûlant. Pas de mot. Rouille n’écrit pas.'},
    {s:'nova',t:'Un an toute seule… et maintenant, ils passent me voir.'},
    {s:'sen',title:'Un souvenir',t:'« Le rythme, ce n’est pas frapper fort. C’est frapper ensemble. »'},
    {n:'Dans la salle d’à côté, une balle rebondit contre un mur. Tac. Tac. Parfaitement en mesure.'}
  ],
  'before-3':[
    {s:'tempo',t:'Tac. Tac. Tu entends ? Un rebond pour toi, un pour moi. C’est comme ça qu’on parle, ici.'},
    {s:'tempo',t:'Rouille t’envoie pour la nuit où Éclipse est parti. Je le sais : tout le monde finit par me le demander.'},
    {c:[
      {t:'« Alors réponds. Qu’est-ce qui s’est passé ? »',set:{tempo:'rival'},then:[{s:'tempo',t:'Tss. Tu coupes mon tour. Mauvaise idée, avec moi.'}]},
      {t:'« D’accord. Chacun son tour. »',set:{tempo:'respect'},then:[{s:'tempo',t:'Ah ! Enfin quelqu’un qui écoute la mesure.'}]}
    ]},
    {s:'tempo',t:'Deux mesures chacun. Je frappe, tu pares ; tu frappes, je pare. Si tu perds le fil, tu perds tout.'}
  ],
  'after-3':[
    {s:'tempo',t:'… Tu as tenu chaque échange. Même Éclipse ratait une mesure, de temps en temps.'},
    {s:'tempo',t:S=>S.flags.tempo==='respect'?'Mon tour de parler, alors. Je te dois bien ça.':'Bon. Tu as gagné le droit de couper mon tour.'},
    {s:'tempo',t:'Sen écrivait tout. Chaque enchaînement de son école, noté comme une partition, dans un carnet noir.'},
    {s:'tempo',t:'Cette nuit-là, Éclipse a voulu le prendre. Sen l’a surpris, et l’a chassé avant que quiconque comprenne.'},
    {req:S=>S.flags.rouille==='respect',s:'nova',t:'Rouille dit que Sen a pleuré, après.'},
    {req:S=>S.flags.rouille==='respect',s:'tempo',t:'… Oui. Il a dit : « J’aurais dû le lui donner. » Je n’ai jamais compris.'},
    {s:'tempo',t:'Si tu veux savoir où Sen est allé, la nuit de minuit, va voir Néon. Néon ne dort jamais. Néon voit tout.'}
  ],

  'dojo-4':[
    {n:'Le Dojo de quartier. Une enseigne qui grésille, des gamins le nez collé à la vitrine. Le quartier connaît ton nom.'},
    {s:'nova',t:'Il y a un an, je tapais dans un sac sous un lampadaire. Maintenant, j’ai des élèves.'},
    {n:'Le soir même, une enveloppe glisse sous la porte. Pas de timbre. Une seule ligne, à l’encre rouge :'},
    {n:'« Arrête de chercher. Il ne veut pas être retrouvé. — É. »'},
    {s:'nova',t:S=>S.flags.nova==='angry'?'Il ne veut pas ? Il aurait pu me le dire lui-même.':'Il est vivant. Tu viens de me le dire, Éclipse.'},
    {n:'Sur le trottoir d’en face, sous une enseigne rose, une silhouette te fait un petit signe de la main. Puis disparaît.'}
  ],
  'before-4':[
    {s:'neon',t:'Coucou, la star du quartier. Tu as reçu une lettre rouge, je parie. Moi aussi, j’en ai eu une, il y a longtemps.'},
    {s:'neon',t:'Je vois tout ce qui bouge ici après minuit. Les voleurs, les amoureux… et les vieux maîtres qui s’en vont.'},
    {c:[
      {t:'« Je n’ai pas peur d’Éclipse. »',set:{neon:'rival'},then:[{s:'neon',t:'Mignon. Moi, j’avais peur, et j’avais raison. Voyons si tu es aussi rapide que fière.'}]},
      {t:'« Qu’est-ce qu’il t’a fait ? »',set:{neon:'respect'},then:[{s:'neon',t:'Il m’a battu en trois coups. Je ne les ai jamais vus venir. Depuis, c’est moi qui surprends.'}]}
    ]},
    {s:'neon',t:'Je frappe quand tu ne regardes pas. Garde les yeux ouverts, et je te dirai ce que j’ai vu cette nuit-là.'}
  ],
  'after-4':[
    {s:'neon',t:'Ouch. Toi, tu les as vus venir. Respect.'},
    {s:'neon',t:'La nuit de minuit, j’étais sur le toit d’en face. J’ai vu Sen sortir de son dojo. Seul. Un carnet noir sous le bras.'},
    {s:'neon',t:'Personne ne le forçait, Nova. Il marchait droit vers le port. Vers les vieux entrepôts.'},
    {s:'nova',t:'Vers… Éclipse ?'},
    {s:'neon',t:'Il ne fuyait pas. Il allait à sa rencontre.'},
    {s:'nova',t:S=>S.flags.nova==='angry'?'Il est allé l’affronter seul. Sans moi. Encore.':'Alors il n’a pas fui. Il est allé finir quelque chose.'},
    {n:S=>{const names=respected(S).map(id=>NAMES[id]);
      return names.length===4?'Bitume, Rouille, Tempo, Néon : les vieux élèves de Sen te parlent comme à l’une des leurs.'
        :names.length>1?names.slice(0,-1).join(', ')+' et '+names.at(-1)+' te font confiance. Les autres attendent encore de voir.'
        :names.length?names[0]+' te fait confiance. Les autres attendent encore de voir.':'Tu as gagné tes combats. Pas encore leur confiance.';}},
    {chap:['FIN DE L’ACTE I','Il reste douze maîtres. Et un carnet noir.']}
  ]
};
