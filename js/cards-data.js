/* Set de Base — 1re Édition (1999). 102 cartes. Textes FR : TCGdex. Scans : Pokémon TCG API. */
window.POKEMON_SET = {
  "id": "base1",
  "name": "Set de Base",
  "nameEn": "Base Set",
  "edition": "1re Édition",
  "year": 1999,
  "total": 102,
  "packSize": 11,
  "boxSize": 36,
  "holosPerBox": 12
};
window.POKEMON_CARDS = [
 {
  "id": 1,
  "setId": "base1-1",
  "number": "001",
  "nameFr": "Alakazam",
  "nameEn": "Alakazam",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 80,
  "stage": "Niveau 2",
  "evolveFrom": "Kadabra",
  "illustrator": "Ken Sugimori",
  "description": "Son super cerveau peut effectuer des opérations plus rapidement qu'un super ordinateur. Il a un Q.I. de 5000.",
  "abilities": [
   {
    "type": "Pouvoir Pokémon",
    "name": "Transfert de dégâts",
    "effect": "Aussi souvent que vous le souhaitez pendant votre tour (avant votre attaque), vous pouvez déplacer 1 marqueur de dégâts depuis 1 de vos Pokémon vers un autre sous réserve de ne pas mettre ce Pokémon K.O. Ce pouvoir ne peut être utilisé si Alakazam est Endormi, Confus ou Paralysé."
   }
  ],
  "attacks": [
   {
    "cost": [
     "Psy",
     "Psy",
     "Psy"
    ],
    "name": "Onde Folie",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon défenseur est maintenant Confus.",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/1.webp",
  "full": "assets/cards/full/1.webp"
 },
 {
  "id": 2,
  "setId": "base1-2",
  "number": "002",
  "nameFr": "Tortank",
  "nameEn": "Blastoise",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 100,
  "stage": "Niveau 2",
  "evolveFrom": "Carabaffe",
  "illustrator": "Ken Sugimori",
  "description": "Un Pokémon brutal armé de canons hydrauliques. Ses puissants jets d'eau sont dévastateurs.",
  "abilities": [
   {
    "type": "Pouvoir Pokémon",
    "name": "Danse de la pluie",
    "effect": "Aussi souvent que vous le souhaitez pendant votre tour (avant votre attaque), vous pouvez attacher 1 carte Énergie {W} à 1 de vos Pokémon {W} (En plus de la carte Énergie que vous pouvez attacher normalement.) Ce pouvoir ne peut être utilisé si Tortank est Endormi, Confus ou Paralysé."
   }
  ],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Eau",
     "Eau"
    ],
    "name": "Hydrocanon",
    "effect": "Inflige 40 dégâts plus 10 dégâts supplémentaires pour chaque Énergie {W} attachée à Tortank en plus du coût en Énergie de cette attaque. Les Énergies {W} supplémentaires après la seconde ne comptent pas.",
    "damage": "40+"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/2.webp",
  "full": "assets/cards/full/2.webp"
 },
 {
  "id": 3,
  "setId": "base1-3",
  "number": "003",
  "nameFr": "Leveinard",
  "nameEn": "Chansey",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 120,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Un Pokémon rare et difficile à capturer qui porte chance et bien-être à son possesseur.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Compresse",
    "effect": "Lancez une pièce. Si c'est face, prévenez tous les dégâts infligés à Leveinard pendant le prochain tour de votre adversaire. (Tout autre effet ou attaque est toujours valide.)"
   },
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Damoclès",
    "effect": "Leveinard s'inflige 80 points de dégâts.",
    "damage": 80
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/3.webp",
  "full": "assets/cards/full/3.webp"
 },
 {
  "id": 4,
  "setId": "base1-4",
  "number": "004",
  "nameFr": "Dracaufeu",
  "nameEn": "Charizard",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 120,
  "stage": "Niveau 2",
  "evolveFrom": "Reptincel",
  "illustrator": "Mitsuhiro Arita",
  "description": "Il peut fondre la roche de son souffle brûlant. Il est souvent la cause de nombreux incendies.",
  "abilities": [
   {
    "type": "Pouvoir Pokémon",
    "name": "Combustion d'Énergie",
    "effect": "Aussi souvent que vous le souhaitez pendant votre tour (avant votre attaque), vous pouvez transformer toutes les Énergies attachées à Dracaufeu en Énergie {R} jusqu'à la fin du tour. Ce pouvoir ne peut être utilisé si Dracaufeu est Endormi, Confus ou Paralysé."
   }
  ],
  "attacks": [
   {
    "cost": [
     "Feu",
     "Feu",
     "Feu",
     "Feu"
    ],
    "name": "Danseflamme",
    "effect": "Défaussez 2 cartes Énergie attachées à Dracaufeu pour pouvoir utiliser cette attaque.",
    "damage": 100
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/4.webp",
  "full": "assets/cards/full/4.webp"
 },
 {
  "id": 5,
  "setId": "base1-5",
  "number": "005",
  "nameFr": "Mélofée",
  "nameEn": "Clefairy",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Très recherché pour son aura mystique, il est très rare et ne vit que dans des endroits précis.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Berceuse",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Endormi."
   },
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Métronome",
    "effect": "Choisissez 1 des attaques du Pokémon Défenseur. Métronome copie cette attaque à l'exception de son coût d'Énergie et de toute autre action requise pour utiliser cette attaque, comme par exemple, défausser des cartes Énergie. (Quel que soit le type du Pokémon Défenseur, Mélofée demeure de type Incolore.)"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/5.webp",
  "full": "assets/cards/full/5.webp"
 },
 {
  "id": 6,
  "setId": "base1-6",
  "number": "006",
  "nameFr": "Léviator",
  "nameEn": "Gyarados",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 100,
  "stage": "Niveau 1",
  "evolveFrom": "Magicarpe",
  "illustrator": "Mitsuhiro Arita",
  "description": "Gigantesque et maléfique, il est capable de raser une ville dans un accès de rage terrifiante.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Eau",
     "Eau"
    ],
    "name": "Draco-Rage",
    "damage": 50
   },
   {
    "cost": [
     "Eau",
     "Eau",
     "Eau",
     "Eau"
    ],
    "name": "Bulles d'O",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 40
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/6.webp",
  "full": "assets/cards/full/6.webp"
 },
 {
  "id": 7,
  "setId": "base1-7",
  "number": "007",
  "nameFr": "Tygnon",
  "nameEn": "Hitmonchan",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 70,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il distribue des séries de coups de poing rapides comme l'éclair, invisibles à l'œil nu.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat"
    ],
    "name": "Taquet",
    "damage": 20
   },
   {
    "cost": [
     "Combat",
     "Combat",
     "Incolore"
    ],
    "name": "Punch Spécial",
    "damage": 40
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/7.webp",
  "full": "assets/cards/full/7.webp"
 },
 {
  "id": 8,
  "setId": "base1-8",
  "number": "008",
  "nameFr": "Mackogneur",
  "nameEn": "Machamp",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 100,
  "stage": "Niveau 2",
  "evolveFrom": "Machopeur",
  "illustrator": "Ken Sugimori",
  "description": "Ses coups de poing sont si puissants qu'ils font voler ses adversaires jusqu'à l'horizon.",
  "abilities": [
   {
    "type": "Pouvoir Pokémon",
    "name": "Riposte",
    "effect": "À chaque fois que l'attaque de votre adversaire inflige des dégâts à Mackogneur (même si Mackogneur est K.O.), ce pouvoir inflige 10 dégâts au Pokémon attaquant. (Ne pas tenir compte de la Faiblesse et de la Résistance.) Ce pouvoir ne peut être utilisé si Mackogneur est Endormi, Confus ou Paralysé quand votre adversaire attaque."
   }
  ],
  "attacks": [
   {
    "cost": [
     "Combat",
     "Combat",
     "Combat",
     "Incolore"
    ],
    "name": "Frappe Atlas",
    "damage": 60
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/8.webp",
  "full": "assets/cards/full/8.webp"
 },
 {
  "id": 9,
  "setId": "base1-9",
  "number": "009",
  "nameFr": "Magnéton",
  "nameEn": "Magneton",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Magnéti",
  "illustrator": "Keiji Kinebuchi",
  "description": "Constitué de Magneti reliés les uns aux autres, il apparaît lorsque le soleil brille.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Électrique",
     "Électrique",
     "Incolore"
    ],
    "name": "Cage-éclair",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 30
   },
   {
    "cost": [
     "Électrique",
     "Électrique",
     "Incolore",
     "Incolore"
    ],
    "name": "Destruction",
    "effect": "Inflige 20 dégâts à chaque Pokémon sur le Banc de chaque joueur. (Ne pas appliquer la Faiblesse et la Résistance aux Pokémon sur le Banc.) Magneton s'inflige 80 dégâts.",
    "damage": 80
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/9.webp",
  "full": "assets/cards/full/9.webp"
 },
 {
  "id": 10,
  "setId": "base1-10",
  "number": "010",
  "nameFr": "Mewtwo",
  "nameEn": "Mewtwo",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 60,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il est le fruit de nombreuses expériences génétiques horribles et malsaines.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Psy",
     "Incolore"
    ],
    "name": "Psyko",
    "effect": "Inflige 10 dégâts plus 10 dégâts supplémentaires pour chaque carte Énergie attachée au Pokémon Défenseur.",
    "damage": "10+"
   },
   {
    "cost": [
     "Psy",
     "Psy"
    ],
    "name": "Bouclier",
    "effect": "Défaussez 1 carte Énergie {P} attachée à Mewtwo pour pouvoir utiliser cette attaque. Pendant le prochain tour de votre adversaire, prévenez tous les effets ou attaques, y compris les dégâts, infligés à Mewtwo."
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/10.webp",
  "full": "assets/cards/full/10.webp"
 },
 {
  "id": 11,
  "setId": "base1-11",
  "number": "011",
  "nameFr": "Nidoking",
  "nameEn": "Nidoking",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 90,
  "stage": "Niveau 2",
  "evolveFrom": "Nidorino",
  "illustrator": "Ken Sugimori",
  "description": "Sa queue est une arme redoutable, il s'en sert pour attraper sa proie et lui broyer les os.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Incolore",
     "Incolore"
    ],
    "name": "Mania",
    "effect": "Lancez une pièce. Si c'est face, cette attaque inflige 30 dégâts plus 10 dégâts supplémentaires ; si c'est pile, cette attaque inflige 30 dégâts et Nidoking s'inflige 10 dégâts.",
    "damage": "30+"
   },
   {
    "cost": [
     "Plante",
     "Plante",
     "Plante"
    ],
    "name": "Toxik",
    "effect": "Le Pokémon Défenseur est maintenant Empoisonné. Il subit maintenant 20 dégâts Poison au lieu de 10 après le tour de chaque joueur (même s'il était déjà empoisonné).",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/11.webp",
  "full": "assets/cards/full/11.webp"
 },
 {
  "id": 12,
  "setId": "base1-12",
  "number": "012",
  "nameFr": "Feunard",
  "nameEn": "Ninetales",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Goupix",
  "illustrator": "Ken Sugimori",
  "description": "Très intelligent et rancunier. Attrapez-lui une de ses queues et il vous maudira pour 1000 ans.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Leurre",
    "effect": "Si votre adversaire a des Pokémon sur le Banc, choisissez 1 d'entre eux et échangez-le avec le Pokémon Défenseur."
   },
   {
    "cost": [
     "Feu",
     "Feu",
     "Feu",
     "Feu"
    ],
    "name": "Déflagration",
    "effect": "Défaussez 1 carte Énergie {R} attachée à Feunard pour pouvoir utiliser cette attaque.",
    "damage": 80
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/12.webp",
  "full": "assets/cards/full/12.webp"
 },
 {
  "id": 13,
  "setId": "base1-13",
  "number": "013",
  "nameFr": "Tartard",
  "nameEn": "Poliwrath",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 90,
  "stage": "Niveau 2",
  "evolveFrom": "Têtarte",
  "illustrator": "Ken Sugimori",
  "description": "Excellent nageur, il pratique le crawl ou la nage papillon mieux qu'un champion olympique.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Eau",
     "Incolore"
    ],
    "name": "Pistolet à O",
    "effect": "Inflige 30 dégâts plus 10 dégâts supplémentaires pour chaque Énergie {W} attachée à Tartard en plus du coût en Énergie de cette attaque. Les Énergies {W} supplémentaires après la seconde ne comptent pas.",
    "damage": "30+"
   },
   {
    "cost": [
     "Eau",
     "Eau",
     "Incolore",
     "Incolore"
    ],
    "name": "Lessiveuse",
    "effect": "Si des cartes Énergie sont attachées au Pokémon Défenseur, choisissez 1 d'elle et défaussez-la.",
    "damage": 40
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/13.webp",
  "full": "assets/cards/full/13.webp"
 },
 {
  "id": 14,
  "setId": "base1-14",
  "number": "014",
  "nameFr": "Raichu",
  "nameEn": "Raichu",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Pikachu",
  "illustrator": "Ken Sugimori",
  "description": "Il doit garder sa queue en contact avec le sol pour éviter toute électrocution.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Électrique",
     "Incolore",
     "Incolore"
    ],
    "name": "Hâte",
    "effect": "Lancez une pièce. Si c'est face, pendant le prochain tour de votre adversaire, prévenez tous les effets ou attaques, y compris les dégâts, infligés à Raichu.",
    "damage": 20
   },
   {
    "cost": [
     "Électrique",
     "Électrique",
     "Électrique",
     "Incolore"
    ],
    "name": "Fatal-Foudre",
    "effect": "Lancez une pièce. Si c'est pile, Raichu s'inflige 30 dégâts.",
    "damage": 60
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/14.webp",
  "full": "assets/cards/full/14.webp"
 },
 {
  "id": 15,
  "setId": "base1-15",
  "number": "015",
  "nameFr": "Florizarre",
  "nameEn": "Venusaur",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 100,
  "stage": "Niveau 2",
  "evolveFrom": "Herbizarre",
  "illustrator": "Mitsuhiro Arita",
  "description": "Sa plante mûrit en absorbant les rayons du soleil. Il migre souvent vers les endroits ensoleillés.",
  "abilities": [
   {
    "type": "Pouvoir Pokémon",
    "name": "Transfert d'Énergie",
    "effect": "Aussi souvent que vous le souhaitez pendant votre tour (avant votre attaque), vous pouvez prendre 1 carte Énergie {G} attachée à 1 de vos Pokémon et l'attacher à un autre. Ce pouvoir ne peut être utilisé si Florizarre est Endormi, Confus ou Paralysé."
   }
  ],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Plante",
     "Plante",
     "Plante"
    ],
    "name": "Lance-Soleil",
    "damage": 60
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/15.webp",
  "full": "assets/cards/full/15.webp"
 },
 {
  "id": 16,
  "setId": "base1-16",
  "number": "016",
  "nameFr": "Électhor",
  "nameEn": "Zapdos",
  "rarity": "holo",
  "rarityLabel": "Rare Holo",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 90,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "L'oiseau légendaire de la foudre. Il surgit hors des nuages en lançant d'énormes éclairs.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Électrique",
     "Électrique",
     "Électrique",
     "Incolore"
    ],
    "name": "Tonnerre",
    "effect": "Lancez une pièce. Si c'est pile, Électhor s'inflige 30 dégâts.",
    "damage": 60
   },
   {
    "cost": [
     "Électrique",
     "Électrique",
     "Électrique",
     "Électrique"
    ],
    "name": "Fatal-Foudre",
    "effect": "Défaussez toutes les cartes Énergie attachées à Électhor pour pouvoir utiliser cette attaque.",
    "damage": 100
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/16.webp",
  "full": "assets/cards/full/16.webp"
 },
 {
  "id": 17,
  "setId": "base1-17",
  "number": "017",
  "nameFr": "Dardargnan",
  "nameEn": "Beedrill",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 80,
  "stage": "Niveau 2",
  "evolveFrom": "Coconfort",
  "illustrator": "Ken Sugimori",
  "description": "Il vole à très grande vitesse. Il se bat avec les dards empoisonnés de ses bras.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Double-Dard",
    "effect": "Lancez 2 pièces. Cette attaque inflige 30 dégâts multipliés par le nombre de faces.",
    "damage": "30x"
   },
   {
    "cost": [
     "Plante",
     "Plante",
     "Plante"
    ],
    "name": "Dard-Venin",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Empoisonné.",
    "damage": 40
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/17.webp",
  "full": "assets/cards/full/17.webp"
 },
 {
  "id": 18,
  "setId": "base1-18",
  "number": "018",
  "nameFr": "Draco",
  "nameEn": "Dragonair",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Minidraco",
  "illustrator": "Mitsuhiro Arita",
  "description": "Un Pokémon légendaire plein de charme. Il peut contrôler les variations climatiques.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Souplesse",
    "effect": "Lancez 2 pièces. Cette attaque inflige 30 dégâts multipliés par le nombre de faces.",
    "damage": "30x"
   },
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Ultralaser",
    "effect": "Si des cartes Énergie sont attachées au Pokémon Défenseur, choisissez 1 d'elle et défaussez-la.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/18.webp",
  "full": "assets/cards/full/18.webp"
 },
 {
  "id": 19,
  "setId": "base1-19",
  "number": "019",
  "nameFr": "Triopikeur",
  "nameEn": "Dugtrio",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 70,
  "stage": "Niveau 1",
  "evolveFrom": "Taupiqueur",
  "illustrator": "Keiji Kinebuchi",
  "description": "Un groupe de Taupiqueur. Ils créent des séismes en creusant à plus de 100 km de profondeur.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat",
     "Combat",
     "Incolore"
    ],
    "name": "Tranche",
    "damage": 40
   },
   {
    "cost": [
     "Combat",
     "Combat",
     "Combat",
     "Combat"
    ],
    "name": "Séisme",
    "effect": "Inflige 10 dégâts à chacun des Pokémon sur votre propre Banc. (Ne pas appliquer la Faiblesse et la Résistance aux Pokémon sur le Banc.)",
    "damage": 70
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/19.webp",
  "full": "assets/cards/full/19.webp"
 },
 {
  "id": 20,
  "setId": "base1-20",
  "number": "020",
  "nameFr": "Élektek",
  "nameEn": "Electabuzz",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 70,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Vivant dans les centrales, il provoque des pannes de courant en s'aventurant en ville.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Électrique"
    ],
    "name": "Éclair",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 10
   },
   {
    "cost": [
     "Électrique",
     "Incolore"
    ],
    "name": "Poing-Éclair",
    "effect": "Lancez une pièce. Si c'est face, cette attaque inflige 30 dégâts plus 10 dégâts supplémentaires ; si c'est pile, cette attaque inflige 30 dégâts et Élektek s'inflige 10 dégâts.",
    "damage": "30+"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/20.webp",
  "full": "assets/cards/full/20.webp"
 },
 {
  "id": 21,
  "setId": "base1-21",
  "number": "021",
  "nameFr": "Électrode",
  "nameEn": "Electrode",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Voltorbe",
  "illustrator": "Keiji Kinebuchi",
  "description": "Il emmagasine des quantités énormes de courant électrique sous pression pouvant exploser.",
  "abilities": [
   {
    "type": "Pouvoir Pokémon",
    "name": "Buzzap",
    "effect": "N'importe quand durant votre tour (avant votre attaque), vous pouvez mettre Électrode K.O. et l'attacher à 1 de vos autres Pokémon. Si vous le faites, choisissez un type d'Énergie. Électrode est maintenant une carte Énergie (au lieu d'un Pokémon) qui fournit 2 Énergies de ce type. Ce pouvoir ne peut être utilisé si Électrode est Endormi, Confus ou Paralysé."
   }
  ],
  "attacks": [
   {
    "cost": [
     "Électrique",
     "Électrique",
     "Électrique"
    ],
    "name": "Choc Électrique",
    "effect": "Lancez une pièce. Si c'est pile, Électrode s'inflige 10 dégâts.",
    "damage": 50
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/21.webp",
  "full": "assets/cards/full/21.webp"
 },
 {
  "id": 22,
  "setId": "base1-22",
  "number": "022",
  "nameFr": "Roucoups",
  "nameEn": "Pidgeotto",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Roucool",
  "illustrator": "Ken Sugimori",
  "description": "Il protège son territoire avec ardeur et repousse à coups de bec tout intrus.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Cyclone",
    "effect": "Si votre adversaire a au moins un Pokémon sur le Banc, il ou elle choisit l'1 d'eux et l'échange avec le Pokémon Défenseur. (Appliquez les dégâts avant d'échanger les Pokémon.)",
    "damage": 20
   },
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Mimique",
    "effect": "Si Roucoups a été attaqué pendant le tour précédent, appliquez le résultat final de cette attaque infligée à Roucoups sur le Pokémon Défenseur."
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/22.webp",
  "full": "assets/cards/full/22.webp"
 },
 {
  "id": 23,
  "setId": "base1-23",
  "number": "023",
  "nameFr": "Arcanin",
  "nameEn": "Arcanine",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 100,
  "stage": "Niveau 1",
  "evolveFrom": "Caninos",
  "illustrator": "Ken Sugimori",
  "description": "Un Pokémon très recherché pour sa grâce légendaire. Son pas élégant semble glisser sur le vent.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Feu",
     "Feu",
     "Incolore"
    ],
    "name": "Lance-Flamme",
    "effect": "Défaussez 1 carte Énergie {R} attachée à Arcanin pour pouvoir utiliser cette attaque.",
    "damage": 50
   },
   {
    "cost": [
     "Feu",
     "Feu",
     "Incolore",
     "Incolore"
    ],
    "name": "Bélier",
    "effect": "Arcanin s'inflige 30 dégâts.",
    "damage": 80
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/23.webp",
  "full": "assets/cards/full/23.webp"
 },
 {
  "id": 24,
  "setId": "base1-24",
  "number": "024",
  "nameFr": "Reptincel",
  "nameEn": "Charmeleon",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Salamèche",
  "illustrator": "Mitsuhiro Arita",
  "description": "En agitant sa queue, il peut élever le niveau de la température à un degré incroyable.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Tranche",
    "damage": 30
   },
   {
    "cost": [
     "Feu",
     "Feu",
     "Incolore"
    ],
    "name": "Lance-flamme",
    "effect": "Défaussez 1 carte Énergie {R} attachée à Reptincel pour pouvoir utiliser cette attaque.",
    "damage": 50
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/24.webp",
  "full": "assets/cards/full/24.webp"
 },
 {
  "id": 25,
  "setId": "base1-25",
  "number": "025",
  "nameFr": "Lamantine",
  "nameEn": "Dewgong",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Otaria",
  "illustrator": "Mitsuhiro Arita",
  "description": "Il emmagasine la chaleur dans son corps. Il peut nager dans l'eau glacée à plus de 8 nœuds.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Eau",
     "Incolore"
    ],
    "name": "Onde Boréale",
    "damage": 50
   },
   {
    "cost": [
     "Eau",
     "Eau",
     "Incolore",
     "Incolore"
    ],
    "name": "Laser Glace",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/25.webp",
  "full": "assets/cards/full/25.webp"
 },
 {
  "id": 26,
  "setId": "base1-26",
  "number": "026",
  "nameFr": "Minidraco",
  "nameEn": "Dratini",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Longtemps considéré comme légendaire, une colonie fut découverte dans les océans.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Écras' Face",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/26.webp",
  "full": "assets/cards/full/26.webp"
 },
 {
  "id": 27,
  "setId": "base1-27",
  "number": "027",
  "nameFr": "Canarticho",
  "nameEn": "Farfetch'd",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il utilise l'oignon qu'il a dans la bouche comme une épée d'acier.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Coup d'oignon",
    "effect": "Lancez une pièce. Si c'est pile, cette attaque est sans effet. Quel que soit le résultat, vous ne pouvez plus utiliser cette attaque aussi longtemps que Canarticho reste en jeu (même renvoyer Canarticho sur le Banc ne vous permet pas de l'utiliser à nouveau).",
    "damage": 30
   },
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Coup de casserole",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/27.webp",
  "full": "assets/cards/full/27.webp"
 },
 {
  "id": 28,
  "setId": "base1-28",
  "number": "028",
  "nameFr": "Caninos",
  "nameEn": "Growlithe",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 60,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Pour protéger son territoire, il aboie et mord jusqu'à ce que les intrus s'enfuient.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Feu",
     "Incolore"
    ],
    "name": "Intimidation",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/28.webp",
  "full": "assets/cards/full/28.webp"
 },
 {
  "id": 29,
  "setId": "base1-29",
  "number": "029",
  "nameFr": "Spectrum",
  "nameEn": "Haunter",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Fantominus",
  "illustrator": "Keiji Kinebuchi",
  "description": "Il peut se glisser à travers les murs comme une créature d'une autre dimension.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Psy"
    ],
    "name": "Hypnose",
    "effect": "Le Pokémon Défenseur est maintenant Endormi."
   },
   {
    "cost": [
     "Psy",
     "Psy"
    ],
    "name": "Dévorêve",
    "effect": "Vous ne pouvez utiliser cette attaque que si le Pokémon Défenseur est Endormi.",
    "damage": 50
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/29.webp",
  "full": "assets/cards/full/29.webp"
 },
 {
  "id": 30,
  "setId": "base1-30",
  "number": "030",
  "nameFr": "Herbizarre",
  "nameEn": "Ivysaur",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Bulbizarre",
  "illustrator": "Ken Sugimori",
  "description": "Son bulbe dorsal devient si gros qu'il ne peut plus se tenir sur ses membres postérieurs.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Incolore",
     "Incolore"
    ],
    "name": "Fouet Lianes",
    "damage": 30
   },
   {
    "cost": [
     "Plante",
     "Plante",
     "Plante"
    ],
    "name": "Poudre Toxik",
    "effect": "Le Pokémon Défenseur est maintenant Empoisonné.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/30.webp",
  "full": "assets/cards/full/30.webp"
 },
 {
  "id": 31,
  "setId": "base1-31",
  "number": "031",
  "nameFr": "Lippoutou",
  "nameEn": "Jynx",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 70,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il lui suffit de méditer pour lancer une puissante attaque psychique.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Psy"
    ],
    "name": "Torgnoles",
    "effect": "Lancez 2 pièces. Cette attaque inflige 10 dégâts multipliés par le nombre de faces.",
    "damage": "10x"
   },
   {
    "cost": [
     "Psy",
     "Psy",
     "Incolore"
    ],
    "name": "Yoga",
    "effect": "Inflige 20 dégâts plus 10 dégâts supplémentaires pour chaque marqueur de dégâts sur le Pokémon Défenseur.",
    "damage": "20+"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/31.webp",
  "full": "assets/cards/full/31.webp"
 },
 {
  "id": 32,
  "setId": "base1-32",
  "number": "032",
  "nameFr": "Kadabra",
  "nameEn": "Kadabra",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Abra",
  "illustrator": "Ken Sugimori",
  "description": "Son corps émet des ondes alpha provoquant des migraines à ceux qui se trouvent à proximité.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Psy",
     "Psy"
    ],
    "name": "Soin",
    "effect": "Défaussez 1 carte Énergie {P} attachée à Kadabra pour pouvoir utiliser cette attaque. Retirez tous les marqueurs de dégâts sur Kadabra."
   },
   {
    "cost": [
     "Psy",
     "Psy",
     "Incolore"
    ],
    "name": "Super Psy",
    "damage": 50
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/32.webp",
  "full": "assets/cards/full/32.webp"
 },
 {
  "id": 33,
  "setId": "base1-33",
  "number": "033",
  "nameFr": "Coconfort",
  "nameEn": "Kakuna",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Aspicot",
  "illustrator": "Keiji Kinebuchi",
  "description": "Incapable de se déplacer de lui-même, il se défend en durcissant sa carapace.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Armure",
    "effect": "Lancez une pièce. Si c'est face, prévenez tous les dégâts infligés à Coconfort pendant le prochain tour de votre adversaire. (Tout autre effet ou attaque est toujours valide.)"
   },
   {
    "cost": [
     "Plante",
     "Plante"
    ],
    "name": "Poudre Toxik",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Empoisonné.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/33.webp",
  "full": "assets/cards/full/33.webp"
 },
 {
  "id": 34,
  "setId": "base1-34",
  "number": "034",
  "nameFr": "Machopeur",
  "nameEn": "Machoke",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 80,
  "stage": "Niveau 1",
  "evolveFrom": "Machoc",
  "illustrator": "Ken Sugimori",
  "description": "Son corps est si puissant qu'il lui faut une ceinture de force pour équilibrer ses mouvements.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat",
     "Combat",
     "Incolore"
    ],
    "name": "Poing-Karaté",
    "effect": "Inflige 50 dégâts moins 10 dégâts pour chaque marqueur de dégâts sur Machopeur.",
    "damage": "50-"
   },
   {
    "cost": [
     "Combat",
     "Combat",
     "Incolore",
     "Incolore"
    ],
    "name": "Sacrifice",
    "effect": "Machopeur s'inflige 20 dégâts.",
    "damage": 60
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/34.webp",
  "full": "assets/cards/full/34.webp"
 },
 {
  "id": 35,
  "setId": "base1-35",
  "number": "035",
  "nameFr": "Magicarpe",
  "nameEn": "Magikarp",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 30,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Autrefois, il était beaucoup plus puissant que cette créature minablement faible.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Charge",
    "damage": 10
   },
   {
    "cost": [
     "Eau"
    ],
    "name": "Nageoire",
    "effect": "Inflige 10 dégâts multipliés par le nombre de marqueurs de dégâts sur Magicarpe.",
    "damage": "10x"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/35.webp",
  "full": "assets/cards/full/35.webp"
 },
 {
  "id": 36,
  "setId": "base1-36",
  "number": "036",
  "nameFr": "Magmar",
  "nameEn": "Magmar",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Son corps en fusion brûle d'une flamme orangée, le rendant invisible dans le feu.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Feu",
     "Feu"
    ],
    "name": "Poing de Feu",
    "damage": 30
   },
   {
    "cost": [
     "Feu",
     "Feu",
     "Incolore"
    ],
    "name": "Lance-flamme",
    "effect": "Défaussez 1 carte Énergie {R} attachée à Magmar pour pouvoir utiliser cette attaque.",
    "damage": 50
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/36.webp",
  "full": "assets/cards/full/36.webp"
 },
 {
  "id": 37,
  "setId": "base1-37",
  "number": "037",
  "nameFr": "Nidorino",
  "nameEn": "Nidorino",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Nidoran",
  "illustrator": "Mitsuhiro Arita",
  "description": "Très agressif, il est prompt à répondre à la violence. La corne sur sa tête est venimeuse.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Incolore",
     "Incolore"
    ],
    "name": "Double Pied",
    "effect": "Lancez 2 pièces. Cette attaque inflige 30 dégâts multipliés par le nombre de faces.",
    "damage": "30x"
   },
   {
    "cost": [
     "Plante",
     "Plante",
     "Incolore",
     "Incolore"
    ],
    "name": "Empal' Korne",
    "damage": 50
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/37.webp",
  "full": "assets/cards/full/37.webp"
 },
 {
  "id": 38,
  "setId": "base1-38",
  "number": "038",
  "nameFr": "Têtarte",
  "nameEn": "Poliwhirl",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Ptitard",
  "illustrator": "Ken Sugimori",
  "description": "Amphibie, il peut vivre à l'air libre mais il doit rester mouillé pour survivre.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Eau"
    ],
    "name": "Amnésie",
    "effect": "Choisissez 1 des attaques du Pokémon Défenseur. Ce Pokémon ne peut pas utiliser cette attaque pendant le prochain tour de votre adversaire."
   },
   {
    "cost": [
     "Eau",
     "Eau",
     "Incolore"
    ],
    "name": "Torgnoles",
    "effect": "Lancez 2 pièces. Cette attaque inflige 30 dégâts multipliés par le nombre de faces.",
    "damage": "30x"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/38.webp",
  "full": "assets/cards/full/38.webp"
 },
 {
  "id": 39,
  "setId": "base1-39",
  "number": "039",
  "nameFr": "Porygon",
  "nameEn": "Porygon",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 30,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Tomoaki Imakuni",
  "description": "Un Pokémon fait de programmes et d'algorithmes. Il peut survivre en milieu virtuel.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Adaptation 1",
    "effect": "Si le Pokémon Défenseur avait une Faiblesse, vous pouvez la changer pour le type de votre choix, excepté Incolore."
   },
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Adaptation 2",
    "effect": "Changez la Résistance de Porygon pour un type de votre choix, excepté Incolore."
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/39.webp",
  "full": "assets/cards/full/39.webp"
 },
 {
  "id": 40,
  "setId": "base1-40",
  "number": "040",
  "nameFr": "Rattatac",
  "nameEn": "Raticate",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Rattata",
  "illustrator": "Ken Sugimori",
  "description": "Si ses moustaches sont coupées, il perd le sens de l'équilibre et devient moins rapide.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Morsure",
    "damage": 20
   },
   {
    "cost": [
     "Incolore",
     "Incolore",
     "Incolore"
    ],
    "name": "Croc Fatal",
    "effect": "Inflige une quantité de dégâts au Pokémon Défenseur égale à la moitié de ses PV restants (arrondis à la dizaine la plus proche).",
    "damage": "?"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/40.webp",
  "full": "assets/cards/full/40.webp"
 },
 {
  "id": 41,
  "setId": "base1-41",
  "number": "041",
  "nameFr": "Otaria",
  "nameEn": "Seel",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 60,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "La corne sur son front est très résistante. Elle lui sert à percer des blocs de glace.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau"
    ],
    "name": "Coup d'Boule",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/41.webp",
  "full": "assets/cards/full/41.webp"
 },
 {
  "id": 42,
  "setId": "base1-42",
  "number": "042",
  "nameFr": "Carabaffe",
  "nameEn": "Wartortle",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 70,
  "stage": "Niveau 1",
  "evolveFrom": "Carapuce",
  "illustrator": "Ken Sugimori",
  "description": "Il se cache au fond de l'eau pour guetter sa proie. Ses oreilles sont des gouvernails.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Incolore"
    ],
    "name": "Repli",
    "effect": "Lancez une pièce. Si c'est face, prévenez tous les dégâts infligés à Carabaffe pendant le prochain tour de votre adversaire. (Tout autre effet ou attaque est toujours valide.)"
   },
   {
    "cost": [
     "Eau",
     "Incolore",
     "Incolore"
    ],
    "name": "Morsure",
    "damage": 40
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/42.webp",
  "full": "assets/cards/full/42.webp"
 },
 {
  "id": 43,
  "setId": "base1-43",
  "number": "043",
  "nameFr": "Abra",
  "nameEn": "Abra",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 30,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Son don de télépathie lui permet de sentir le danger et de se téléporter en lieu sûr.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Choc Psy",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/43.webp",
  "full": "assets/cards/full/43.webp"
 },
 {
  "id": 44,
  "setId": "base1-44",
  "number": "044",
  "nameFr": "Bulbizarre",
  "nameEn": "Bulbasaur",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Il a une étrange graine plantée sur son dos. Elle grandit avec lui depuis la naissance.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Plante"
    ],
    "name": "Vampigraine",
    "effect": "À moins que tous les dégâts infligés par cette attaque ne soient prévenus, vous pouvez retirer 1 marqueur de dégâts de Bulbizarre.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/44.webp",
  "full": "assets/cards/full/44.webp"
 },
 {
  "id": 45,
  "setId": "base1-45",
  "number": "045",
  "nameFr": "Chenipan",
  "nameEn": "Caterpie",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Ses petites pattes sont équipées de ventouses, lui permettant de grimper aux murs.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante"
    ],
    "name": "Sécrétion",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/45.webp",
  "full": "assets/cards/full/45.webp"
 },
 {
  "id": 46,
  "setId": "base1-46",
  "number": "046",
  "nameFr": "Salamèche",
  "nameEn": "Charmander",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Il préfère les endroits chauds. En cas de pluie, de la vapeur se forme autour de sa queue.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Griffe",
    "damage": 10
   },
   {
    "cost": [
     "Feu",
     "Incolore"
    ],
    "name": "Flammèche",
    "effect": "Défaussez 1 carte Énergie {R} attachée à Salamèche pour pouvoir utiliser cette attaque.",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/46.webp",
  "full": "assets/cards/full/46.webp"
 },
 {
  "id": 47,
  "setId": "base1-47",
  "number": "047",
  "nameFr": "Taupiqueur",
  "nameEn": "Diglett",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 30,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": "Il vit à un mètre sous la terre et se nourrit de racines. Il apparaît rarement à la surface.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat"
    ],
    "name": "Tunnel",
    "damage": 10
   },
   {
    "cost": [
     "Combat",
     "Combat"
    ],
    "name": "Jet de boue",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/47.webp",
  "full": "assets/cards/full/47.webp"
 },
 {
  "id": 48,
  "setId": "base1-48",
  "number": "048",
  "nameFr": "Doduo",
  "nameEn": "Doduo",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Cet oiseau vole très mal mais court très vite. Il laisse de gigantesques empreintes de pas.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Furie",
    "effect": "Lancez 2 pièces. Cette attaque inflige 10 dégâts multipliés par le nombre de faces.",
    "damage": "10x"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/48.webp",
  "full": "assets/cards/full/48.webp"
 },
 {
  "id": 49,
  "setId": "base1-49",
  "number": "049",
  "nameFr": "Soporifik",
  "nameEn": "Drowzee",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il endort ses ennemis et dévore leurs songes. En mangeant de mauvais rêves, il devient malade.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Écras' Face",
    "damage": 10
   },
   {
    "cost": [
     "Psy",
     "Psy"
    ],
    "name": "Onde Folie",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Confus.",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/49.webp",
  "full": "assets/cards/full/49.webp"
 },
 {
  "id": 50,
  "setId": "base1-50",
  "number": "050",
  "nameFr": "Fantominus",
  "nameEn": "Gastly",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Psy"
  ],
  "hp": 30,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": "Ce Pokémon gazeux plonge ses victimes dans un profond sommeil sans qu'elles s'en aperçoivent.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Psy"
    ],
    "name": "Gaz Soporifique",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Endormi."
   },
   {
    "cost": [
     "Psy",
     "Incolore"
    ],
    "name": "Prélèvement du Destin",
    "effect": "Défaussez 1 carte Énergie {P} attachée à Fantominus pour pouvoir utiliser cette attaque. Si un Pokémon met Fantominus K.O. pendant le prochain tour de votre adversaire, mettez ce Pokémon K.O."
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/50.webp",
  "full": "assets/cards/full/50.webp"
 },
 {
  "id": 51,
  "setId": "base1-51",
  "number": "051",
  "nameFr": "Smogo",
  "nameEn": "Koffing",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Son corps, constitué de gaz toxiques et instables, peut exploser soudainement.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Plante"
    ],
    "name": "Gaz infect",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Empoisonné ; si c'est pile, il est maintenant Confus.",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/51.webp",
  "full": "assets/cards/full/51.webp"
 },
 {
  "id": 52,
  "setId": "base1-52",
  "number": "052",
  "nameFr": "Machoc",
  "nameEn": "Machop",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Il adore la musculation. Il pratique les arts martiaux pour devenir encore plus fort.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat"
    ],
    "name": "Balayage",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/52.webp",
  "full": "assets/cards/full/52.webp"
 },
 {
  "id": 53,
  "setId": "base1-53",
  "number": "053",
  "nameFr": "Magnéti",
  "nameEn": "Magnemite",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": "Il contrôle la gravité pour pouvoir voler. Il attaque avec des Cages-Éclair.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Électrique"
    ],
    "name": "Cage-Éclair",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 10
   },
   {
    "cost": [
     "Électrique",
     "Incolore"
    ],
    "name": "Destruction",
    "effect": "Inflige 10 dégâts à chaque Pokémon sur le Banc de chaque joueur. (Ne pas appliquer la Faiblesse et la Résistance aux Pokémon sur le Banc.) Magneti s'inflige 40 dégâts.",
    "damage": 40
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/53.webp",
  "full": "assets/cards/full/53.webp"
 },
 {
  "id": 54,
  "setId": "base1-54",
  "number": "054",
  "nameFr": "Chrysacier",
  "nameEn": "Metapod",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 70,
  "stage": "Niveau 1",
  "evolveFrom": "Chenipan",
  "illustrator": "Ken Sugimori",
  "description": "Il est vulnérable aux attaques tant que sa carapace fragile expose son corps tendre et mou.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Armure",
    "effect": "Lancez une pièce. Si c'est face, prévenez tous les dégâts infligés à Chrysacier pendant le prochain tour de votre adversaire. (Tout autre effet ou attaque est toujours valide.)"
   },
   {
    "cost": [
     "Plante",
     "Plante"
    ],
    "name": "Para-spore",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/54.webp",
  "full": "assets/cards/full/54.webp"
 },
 {
  "id": 55,
  "setId": "base1-55",
  "number": "055",
  "nameFr": "Nidoran ♂",
  "nameEn": "Nidoran ♂",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Son ouïe très fine l'avertit du danger. Plus ses cornes sont grandes, plus son poison est mortel.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante"
    ],
    "name": "Chanc' Korne",
    "effect": "Lancez une pièce. Si c'est pile, cette attaque est sans effet.",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/55.webp",
  "full": "assets/cards/full/55.webp"
 },
 {
  "id": 56,
  "setId": "base1-56",
  "number": "056",
  "nameFr": "Onix",
  "nameEn": "Onix",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 90,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Les parties en pierre de son corps durcissent pour devenir comme un diamant de couleur noire.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat"
    ],
    "name": "Jet-Pierres",
    "damage": 10
   },
   {
    "cost": [
     "Combat",
     "Combat"
    ],
    "name": "Armure",
    "effect": "Pendant le prochain tour de votre adversaire, à chaque fois que 30 dégâts ou moins sont infligés à Onix (après application de la Faiblesse et de la Résistance), prévenez ces dégâts. (Tout autre effet ou attaque est toujours valide.)"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/56.webp",
  "full": "assets/cards/full/56.webp"
 },
 {
  "id": 57,
  "setId": "base1-57",
  "number": "057",
  "nameFr": "Roucool",
  "nameEn": "Pidgey",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il est souvent vu dans les forêts. Il brasse l'air de ses ailes près du sol pour projeter du sable.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Cyclone",
    "effect": "Si votre adversaire a au moins un Pokémon sur le Banc, il ou elle choisit l'1 d'eux et l'échange avec le Pokémon Défenseur. (Appliquez les dégâts avant d'échanger les Pokémon.)",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/57.webp",
  "full": "assets/cards/full/57.webp"
 },
 {
  "id": 58,
  "setId": "base1-58",
  "number": "058",
  "nameFr": "Pikachu",
  "nameEn": "Pikachu",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Quand plusieurs de ces Pokémon se réunissent, ils provoquent de gigantesques orages.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Rogne",
    "damage": 10
   },
   {
    "cost": [
     "Électrique",
     "Incolore"
    ],
    "name": "Secousse Tonnerre",
    "effect": "Lancez une pièce. Si c'est pile, Pikachu s'inflige 10 dégâts.",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/58.webp",
  "full": "assets/cards/full/58.webp"
 },
 {
  "id": 59,
  "setId": "base1-59",
  "number": "059",
  "nameFr": "Ptitard",
  "nameEn": "Poliwag",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il court mal avec ses petites pattes. Il préfère nager que de se tenir debout.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau"
    ],
    "name": "Pistolet à O",
    "effect": "Inflige 30 dégâts plus 10 dégâts supplémentaires pour chaque Énergie {W} attachée à Ptitard en plus du coût en Énergie de cette attaque. Les Énergies {W} supplémentaires après la seconde ne comptent pas.",
    "damage": "10+"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/59.webp",
  "full": "assets/cards/full/59.webp"
 },
 {
  "id": 60,
  "setId": "base1-60",
  "number": "060",
  "nameFr": "Ponyta",
  "nameEn": "Ponyta",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Ses sabots sont plus résistants que le diamant. Il peut aplatir n'importe quoi en le piétinant.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore",
     "Incolore"
    ],
    "name": "Ruade",
    "damage": 20
   },
   {
    "cost": [
     "Feu",
     "Feu"
    ],
    "name": "Queue de flamme",
    "damage": 30
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/60.webp",
  "full": "assets/cards/full/60.webp"
 },
 {
  "id": 61,
  "setId": "base1-61",
  "number": "061",
  "nameFr": "Rattata",
  "nameEn": "Rattata",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Incolore"
  ],
  "hp": 30,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Sa morsure est très puissante. Petit et rapide, on en voit un peu partout.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Morsure",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/61.webp",
  "full": "assets/cards/full/61.webp"
 },
 {
  "id": 62,
  "setId": "base1-62",
  "number": "062",
  "nameFr": "Sabelette",
  "nameEn": "Sandshrew",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Combat"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il s'enterre dans les régions arides et désertiques. Il émerge seulement pour chasser.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Combat"
    ],
    "name": "Jet de Sable",
    "effect": "Si le Pokémon Défenseur essaie d'attaquer pendant le prochain tour de votre adversaire, votre adversaire doit lancer une pièce. Si c'est pile, l'attaque est sans effet.",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/62.webp",
  "full": "assets/cards/full/62.webp"
 },
 {
  "id": 63,
  "setId": "base1-63",
  "number": "063",
  "nameFr": "Carapuce",
  "nameEn": "Squirtle",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Son dos durcit avec l'âge et devient une super carapace. Il peut cracher des jets d'écume.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau"
    ],
    "name": "Écume",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 10
   },
   {
    "cost": [
     "Eau",
     "Incolore"
    ],
    "name": "Repli",
    "effect": "Lancez une pièce. Si c'est face, prévenez tous les dégâts infligés à Carapuce pendant le prochain tour de votre adversaire. (Tout autre effet ou attaque est toujours valide.)"
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/63.webp",
  "full": "assets/cards/full/63.webp"
 },
 {
  "id": 64,
  "setId": "base1-64",
  "number": "064",
  "nameFr": "Staross",
  "nameEn": "Starmie",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 60,
  "stage": "Niveau 1",
  "evolveFrom": "Stari",
  "illustrator": "Keiji Kinebuchi",
  "description": "Son cœur brille des couleurs de l'arc-en-ciel. On raconte que c'est une pierre précieuse.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau",
     "Eau"
    ],
    "name": "Soin",
    "effect": "Défaussez 1 carte Énergie {W} attachée à Staross pour pouvoir utiliser cette attaque. Retirez tous les marqueurs de dégâts sur Staross."
   },
   {
    "cost": [
     "Eau",
     "Incolore",
     "Incolore"
    ],
    "name": "Étoile gelante",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/64.webp",
  "full": "assets/cards/full/64.webp"
 },
 {
  "id": 65,
  "setId": "base1-65",
  "number": "065",
  "nameFr": "Stari",
  "nameEn": "Staryu",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Eau"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": "Un Pokémon bien curieux qui peut régénérer ses appendices sectionnés lors d'un combat.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Eau"
    ],
    "name": "Gifle",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/65.webp",
  "full": "assets/cards/full/65.webp"
 },
 {
  "id": 66,
  "setId": "base1-66",
  "number": "066",
  "nameFr": "Saquedeneu",
  "nameEn": "Tangela",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Son corps est recouvert de lianes similaires à des algues. Elles bougent quand il marche.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante",
     "Incolore"
    ],
    "name": "Étreinte",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Paralysé.",
    "damage": 20
   },
   {
    "cost": [
     "Plante",
     "Plante",
     "Plante"
    ],
    "name": "Poudre Toxik",
    "effect": "Le Pokémon Défenseur est maintenant Empoisonné.",
    "damage": 20
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/66.webp",
  "full": "assets/cards/full/66.webp"
 },
 {
  "id": 67,
  "setId": "base1-67",
  "number": "067",
  "nameFr": "Voltorbe",
  "nameEn": "Voltorb",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Électrique"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": "Vivant dans les centrales, ce Pokémon survolté est souvent confondu avec une Poké Ball.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Incolore"
    ],
    "name": "Charge",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/67.webp",
  "full": "assets/cards/full/67.webp"
 },
 {
  "id": 68,
  "setId": "base1-68",
  "number": "068",
  "nameFr": "Goupix",
  "nameEn": "Vulpix",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Feu"
  ],
  "hp": 50,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": "Il n'a qu'une seule queue à la naissance. Sa queue se divise à la pointe au fil des ans.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Feu",
     "Feu"
    ],
    "name": "Onde Folie",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Confus.",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/68.webp",
  "full": "assets/cards/full/68.webp"
 },
 {
  "id": 69,
  "setId": "base1-69",
  "number": "069",
  "nameFr": "Aspicot",
  "nameEn": "Weedle",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Pokémon",
  "types": [
   "Plante"
  ],
  "hp": 40,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Mitsuhiro Arita",
  "description": "Il se nourrit de feuilles dans les forêts. L'aiguillon sur son front est empoisonné.",
  "abilities": [],
  "attacks": [
   {
    "cost": [
     "Plante"
    ],
    "name": "Dard-Venin",
    "effect": "Lancez une pièce. Si c'est face, le Pokémon Défenseur est maintenant Empoisonné",
    "damage": 10
   }
  ],
  "effect": null,
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/69.webp",
  "full": "assets/cards/full/69.webp"
 },
 {
  "id": 70,
  "setId": "base1-70",
  "number": "070",
  "nameFr": "Peluche Mélofée",
  "nameEn": "Clefairy Doll",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": 10,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Jouez Peluche Mélofée comme un Pokémon de base. Lorsqu'il est en jeu, Peluche Mélofée compte comme un Pokémon (au lieu d'une carte Dresseur). Peluche Mélofée n'a pas d'attaque, ne peut pas battre en retraite, et ne peut pas être Endormi, Confus, Paralysé ou Empoisonné. Si Peluche Mélofée est mis K.O., il ne compte pas comme un Pokémon mis K.O. À tout moment pendant votre tour et avant votre attaque, vous pouvez défausser Peluche Mélofée.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/70.webp",
  "full": "assets/cards/full/70.webp"
 },
 {
  "id": 71,
  "setId": "base1-71",
  "number": "071",
  "nameFr": "Recherche informatique",
  "nameEn": "Computer Search",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Défaussez 2 des autres cartes de votre main pour chercher n'importe quelle carte dans votre deck et la placer dans votre main. Ensuite, mélangez votre deck.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/71.webp",
  "full": "assets/cards/full/71.webp"
 },
 {
  "id": 72,
  "setId": "base1-72",
  "number": "072",
  "nameFr": "Vaporisateur rétrograde",
  "nameEn": "Devolution Spray",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Choisissez 1 de vos propres Pokémon en jeu et un Niveau d'évolution. Défaussez toutes les cartes Évolution de ce stade ou supérieur attachée(s) à ce Pokémon. Ce Pokémon n'est plus Endormi, Confus, Paralysé, Empoisonné ou tout autre effet résultant d'une attaque (comme si vous veniez juste de le faire évoluer).",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/72.webp",
  "full": "assets/cards/full/72.webp"
 },
 {
  "id": 73,
  "setId": "base1-73",
  "number": "073",
  "nameFr": "Faux Professeur Chen",
  "nameEn": "Impostor Professor Oak",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Votre adversaire mélange sa main avec son deck, puis pioche 7 cartes.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/73.webp",
  "full": "assets/cards/full/73.webp"
 },
 {
  "id": 74,
  "setId": "base1-74",
  "number": "074",
  "nameFr": "Récupérateur",
  "nameEn": "Item Finder",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Défaussez 2 des autres cartes de votre main pour placer une carte Dresseur de votre pile de défausse dans votre main.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/74.webp",
  "full": "assets/cards/full/74.webp"
 },
 {
  "id": 75,
  "setId": "base1-75",
  "number": "075",
  "nameFr": "Fillette",
  "nameEn": "Lass",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Vous révélez votre main ainsi que votre adversaire, puis mélangez toutes les cartes Dresseur de vos mains dans vos decks respectifs.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/75.webp",
  "full": "assets/cards/full/75.webp"
 },
 {
  "id": 76,
  "setId": "base1-76",
  "number": "076",
  "nameFr": "Éleveur de Pokémon",
  "nameEn": "Pokémon Breeder",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Placez une carte Évolution de Niveau 2 de votre main sur le Pokémon de base correspondant. Vous ne pouvez jouer cette carte que quand il vous serait possible de faire évoluer ce Pokémon de toute façon.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/76.webp",
  "full": "assets/cards/full/76.webp"
 },
 {
  "id": 77,
  "setId": "base1-77",
  "number": "077",
  "nameFr": "Marchand de Pokémon",
  "nameEn": "Pokémon Trader",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Échangez 1 carte Pokémon de base ou Évolution de votre main contre 1 carte Pokémon de base ou Évolution de votre deck. Montrez les deux cartes à votre adversaire. Ensuite, mélangez votre deck.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/77.webp",
  "full": "assets/cards/full/77.webp"
 },
 {
  "id": 78,
  "setId": "base1-78",
  "number": "078",
  "nameFr": "Rappel",
  "nameEn": "Scoop Up",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Choisissez 1 de vos Pokémon en jeu et reprenez sa carte Pokémon de base dans votre main. (Défaussez toutes les cartes attachées à cette carte.)",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/78.webp",
  "full": "assets/cards/full/78.webp"
 },
 {
  "id": 79,
  "setId": "base1-79",
  "number": "079",
  "nameFr": "Double Suppression d'Énergie",
  "nameEn": "Super Energy Removal",
  "rarity": "rare",
  "rarityLabel": "Rare",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Défaussez 1 carte Énergie attachée à 1 de vos propres Pokémon et choisissez 1 Pokémon de votre adversaire et jusqu'à 2 cartes Énergie attachées à ce Pokémon. Défaussez ces cartes Énergie.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/79.webp",
  "full": "assets/cards/full/79.webp"
 },
 {
  "id": 80,
  "setId": "base1-80",
  "number": "080",
  "nameFr": "Défenseur",
  "nameEn": "Defender",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Attachez Defender à 1 de vos Pokémon. À la fin du prochain tour de votre adversaire, défaussez Defender. Les dégâts infligés à ce Pokémon par des attaques sont réduits de 20 (après application de la Faiblesse et de la Résistance).",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/80.webp",
  "full": "assets/cards/full/80.webp"
 },
 {
  "id": 81,
  "setId": "base1-81",
  "number": "081",
  "nameFr": "Sauvegarde d'Énergie",
  "nameEn": "Energy Retrieval",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Ajoutez à votre main jusqu'à 2 cartes Énergie de base de votre pile de défausse.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/81.webp",
  "full": "assets/cards/full/81.webp"
 },
 {
  "id": 82,
  "setId": "base1-82",
  "number": "082",
  "nameFr": "Guérison Totale",
  "nameEn": "Full Heal",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Votre Pokémon actif n'est plus Endormi, Confus, Paralysé ou Empoisonné.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/82.webp",
  "full": "assets/cards/full/82.webp"
 },
 {
  "id": 83,
  "setId": "base1-83",
  "number": "083",
  "nameFr": "Entretien",
  "nameEn": "Maintenance",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Mélangez 2 des autres cartes de votre main avec votre deck pour piocher une carte.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/83.webp",
  "full": "assets/cards/full/83.webp"
 },
 {
  "id": 84,
  "setId": "base1-84",
  "number": "084",
  "nameFr": "PlusPower",
  "nameEn": "PlusPower",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Attachez PlusPower à votre Pokémon actif. À la fin de votre tour, défaussez PlusPower. Si l'attaque de ce Pokémon inflige des dégâts au Pokémon Défenseur (après application de la Faiblesse et de la Résistance), l'attaque inflige 10 dégâts supplémentaires au Pokémon Défenseur.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/84.webp",
  "full": "assets/cards/full/84.webp"
 },
 {
  "id": 85,
  "setId": "base1-85",
  "number": "085",
  "nameFr": "Centre Pokémon",
  "nameEn": "Pokémon Center",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Retirez tous les marqueurs de dégâts de tous vos propres Pokémon ayant des marqueurs de dégâts sur eux, puis défaussez toutes les cartes Énergie attachées à ces Pokémon.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/85.webp",
  "full": "assets/cards/full/85.webp"
 },
 {
  "id": 86,
  "setId": "base1-86",
  "number": "086",
  "nameFr": "Flûte Pokémon",
  "nameEn": "Pokémon Flute",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Choisissez 1 carte Pokémon de base dans la pile de défausse de votre adversaire et placez-la sur son Banc. (Vous ne pouvez pas jouer Flûte Pokémon si le Banc de votre adversaire est plein).",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/86.webp",
  "full": "assets/cards/full/86.webp"
 },
 {
  "id": 87,
  "setId": "base1-87",
  "number": "087",
  "nameFr": "Pokédex",
  "nameEn": "Pokédex",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Regardez jusqu'à 5 des 5 premières cartes du dessus de votre deck et triez-les comme bon vous semble.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/87.webp",
  "full": "assets/cards/full/87.webp"
 },
 {
  "id": 88,
  "setId": "base1-88",
  "number": "088",
  "nameFr": "Professeur Chen",
  "nameEn": "Professor Oak",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Défaussez-vous de votre main, puis piochez 7 cartes.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/88.webp",
  "full": "assets/cards/full/88.webp"
 },
 {
  "id": 89,
  "setId": "base1-89",
  "number": "089",
  "nameFr": "Réanimation",
  "nameEn": "Revive",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Placez 1 carte Pokémon de base de votre pile de défausse sur votre Banc. Placez sur lui un nombre de marqueurs de dégâts égal à la moitié de ses PV (arrondis à la dizaine inférieure la plus proche). (Vous ne pouvez pas jouer Réanimation si votre Banc est plein.)",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/89.webp",
  "full": "assets/cards/full/89.webp"
 },
 {
  "id": 90,
  "setId": "base1-90",
  "number": "090",
  "nameFr": "Super Potion",
  "nameEn": "Super Potion",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Défaussez 1 carte Énergie attachée à 1 de vos propres Pokémon afin de retirer jusqu'à 4 marqueurs de dégâts de ce Pokémon.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/90.webp",
  "full": "assets/cards/full/90.webp"
 },
 {
  "id": 91,
  "setId": "base1-91",
  "number": "091",
  "nameFr": "Léo",
  "nameEn": "Bill",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Ken Sugimori",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Piochez 2 cartes.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/91.webp",
  "full": "assets/cards/full/91.webp"
 },
 {
  "id": 92,
  "setId": "base1-92",
  "number": "092",
  "nameFr": "Suppression d'Énergie",
  "nameEn": "Energy Removal",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Choisissez 1 carte Énergie attachée à 1 des Pokémon de votre adversaire et défaussez-la.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/92.webp",
  "full": "assets/cards/full/92.webp"
 },
 {
  "id": 93,
  "setId": "base1-93",
  "number": "093",
  "nameFr": "Rafale de vent",
  "nameEn": "Gust of Wind",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Choisissez 1 Pokémon du Banc votre adversaire et échangez-le avec son Pokémon actif.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/93.webp",
  "full": "assets/cards/full/93.webp"
 },
 {
  "id": 94,
  "setId": "base1-94",
  "number": "094",
  "nameFr": "Potion",
  "nameEn": "Potion",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Retirez jusqu'à 2 marqueurs de dégâts d'1 de vos Pokémon.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/94.webp",
  "full": "assets/cards/full/94.webp"
 },
 {
  "id": 95,
  "setId": "base1-95",
  "number": "095",
  "nameFr": "Transfert",
  "nameEn": "Switch",
  "rarity": "common",
  "rarityLabel": "Commune",
  "category": "Dresseur",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Échangez 1 Pokémon de votre Banc avec votre Pokémon actif.",
  "rules": [],
  "energyType": null,
  "thumb": "assets/cards/thumb/95.webp",
  "full": "assets/cards/full/95.webp"
 },
 {
  "id": 96,
  "setId": "base1-96",
  "number": "096",
  "nameFr": "Double Énergie Incolore",
  "nameEn": "Double Colorless Energy",
  "rarity": "uncommon",
  "rarityLabel": "Peu commune",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": null,
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": "Fournit {C}{C} énergies. Ne compte pas comme une carte Énergie de base.",
  "rules": [],
  "energyType": "Spécial",
  "thumb": "assets/cards/thumb/96.webp",
  "full": "assets/cards/full/96.webp"
 },
 {
  "id": 97,
  "setId": "base1-97",
  "number": "097",
  "nameFr": "Énergie Combat",
  "nameEn": "Fighting Energy",
  "rarity": "energy",
  "rarityLabel": "Énergie de base",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": null,
  "rules": [],
  "energyType": "De base",
  "thumb": "assets/cards/thumb/97.webp",
  "full": "assets/cards/full/97.webp"
 },
 {
  "id": 98,
  "setId": "base1-98",
  "number": "098",
  "nameFr": "Énergie Feu",
  "nameEn": "Fire Energy",
  "rarity": "energy",
  "rarityLabel": "Énergie de base",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": null,
  "rules": [],
  "energyType": "De base",
  "thumb": "assets/cards/thumb/98.webp",
  "full": "assets/cards/full/98.webp"
 },
 {
  "id": 99,
  "setId": "base1-99",
  "number": "099",
  "nameFr": "Énergie Plante",
  "nameEn": "Grass Energy",
  "rarity": "energy",
  "rarityLabel": "Énergie de base",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": null,
  "rules": [],
  "energyType": "De base",
  "thumb": "assets/cards/thumb/99.webp",
  "full": "assets/cards/full/99.webp"
 },
 {
  "id": 100,
  "setId": "base1-100",
  "number": "100",
  "nameFr": "Énergie Électrique",
  "nameEn": "Lightning Energy",
  "rarity": "energy",
  "rarityLabel": "Énergie de base",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": null,
  "rules": [],
  "energyType": "De base",
  "thumb": "assets/cards/thumb/100.webp",
  "full": "assets/cards/full/100.webp"
 },
 {
  "id": 101,
  "setId": "base1-101",
  "number": "101",
  "nameFr": "Énergie Psy",
  "nameEn": "Psychic Energy",
  "rarity": "energy",
  "rarityLabel": "Énergie de base",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": null,
  "rules": [],
  "energyType": "De base",
  "thumb": "assets/cards/thumb/101.webp",
  "full": "assets/cards/full/101.webp"
 },
 {
  "id": 102,
  "setId": "base1-102",
  "number": "102",
  "nameFr": "Énergie Eau",
  "nameEn": "Water Energy",
  "rarity": "energy",
  "rarityLabel": "Énergie de base",
  "category": "Énergie",
  "types": [],
  "hp": null,
  "stage": "Base",
  "evolveFrom": null,
  "illustrator": "Keiji Kinebuchi",
  "description": null,
  "abilities": [],
  "attacks": [],
  "effect": null,
  "rules": [],
  "energyType": "De base",
  "thumb": "assets/cards/thumb/102.webp",
  "full": "assets/cards/full/102.webp"
 }
];
