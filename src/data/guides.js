// What each guide carries besides its copy: the photographs (real site images only, alt text
// written from the photo), where they sit, and the schema the article points at. Keyed by the
// guide's slug. The copy itself is design/copy/guides/<slug>.md. Section keys are the Markdown's
// ## headings exactly; src/lib/guides.js fails the build if one stops matching, so a retitled
// section cannot silently lose its photo. See DESIGN-DEBT.md entry 145.
import business from './business.json';
import { HOURS_NOV16, MAPS_URL, PHOTOS, photoSrcset } from '../lib/kit.js';

const MENU_ITEM_ID = business.siteUrl + '/birria-ramen#menuitem';   // defined on /birria-ramen, never redefined
const RESTAURANT_ID = business.siteUrl + '/#restaurant';

// the author's portrait, for the "About this guide" section of a guide Roberto signs
const ROBERTO_PORTRAIT = { src: '/images/site/brother-ricardo.webp', w: 920, h: 1446, ratio: '4 / 5', pos: '50% 30%', max: 320, alt: "Roberto Rivas, co-owner of Señor Tequila's, arms crossed outside the restaurant", caption: 'Roberto H. Rivas, co-owner.' };

// The photo on a Related card, by the page it links to (entry 197). A card that links to another
// guide uses that guide's own hero. Pick one that no guide linking here already shows.
const RELATED = {
  '/happy-hour': PHOTOS.happyHourBoard,
  '/mexican-restaurant-gaithersburg-md': PHOTOS.barLongTable,
  '/private-parties': PHOTOS.platters,
  '/family-friendly': PHOTOS.cheesePull,
  '/friendsgiving': PHOTOS.longTable,
  '/birria-tacos': PHOTOS.quesabirriaDip,
};
export function relatedPhoto(href) {
  const p = RELATED[href];
  if (p) return { ...p, srcset: photoSrcset(p) };
  const hero = GUIDES[href.replace('/guides/', '')]?.hero;
  if (!hero) throw new Error(`Related card: no photo for ${href} in src/data/guides.js`);
  return hero;
}

export const GUIDES = {
  'what-is-birria-ramen': {
    hero: {
      src: '/images/dishes/birria-ramen.jpg', w: 1265, h: 929,
      srcset: '/images/dishes/birria-ramen-800.webp 800w, /images/dishes/birria-ramen.jpg 1265w',
      alt: 'A bowl of birria ramen: noodles in red consommé with shredded birria beef, corn, sliced radish and cilantro, limes on the side',
    },
    sections: {
      'Birria vs Birria Ramen vs Birria Tacos': [
        { src: '/images/dishes/quesabirrias-hero.jpg', w: 1588, h: 751, alt: 'Quesabirria tacos topped with radish and cilantro, with cups of consommé and salsa and wedges of lime' },
      ],
      'Fifteen Recipes and the Trunk of a Car': [
        { src: '/images/site/brothers.jpg', w: 1600, h: 1600, ratio: '4 / 3', alt: "Alex and Roberto Rivas, the brothers who own Señor Tequila's, laughing together in the dining room in front of a painted mural, one in a chef's apron" },
      ],
      // the three /birria-ramen uses
      'What to Drink With It': [
        { src: '/images/site/drinks/michelada.webp', w: 600, h: 600, alt: 'A michelada in a glass mug with a chili-salt rim, a tamarind stick and a lime wheel' },
        { src: '/images/site/drinks/mexican-coke.webp', w: 600, h: 600, alt: 'A cold Mexican Coca-Cola in the glass bottle' },
        { src: '/images/site/drinks/negra-modelo.webp', w: 600, h: 600, alt: 'A cold bottle of Negra Modelo' },
      ],
    },
    schema: { about: { '@id': MENU_ITEM_ID }, mentions: [{ '@id': MENU_ITEM_ID }] },
    // the copy repeats these business facts, so a change in business.json stops the build
    facts: { street: '20021 Century Blvd', phone: '301-569-4574', hours: business.hours },
  },
  'holiday-party-germantown-md': {
    hero: {
      src: '/images/site/international-room-long-tables.webp', w: 1600, h: 900,
      srcset: '/images/site/international-room-long-tables-800.webp 800w, /images/site/international-room-long-tables.webp 1600w',
      alt: 'The International Room set for a party: long tables of hand-painted chairs, a turquoise wall hung with painted masks, and a buffet line with chafing dishes on a striped runner',
    },
    sections: {
      'Headcount to Room Size': [
        { src: '/images/site/mexican-room.webp', w: 1400, h: 933, alt: 'The Mexican Room set for dinner: long tables, painted wooden chairs, a star lantern and hand-painted portraits on the walls' },
      ],
      'Company Holiday Party Ideas That Work in a Restaurant': [
        { src: '/images/site/addon-mariachi-ensemble.jpg', w: 1600, h: 900, alt: 'A seven-piece mariachi in black and silver charro suits playing between the tables' },
      ],
      // the gift box photo /holiday-parties uses
      "Why Groups Choose Señor Tequila's": [
        { src: '/images/site/holiday-gift-box.webp', w: 1000, h: 1000, ratio: '4 / 3', alt: 'A pyramid of 24 numbered holiday gift boxes in kraft paper, each printed with a Christmas design: a tree, stockings, mittens, reindeer, a gingerbread man, a snowman' },
      ],
    },
    // prices and the capacity table are not Offers here: those belong to /holiday-parties and /private-parties
    schema: { about: { '@id': RESTAURANT_ID } },
    facts: { street: '20021 Century Blvd', phone: '301-569-4574' },
  },
  // ---- the 16 November batch: built to PAGE-TEMPLATES 4.4 (`blueprint`), DESIGN-DEBT.md entry 166.
  // Each photo carries a caption, which is also its title attribute; `cta` is the closing pair of
  // buttons and the first one is the mid-article card's button.
  'super-bowl-germantown-md': {
    blueprint: true,
    hero: {
      src: '/images/site/friendsgiving/friendsgiving-full-bar-area.webp', w: 1600, h: 1069,
      srcset: '/images/site/friendsgiving/friendsgiving-full-bar-area-800.webp 800w, /images/site/friendsgiving/friendsgiving-full-bar-area.webp 1600w',
      alt: 'The bar area full from end to end, football on the TVs either side of the glowing back bar, flowers and lanterns overhead',
    },
    sections: {
      'Three ways to watch in Germantown': [
        { src: '/images/site/game-day-jerseys-1.webp', w: 720, h: 900, alt: 'Three friends at the bar in Ravens and Commanders jerseys, one holding a football', caption: 'Game day in the bar area.' },
        { src: '/images/site/game-day-jerseys-2.webp', w: 720, h: 900, alt: 'A guest in a Washington shirt cheering with her hands up as the bar celebrates a play' },
        { src: '/images/site/game-day-jerseys-4.webp', w: 720, h: 900, alt: 'A table of fans raising their drinks over wings, nachos and a football' },
      ],
      "The room at Señor Tequila's": [
        { src: '/images/site/dining-room-night.webp', w: 1500, h: 880, srcset: '/images/site/dining-room-night-800.webp 800w, /images/site/dining-room-night.webp 1500w', alt: 'The bar area on a busy night: guests at painted tables under a flower ceiling and woven lanterns, the lit heart-shaped back bar and TVs along the wall', caption: 'The bar area: 108 seats and 13-plus TVs.' },
      ],
      'What to order for the game': [
        { src: '/images/dishes/tacos-cinco-mamalones.jpg', w: 1579, h: 1201, ratio: '1 / 1', srcset: '/images/dishes/tacos-cinco-mamalones-800.webp 800w, /images/dishes/tacos-cinco-mamalones.jpg 1579w', alt: 'Five street tacos with different fillings around three salsas, with cucumber, radish and lime', caption: 'Cinco Mamalones, Birria Fries and Chicken Wings.' },
        { src: '/images/dishes/birria-fries.jpg', w: 1600, h: 871, ratio: '1 / 1', srcset: '/images/dishes/birria-fries-800.webp 800w, /images/dishes/birria-fries.jpg 1600w', alt: 'Fries under shredded birria and white queso on a long plate, with a cup of consommé behind' },
        { src: '/images/dishes/mexican-chicken-wings.jpg', w: 1253, h: 1050, ratio: '1 / 1', srcset: '/images/dishes/mexican-chicken-wings-800.webp 800w, /images/dishes/mexican-chicken-wings.jpg 1253w', alt: 'Bone-in chicken wings in a wire basket with two dipping sauces, carrot and celery sticks' },
      ],
    },
    schema: { about: { '@id': RESTAURANT_ID } },
    cta: [{ label: 'See Game Day', href: '/game-day' }, { label: "Valentine's Day Dinner", href: '/valentines-day' }],
    facts: { street: '20021 Century Blvd', phone: '301-569-4574' },
  },
  'vegetarian-mexican-food-germantown': {
    blueprint: true,
    hero: {
      src: '/images/dishes/enchiladas-de-espinaca.jpg', w: 1600, h: 849,
      srcset: '/images/dishes/enchiladas-de-espinaca-800.webp 800w, /images/dishes/enchiladas-de-espinaca.jpg 1600w',
      alt: 'Spinach and cheese enchiladas in yellow squash blossom cream sauce with queso fresco, crema and micro greens',
    },
    sections: {
      'The vegetarian mains': [
        { src: '/images/dishes/vegetarian-burrito.jpg', w: 1592, h: 1116, ratio: '1 / 1', alt: 'A garden burrito under flor de calabaza sauce and sour cream', caption: 'The Garden Burrito and Quesa Veggie Tacos.' },
        { src: '/images/dishes/quesaveggies.jpg', w: 1540, h: 951, ratio: '1 / 1', alt: 'Quesa veggie tacos with radish and two dipping sauces' },
      ],
      'Vegetarian starters and sides': [
        { src: '/images/dishes/guacamole.jpg', w: 1530, h: 900, ratio: '1 / 1', srcset: '/images/dishes/guacamole-800.webp 800w, /images/dishes/guacamole.jpg 1530w', alt: 'A bowl of fresh guacamole with tomato and onion, ringed by tortilla chips', caption: 'Guacamole and Esquites.' },
        { src: '/images/dishes/esquites.jpg', w: 1600, h: 1067, ratio: '1 / 1', srcset: '/images/dishes/esquites-800.webp 800w, /images/dishes/esquites.jpg 1600w', alt: 'A bowl of grilled street corn with cotija, chili powder, cilantro and a lime wedge' },
      ],
      'Meatless Fridays: the seafood': [
        { src: '/images/dishes/fridas-salmon.jpg', w: 1556, h: 1151, ratio: '4 / 3', srcset: '/images/dishes/fridas-salmon-800.webp 800w, /images/dishes/fridas-salmon.jpg 1556w', alt: 'A grilled salmon fillet under yellow flor de calabaza sauce with rice, grilled zucchini and squash', caption: "Frida's Salmon." },
      ],
      'Dessert is all vegetarian': [
        { src: '/images/dishes/volcan-de-xocolate.jpg', w: 1600, h: 910, srcset: '/images/dishes/volcan-de-xocolate-800.webp 800w, /images/dishes/volcan-de-xocolate.jpg 1600w', alt: 'A warm chocolate cake topped with vanilla ice cream, chocolate sauce and candied pecans', caption: 'The Volcán de Xocolate.' },
      ],
    },
    schema: { about: { '@id': RESTAURANT_ID } },
    cta: [{ label: 'See the Full Menu', href: '/menu' }, { label: 'Reserve a Table', href: business.reserveUrl, external: true }],
    // the closing section repeats the weekly hours
    facts: { street: '20021 Century Blvd', phone: '301-569-4574', hours: HOURS_NOV16, reviews: { rating: 4.6, moreThan: 5700 } },
  },
  // ---- 16 December: two more blueprint guides, DESIGN-DEBT.md entry 186
  'pozole-rojo-vs-pozole-verde': {
    blueprint: true,
    hero: {
      src: '/images/site/dish-pozole-lg.webp', w: 1254, h: 1254,
      alt: 'A black bowl of red pozole with pieces of pork, beside a small bowl of shredded cabbage and sliced radish, lime wedges and a stack of tostadas',
    },
    sections: {
      'Which one should you try?': [
        { src: '/images/dishes/quesabirrias-hero.jpg', w: 1588, h: 751, srcset: '/images/dishes/quesabirrias-hero-800.webp 800w, /images/dishes/quesabirrias-hero.jpg 1588w', alt: 'Quesabirria tacos topped with radish and cilantro, with cups of consommé and salsa and wedges of lime', caption: 'Quesabirria tacos with consommé for dipping.' },
      ],
      'Pozole and the holidays': [
        { src: '/images/site/catering-hero.jpg', w: 1672, h: 941, alt: 'A taco catering table: rows of tacos on wooden boards, bowls of salsa, radish and lime, and trays of carne asada, al pastor and chicken behind', caption: 'Catering needs 48 hours\' notice.' },
      ],
      'Where we are': [
        { src: '/images/site/exterior-dusk.webp', w: 1058, h: 595, srcset: '/images/site/exterior-dusk-800.webp 800w, /images/site/exterior-dusk.webp 1058w', alt: "The front of Señor Tequila's at dusk: the lit green sign over the entrance, mariachi statues by the door and string lights over the patio", caption: "Señor Tequila's on Century Boulevard." },
      ],
    },
    schema: { about: { '@id': RESTAURANT_ID } },
    cta: [{ label: 'See the Quesabirria Tacos', href: '/birria-tacos' }, { label: 'See the Full Menu', href: '/menu' }],
    facts: { street: '20021 Century Blvd', phone: '301-569-4574' },
  },
  'nfl-playoffs-germantown-md': {
    blueprint: true,
    hero: {
      src: '/images/site/bar-tvs-sports.webp', w: 1600, h: 1069,
      srcset: '/images/site/bar-tvs-sports-800.webp 800w, /images/site/bar-tvs-sports.webp 1600w',
      alt: 'A full bar area with football and basketball on the two big TVs either side of the glowing heart-shaped back bar, under a flower ceiling and woven lanterns',
    },
    sections: {
      'Where to sit': [
        { src: '/images/site/dining-room-night.webp', w: 1500, h: 880, srcset: '/images/site/dining-room-night-800.webp 800w, /images/site/dining-room-night.webp 1500w', alt: 'The bar area on a busy night: guests at painted tables under a flower ceiling and woven lanterns, the lit heart-shaped back bar and TVs along the wall', caption: 'The bar area: 108 seats and more than 13 TVs.' },
      ],
      'What to order for the game': [
        { src: '/images/dishes/tacos-cinco-mamalones.jpg', w: 1579, h: 1201, ratio: '1 / 1', srcset: '/images/dishes/tacos-cinco-mamalones-800.webp 800w, /images/dishes/tacos-cinco-mamalones.jpg 1579w', alt: 'Five street tacos with different fillings around three salsas, with cucumber, radish and lime', caption: 'Cinco Mamalones, Quesabirria Tacos and Birria Fries.' },
        { src: '/images/dishes/quesabirrias-hero.jpg', w: 1588, h: 751, ratio: '1 / 1', srcset: '/images/dishes/quesabirrias-hero-800.webp 800w, /images/dishes/quesabirrias-hero.jpg 1588w', alt: 'Quesabirria tacos topped with radish and cilantro, with cups of consommé and salsa and wedges of lime' },
        { src: '/images/dishes/birria-fries.jpg', w: 1600, h: 871, ratio: '1 / 1', srcset: '/images/dishes/birria-fries-800.webp 800w, /images/dishes/birria-fries.jpg 1600w', alt: 'Fries under shredded birria and white queso on a long plate, with a cup of consommé behind' },
      ],
      'If your team is in it': [
        { src: '/images/site/game-day-jerseys-3.webp', w: 720, h: 900, ratio: '4 / 3', alt: 'Two fans in Ravens and Commanders jerseys at a full table under the big screen', caption: 'Game day in the bar area.' },
      ],
    },
    schema: { about: { '@id': RESTAURANT_ID } },
    cta: [{ label: 'See Game Day', href: '/game-day' }, { label: 'Get Directions', href: MAPS_URL, external: true }],
    // the schedule table repeats the weekly hours
    facts: { street: '20021 Century Blvd', phone: '301-569-4574', hours: HOURS_NOV16 },
  },
  // ---- 23 December: two guides signed by Roberto, DESIGN-DEBT.md entry 196
  'happy-hour-gaithersburg-md': {
    blueprint: true,
    hero: {
      src: '/images/site/friendsgiving/friendsgiving-margaritas-at-the-table.webp', w: 1600, h: 1069,
      srcset: '/images/site/friendsgiving/friendsgiving-margaritas-at-the-table-640.webp 640w, /images/site/friendsgiving/friendsgiving-margaritas-at-the-table.webp 1600w',
      alt: 'Four friends at a round booth table with big margaritas, chips and salsa',
    },
    sections: {
      'What two people spend': [
        { src: '/images/dishes/queso-dip.jpg', w: 1600, h: 689, srcset: '/images/dishes/queso-dip-800.webp 800w, /images/dishes/queso-dip.jpg 1600w', alt: 'A bowl of queso with cilantro in the middle of a plate of tortilla chips', caption: 'Chips and queso, $7 at happy hour.' },
      ],
      "After 6: what's on each night": [
        { src: '/images/site/friendsgiving/friendsgiving-shooters-at-the-table.webp', w: 1600, h: 995, srcset: '/images/site/friendsgiving/friendsgiving-shooters-at-the-table-640.webp 640w, /images/site/friendsgiving/friendsgiving-shooters-at-the-table.webp 1600w', alt: 'Four friends holding up red shooters at a painted table in the bar area', caption: 'A night out in the bar area.' },
      ],
      'About this guide': [ROBERTO_PORTRAIT],
    },
    schema: { about: { '@id': RESTAURANT_ID } },
    cta: [{ label: 'See Happy Hour', href: '/happy-hour' }, { label: 'Get Directions', href: MAPS_URL, external: true }],
    facts: { street: '20021 Century Blvd', phone: '301-569-4574', hours: HOURS_NOV16 },
  },
  'things-to-do-germantown-md': {
    blueprint: true,
    hero: {
      src: '/images/site/quince-airplane.jpg', w: 1600, h: 1069,
      srcset: '/images/site/quince-airplane-800.webp 800w, /images/site/quince-airplane.jpg 1600w',
      alt: "A server at Señor Tequila's holding up a model airplane loaded with shots, a sparkler on its tail, while the guests around the table cheer",
    },
    sections: {
      'Topgolf, on Century Boulevard': [
        { src: '/images/site/friendsgiving/friendsgiving-drinks-raised.webp', w: 1462, h: 1080, srcset: '/images/site/friendsgiving/friendsgiving-drinks-raised-640.webp 640w, /images/site/friendsgiving/friendsgiving-drinks-raised.webp 1462w', alt: "Friends smiling with beers in the crowded bar area at Señor Tequila's", caption: "A full bar area at Señor Tequila's, next to Topgolf." },
      ],
      'A show at BlackRock Center for the Arts': [
        { src: '/images/dishes/tacos-margaritas.jpg', w: 1600, h: 1200, alt: "Tacos and margaritas on a hand-painted table at Señor Tequila's", caption: 'Dinner before the show.' },
      ],
      'Games at the Maryland SoccerPlex': [
        { src: '/images/dishes/chicken-nuggets.jpg', w: 1600, h: 1062, srcset: '/images/dishes/chicken-nuggets-800.webp 800w, /images/dishes/chicken-nuggets.jpg 1600w', alt: 'Chicken nuggets and fries with a Mexican flag pick and a cup of ketchup', caption: "Chicken nuggets from the kids' menu, Pa' los Niños." },
      ],
      "What's on at Señor Tequila's each night": [
        { src: '/images/site/addon-mariachi-quartet.jpg', w: 793, h: 446, alt: 'Three mariachis in embroidered charro suits and a singer in a long teal dress', caption: 'Live mariachi plays every Sunday, 6:30 PM to 9:30 PM.' },
      ],
      'About this guide': [ROBERTO_PORTRAIT],
    },
    schema: { about: { '@id': RESTAURANT_ID } },
    cta: [{ label: 'Reserve a Table', href: business.reserveUrl, external: true }, { label: 'Get Directions', href: MAPS_URL, external: true }],
    facts: { street: '20021 Century Blvd', phone: '301-569-4574', hours: HOURS_NOV16 },
  },
};

// the hero's sizes: the guide column is at most 760px wide
export const HERO_SIZES = '(max-width: 767px) 92vw, 760px';

// For Base.astro's LCP_IMAGE map: each guide's hero, the same strings as its <img>. A draft's
// entry is harmless (no route exists to match it).
export const GUIDE_LCP = Object.fromEntries(Object.entries(GUIDES).map(([slug, g]) =>
  ['/guides/' + slug, { href: g.hero.src, srcset: g.hero.srcset, sizes: HERO_SIZES }]));
