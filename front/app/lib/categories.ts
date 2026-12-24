import type { Category } from '../../shared/types/category'
import { normalize } from './text'

export const categoryNames: Record<Category, string> = {
  meat: 'Viande',
  poultry: 'Volaille',
  fish: 'Poisson',
  vegetables: 'Légumes',
  fruits: 'Fruits',
  homemade: 'Plats maison',
  bread: 'Pain et viennoiseries',
  desserts: 'Desserts et glaces',
  herbs: 'Herbes',
  other: 'Autres',
}

/** Mots qui trahissent une catégorie, au singulier et sans accents. */
const KEYWORDS: Record<Exclude<Category, 'other'>, string> = {
  meat: 'steak, viande, filet mignon, boeuf, bifteck, entrecote, bavette, bourguignon, porc, roti, cote, cotelette, veau, escalope, agneau, gigot, mouton, saucisse, merguez, chipolata, lardon, bacon, jambon, lapin, foie, boudin, andouillette, gibier, chevreuil, sanglier',
  poultry: 'poulet, volaille, dinde, canard, magret, pintade, caille, oie, coq, nugget, escalope de poulet, escalope de dinde, roti de dinde, saucisse de volaille, foie gras',
  fish: 'poisson, surimi, saumon, cabillaud, colin, merlu, lieu, thon, truite, bar, dorade, sardine, maquereau, sole, lotte, fruits de mer, crevette, gambas, moule, saint jacques, noix de saint jacques, calamar, encornet, poulpe, crabe, steak de thon',
  vegetables: 'legume, haricot, pois, petit pois, epinard, carotte, brocoli, chou, choux, chou fleur, courgette, aubergine, poivron, poireau, oignon, echalote, champignon, cepe, tomate, courge, potiron, butternut, potimarron, mais, feve, artichaut, asperge, navet, celeri, blette, pomme de terre, frite, potatoes, edamame, avocat, ail',
  fruits: 'fruit, framboise, fraise, myrtille, mure, cassis, groseille, cerise, mangue, ananas, banane, abricot, peche, prune, mirabelle, pomme, poire, rhubarbe, figue, raisin, melon, citron',
  homemade: 'soupe, pizza, veloute, sauce, gratin, lasagne, curry, chili, ragout, blanquette, boeuf bourguignon, pot au feu, hachis, couscous, tajine, ratatouille, puree, quiche, cannelloni, risotto, bolognaise, bouillon, paella, moussaka, cassoulet, daube, plat, reste, compote, pain de viande, houmous, falafel, farce, tomate farcie, coq au vin, poulet basquaise',
  bread: 'pain, baguette, croissant, brioche, viennoiserie, pain au chocolat, pain au lait, bun, bagel, focaccia, naan, wrap, tortilla, muffin anglais, pate a pizza, pate brisee, pate feuilletee, pate sablee',
  desserts: 'glace, batonnet glace, sorbet, dessert, gateau, tarte, buche, fondant, moelleux, cookie, brownie, muffin, crepe, gaufre, eclair, macaron, profiterole, esquimau, cheesecake, chocolat, pate a cookie',
  herbs: 'herbe, basilic, persil, coriandre, ciboulette, menthe, aneth, estragon, thym, romarin, laurier, gingembre',
}

const singular = (text: string) => normalize(text).split(' ').map(word => word.length > 3 ? word.replace(/[sx]$/, '') : word).join(' ')

const keywords = Object.entries(KEYWORDS).flatMap(([category, words]) =>
  words.split(',').map(word => ({ category: category as Category, word: ` ${singular(word)} ` })))

/**
 * Devine la catégorie d'après le nom. Le premier mot reconnu compte : une « soupe de poulet » est un plat maison.
 * À la même place, l'expression la plus longue gagne : « pommes de terre » n'est pas un fruit.
 */
export function guessCategory(name: string): Category {
  const text = ` ${singular(name)} `
  let best = { category: 'other' as Category, position: Infinity, length: 0 }
  for (const { category, word } of keywords) {
    const position = text.indexOf(word)
    if (position === -1) continue
    if (position < best.position || (position === best.position && word.length > best.length)) {
      best = { category, position, length: word.length }
    }
  }

  return best.category
}
