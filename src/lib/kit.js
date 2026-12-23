// Shared pieces for the pages laid out from Surge's PAGE-TEMPLATES.md (first used by the
// 16 November batch: /bar, /valentines-day, /mexican-restaurant-clarksburg-md, /catering/cost).
// The look is src/components/kit/Kit.astro; this file holds the data side: the photographs with
// their one alt text each, the breadcrumb and Service schema, and the review excerpts, which are
// checked against src/data/reviews.json so a quote can never drift from what was posted.
// See DESIGN-DEBT.md entry 166.
import business from '../data/business.json';
import reviews from '../data/reviews.json';
import QUOTE from '../data/quote.json';
import { roundedTotal } from './reviews.js';
import { RESTAURANT_ID } from './authored.js';

// Real photographs only, already in public/images. `s` marks one that has an 800px WebP beside it
// (<name>-800.webp). One alt per photo, written from the photo.
export const PHOTOS = {
  barRoom: { src: '/images/site/dining-room-night.webp', w: 1500, h: 880, s: true, alt: 'The bar area on a busy night: guests at painted tables under a flower ceiling and woven lanterns, the lit heart-shaped back bar and TVs along the wall' },
  barFull: { src: '/images/site/friendsgiving/friendsgiving-full-bar-area.webp', w: 1600, h: 1069, s: true, alt: 'The bar area full from end to end, football on the TVs either side of the glowing back bar, flowers and lanterns overhead' },
  cantarito: { src: '/images/dishes/cantarito.jpg', w: 1024, h: 1536, s: true, alt: 'A bartender garnishing three Cantaritos in painted clay cups with chili-salt rims and citrus' },
  margaritas: { src: '/images/dishes/big-mami.jpg', w: 1600, h: 2400, s: true, alt: 'A wooden board of handcrafted margaritas in six colors, with chamoy and Tajín rims and fresh berries' },
  tequilaFlight: { src: '/images/site/tequila-flight-lg.webp', w: 1254, h: 1254, alt: 'Three tequila pours on a dark wooden flight board with chili-salt rims, lime wedges and a dish of salt' },
  longTable: { src: '/images/site/watch-party-room.jpg', w: 1200, h: 1600, s: true, alt: 'Fans in jerseys filling a long table in the bar area on a match night, TVs glowing above the back bar' },
  mexicanRoom: { src: '/images/site/mexican-room.webp', w: 1400, h: 933, s: true, alt: 'The Mexican Room set for dinner: long tables, painted wooden chairs, a star lantern and hand-painted portraits on orange walls' },
  mariachi: { src: '/images/site/addon-mariachi-ensemble.jpg', w: 1600, h: 900, s: true, alt: 'A seven-piece mariachi in burgundy charro suits with guitars, a violin and a trumpet, in front of a wall of flowers' },
  fajitaMazatlan: { src: '/images/dishes/fajita-mazatlan.jpg', w: 1600, h: 722, s: true, alt: 'A fajita skillet of shrimp, steak and chicken with tortillas, rice, beans and guacamole on the side' },
  valentinesMolcajete: { src: '/images/dishes/valentines-molcajete.jpg', w: 1600, h: 1067, s: true, alt: 'A molcajete stone bowl piled with grilled meats, cheese and green chiles under cilantro, with tortillas, rice and beans on the side' },
  valentinesCocktail: { src: '/images/dishes/valentines-cocktail.jpg', w: 1024, h: 1365, s: true, alt: 'A pink cocktail in a coupe glass with a white foam top and a line of dried rose petals' },
  volcan: { src: '/images/dishes/volcan-de-xocolate.jpg', w: 1600, h: 910, s: true, alt: 'A warm chocolate cake topped with vanilla ice cream, chocolate sauce and candied pecans' },
  chimichanga: { src: '/images/dishes/cheesecake-chimichanga.jpg', w: 1594, h: 1026, s: true, alt: 'A fried cheesecake chimichanga split open over ice cream, covered in wild berry sauce with a mint leaf' },
  exterior: { src: '/images/site/exterior-dusk.webp', w: 1058, h: 595, s: true, alt: "The front of Señor Tequila's at dusk: the lit green sign over the entrance, mariachi statues by the door and string lights over the patio" },
  quesabirria: { src: '/images/dishes/quesabirrias-hero.jpg', w: 1588, h: 751, s: true, alt: 'Quesabirria tacos topped with radish and cilantro, with cups of consommé and salsa and wedges of lime' },
  patio: { src: '/images/site/patio-tulum.webp', w: 1200, h: 675, s: true, alt: 'The outdoor patio set with tables under teal umbrellas and string lights' },
  platters: { src: '/images/site/quince-platters.jpg', w: 1400, h: 1050, s: true, alt: 'A table covered edge to edge with party platters: a molcajete, tacos, tortas, shrimp, fries and margaritas' },
  valentinesRoom: { src: '/images/site/valentines-rose-room.jpg', w: 1600, h: 1020, s: true, alt: 'A dining room of painted wooden chairs and colorful tables in front of red curtains and a mural of a doorway framed in red roses' },
  intlRoom: { src: '/images/site/international-room-long-tables.webp', w: 1600, h: 900, s: true, alt: 'The International Room: long tables of hand-painted chairs under a turquoise wall hung with painted masks' },
  // the Dec 16 batch (/easter, /family-friendly, /restaurante-mexicano-germantown-md). The first two
  // were picked by the client in the approval doc (Dec 3); the rest were already in the repo.
  mariachiGroup: { src: '/images/site/mariachi-group-2026.jpg', w: 1350, h: 1800, s: true, alt: 'The mariachi group at Señor Tequila\'s in front of the La Ultima y Nos Vamos neon flower wall' },
  kidsTable: { src: '/images/site/kids-at-the-table-hd.webp', w: 1600, h: 1026, s: true, alt: 'Two kids coloring at a booth at Señor Tequila\'s' },
  // the /family-friendly hero, Mario's supplied photo of 7 Dec 2026 (entry 182): portrait, faces at
  // about 35 to 55% from the top, the plates at about 75%
  kidsMeal: { src: '/images/site/kids-booth.webp', w: 1108, h: 1420, s: true, alt: "Kids sharing quesadillas, fries and a cheeseburger in a painted booth at Señor Tequila's in Germantown" },
  birthdayTable: { src: '/images/site/celebration-cake.jpg', w: 1600, h: 1069, s: true, alt: 'A birthday table with a cake and a sparkler, staff in black shirts and the family cheering and taking photos' },
  cheesePull: { src: '/images/4027f5f63b179fad.jpg', w: 573, h: 860, alt: 'A guest pulling apart a quesadilla, the melted cheese stretching between the two halves' },
  tortillaGriddle: { src: '/images/9120a505c92f1281.jpg', w: 860, h: 574, alt: 'Two cooks making corn tortillas on the griddle in the kitchen' },
  brothers: { src: '/images/site/brothers.jpg', w: 1600, h: 1600, s: true, alt: 'Two men in the restaurant\'s shirt and apron talking and laughing in front of a painted mural' },
  alex: { src: '/images/site/brother-alex.webp', w: 920, h: 1446, alt: 'Alex Rivas, who runs the kitchen, holding a plated dessert in the dining room' },
  barTvs: { src: '/images/site/bar-tvs-sports.webp', w: 1600, h: 1069, s: true, alt: "The bar at Señor Tequila's with football and basketball on the main TVs under the flower ceiling" },
  quesabirriaDip: { src: '/images/site/quesabirria-dip.webp', w: 1024, h: 1536, s: true, alt: 'A quesabirria taco dipped into a cup of consomé, with a Mexican flag pick on the plate' },
  cantinaDrinks: { src: '/images/site/cantina-chamoy-drinks.webp', w: 1024, h: 1536, s: true, alt: 'Two drinks with chamoy and Tajín rims and fresh lime on the bar' },
  mariachiFlag: { src: '/images/site/mariachi-trio-flag.webp', w: 1200, h: 1600, s: true, alt: 'A mariachi trio in Mexico jerseys playing under a Mexican flag in the bar' },
  tacosOverhead: { src: '/images/site/tacos-overhead-margarita.webp', w: 1024, h: 1536, s: true, alt: 'Plates of tacos with salsas and a big red margarita on a painted table, seen from above' },
  intlRoomParty: { src: '/images/site/international-room-airplane-delivery.webp', w: 1600, h: 1069, s: true, alt: 'Staff celebrating with a family table in the International Room' },
  // the dish pages and town pages of 23 December (entry 196), photos already in the repo
  enchiladasMole: { src: '/images/dishes/enchiladas-de-mole.jpg', w: 1600, h: 1157, s: true, alt: 'Three chicken enchiladas under dark mole poblano with sesame seeds and sour cream' },
  enchiladasCarnitas: { src: '/images/site/dish-enchiladas-de-carnitas-lg.webp', w: 1254, h: 1254, alt: 'Enchiladas de Carnitas in green tomatillo salsa with sour cream, with Mexican rice and black beans on the side' },
  enchiladasEspinaca: { src: '/images/dishes/enchiladas-de-espinaca.jpg', w: 1600, h: 849, s: true, alt: 'Spinach and cheese enchiladas in yellow squash blossom sauce with queso fresco and crema' },
  pollosDivorciados: { src: '/images/site/dish-pollos-divorciados-lg.webp', w: 1254, h: 1254, alt: 'Grilled chicken covered half in yellow flor de calabaza sauce and half in dark mole with sesame seeds' },
  tacosCosta: { src: '/images/dishes/tacos-de-camaron.jpg', w: 1568, h: 705, alt: 'Tacos de la Costa, three crispy shrimp tacos with pico de gallo, coleslaw and cotija' },
  ceviche: { src: '/images/dishes/ceviche.jpg', w: 1600, h: 1067, alt: 'Ceviche topped with sliced avocado and microgreens on a bed of lettuce' },
  fridasSalmon: { src: '/images/dishes/fridas-salmon.jpg', w: 1556, h: 1151, s: true, alt: 'Grilled salmon in yellow flor de calabaza sauce with white rice, grilled lemon and squash' },
  fajitaCamarones: { src: '/images/dishes/fajita-de-camarones.jpg', w: 1600, h: 862, alt: 'Shrimp fajitas on a hot skillet with guacamole and sour cream on the side' },
  happyHourGroup: { src: '/images/site/happy-hour-group.webp', w: 960, h: 1200, alt: 'Three guests toasting with margaritas and beer over a table of happy hour plates' },
  cateringSpread: { src: '/images/site/catering-hero.jpg', w: 1672, h: 941, alt: 'A taco catering table: rows of tacos on wooden boards, bowls of salsa, radish and lime, and trays of carne asada, al pastor and chicken behind' },
  // one set of photographs per page, so the seven pages of entry 196 share none (entry 198). The first
  // six came from the client's Drive Media folder; the rest were in the repo and little used.
  threeFriends: { src: '/images/site/three-friends-one-margarita.webp', w: 1464, h: 1080, s: true, alt: 'Three friends sharing one oversized tamarindo margarita with a chili-salt rim, each with her own straw' },
  airplanes: { src: '/images/site/airplanes-international-room.webp', w: 1600, h: 1069, s: true, alt: 'Staff in captain hats carrying two model airplanes loaded with shots to a table under white hanging flowers, a sparkler lit on one tail' },
  birriaOverhead: { src: '/images/site/birria-tacos-overhead.webp', w: 1024, h: 1536, s: true, alt: 'Three quesabirria tacos from above with radish, lime, onion and cilantro, beside cups of consommé and green salsa' },
  barCart: { src: '/images/site/bar-cart-patio.webp', w: 1024, h: 1536, s: true, alt: "A wooden bar cart painted with a luchador mask and the Señor Tequila's sign, set with clay cups, citrus and tequila in front of the patio booths" },
  cantaritosBottle: { src: '/images/site/cantaritos-tequila-bottle.webp', w: 1024, h: 1536, s: true, alt: 'A hand reaching for one of three painted clay cups of Cantarito, with grapefruit, limes and a tequila bottle behind' },
  shootersTray: { src: '/images/site/shooters-tray.webp', w: 1024, h: 1536, s: true, alt: 'A tray of small layered cocktails with chili-salt rims, lime, pineapple and orange' },
  michelada: { src: '/images/5c21c70f06988a24.jpg', w: 860, h: 860, alt: 'Beer being poured into a michelada in a glass mug with a chili-salt rim, lime and a tamarind candy stick' },
  barFullHouse: { src: '/images/d8219db4b8a2f6cf.jpg', w: 645, h: 860, alt: 'Every table taken in the bar area, under hanging flowers, with the heart-shaped back bar lit blue' },
  barLongTable: { src: '/images/8cd7641ffaf36916.jpg', w: 645, h: 860, alt: 'The bar before the crowd: a long marble table, chairs with painted portraits and the heart-shaped back bar' },
  fajitaCarnaval: { src: '/images/dishes/fajita-carnaval.jpg', w: 1600, h: 1043, s: true, alt: 'A mixed fajita skillet with a Mexican flag pick, tortillas, guacamole and sour cream on the side' },
  chickenFajita: { src: '/images/site/catering-card.jpg', w: 1600, h: 1066, s: true, alt: 'Steaming chicken fajitas on a skillet with tortillas, rice, beans and guacamole on separate plates' },
  kidsMac: { src: '/images/site/dish-kids-mac-and-cheese-lg.webp', w: 1254, h: 1254, alt: 'Mac and cheese in a bowl with a basket of fries and ketchup' },
  kidsQuesadilla: { src: '/images/site/dish-kids-quesadilla-lg.webp', w: 1254, h: 1254, alt: 'A cut quesadilla with a basket of fries and ketchup' },
  kidsBurger: { src: '/images/dishes/cheeseburger.jpg', w: 1600, h: 1062, s: true, alt: 'A cheeseburger with a Mexican flag pick, a basket of fries and ketchup' },
  birthdaySombrero: { src: '/images/site/weddings-hero.jpg', w: 2000, h: 1337, s: true, alt: 'A smiling guest behind her birthday cake with a lit sparkler and a black sombrero, friends and staff cheering around her' },
  tamarindo: { src: '/images/dishes/tamarindo.jpg', w: 1600, h: 2400, s: true, alt: 'A tamarindo margarita with a thick chili-salt rim and cucumber ribbons, on the bar' },
  dessertTable: { src: '/images/dishes/dessert-table.jpg', w: 1067, h: 1600, s: true, alt: 'A row of desserts on the bar: tres leches with strawberries, a strawberry-covered dessert, a pink milkshake and churros' },
  arracheraTacos: { src: '/images/dishes/tacos-de-arrachera-hero.jpg', w: 1600, h: 928, s: true, alt: 'Tacos de arrachera in a row with cilantro, onion and lime' },
  streetTacos: { src: '/images/0ee6be31b4535827.jpg', w: 573, h: 860, alt: 'Five street tacos with pickled onion, cilantro and lime around a bowl of green salsa, from above' },
  limeTacos: { src: '/images/90e5a4b74a747d5e.jpg', w: 573, h: 860, alt: "A man in a Señor Tequila's shirt seasoning a taco by hand over a plate of tacos with pickled onion" },
  carnitasPlatter: { src: '/images/dishes/carnitas-platter.jpg', w: 1534, h: 663, s: true, alt: 'A carnitas platter with green salsa, lime, guacamole, pico de gallo and beans in a crisp tortilla bowl' },
  patioVallarta: { src: '/images/site/patio-vallarta.webp', w: 1200, h: 675, s: true, alt: 'The outdoor patio set with tables under teal umbrellas and shade sails' },
  birriaRamen: { src: '/images/c07b265e8346f5a1.jpg', w: 860, h: 573, alt: 'A white bowl of birria ramen with radish, corn, cilantro and lime' },
  esquites: { src: '/images/74fa7764d8487331.jpg', w: 860, h: 573, alt: 'A bowl of esquites, corn with cotija cheese, cilantro and lime' },
  tacosPerrones: { src: '/images/dishes/tacos-perrones.jpg', w: 1389, h: 907, s: true, alt: 'Five tacos on one plate with three salsas, lime, radish and cucumber' },
  tripleA: { src: '/images/dishes/triple-a-molcajete-card.jpg', w: 1600, h: 1067, s: true, alt: 'The Triple "A" Molcajete: a stone bowl piled with grilled meat, with tortillas, rice and beans' },
  cevicheFlag: { src: '/images/1fa0f161ad845b33.jpg', w: 860, h: 573, alt: 'A white bowl of ceviche with avocado, jalapeño, microgreens and a Mexican flag pick' },
  pickupBag: { src: '/images/223a406ae07f5bb3.jpg', w: 573, h: 860, alt: 'A driver in sunglasses holding a bottle of Coke and a pink "From Mexico with Love" takeout bag out of a car window' },
  coupleBooth: { src: '/images/site/friendsgiving/friendsgiving-couple-at-the-booth.webp', w: 1075, h: 1609, alt: 'A smiling couple at a table in the bar area, a drink in front of them' },
  burritoBowl: { src: '/images/dc26263341bbaecf.jpg', w: 860, h: 573, alt: 'A bowl of grilled chicken with black beans, corn, guacamole, sour cream, pico de gallo and cheese' },
  arrachera: { src: '/images/dishes/arrachera.jpg', w: 1600, h: 907, s: true, alt: 'Grilled steak on a hot skillet with a stack of tortillas and a bowl of salsa' },
  streetTacosPlate: { src: '/images/980cf4f67b825dd0.jpg', w: 860, h: 688, alt: 'Five street tacos with onion, cilantro and lime around a cup of green salsa' },
  flan: { src: '/images/5f160b46337b3506.jpg', w: 573, h: 860, alt: 'Flan in caramel sauce with whipped cream, mint and an orchid' },
  happyHourBoard: { src: '/images/site/happy-hour-bar.webp', w: 1024, h: 683, alt: 'Happy hour drinks lined up: draft beers, house margaritas and sangria in mugs, and three shooters on a board' },
  cincoTacos: { src: '/images/dishes/tacos-cinco-mamalones.jpg', w: 1579, h: 1201, s: true, alt: 'Five street tacos with different fillings around three salsas, with cucumber, radish and lime' },
  // the 23 December variety pass (DESIGN-DEBT.md entry 199): client photos that were in Drive and not on the site
  flowerHallway: { src: '/images/site/nights/flower-hallway-masks.webp', w: 1350, h: 2400, s: true, alt: 'Pink flowers and woven lamps hanging from the ceiling, with painted masks on the wall' },
  orchidMargarita: { src: '/images/site/nights/orchid-margarita.webp', w: 1024, h: 1536, s: true, alt: 'An orange cocktail in a coupe glass with a chili-salt rim, a dried orange wheel and a purple orchid' },
  rosePetalCocktail: { src: '/images/site/nights/rose-petal-cocktail.webp', w: 1406, h: 2000, s: true, alt: 'A hand holding up a purple cocktail with a white foam top and dried rose petals, the bar area behind it' },
  laJefaCup: { src: '/images/site/nights/la-jefa-clay-cup.webp', w: 1024, h: 1536, s: true, alt: 'A painted clay cup with a chili-salt rim, with yellow, blue and red drinks behind it' },
  redLightFriends: { src: '/images/site/nights/friends-margaritas-red-light.webp', w: 1600, h: 1069, s: true, alt: 'Two friends holding margaritas at a table in the bar area, lit red' },
  mariachiQuartet: { src: '/images/site/addon-mariachi-quartet.jpg', w: 793, h: 446, alt: 'A four-piece mariachi in the restaurant: a violin, a vihuela, a guitar and a singer in a long green dress' },
};
export const photoSrcset = (p) => (p.s ? `${p.src.replace(/\.(jpg|webp)$/, '-800.webp')} 800w, ${p.src} ${p.w}w` : undefined);
// for Base.astro's LCP_IMAGE map: the same strings the hero <img> carries
export const kitLcp = (p, sizes) => (p.s ? { href: p.src, srcset: photoSrcset(p), sizes } : p.src);
export const HERO_SIZES = { split: '(max-width: 767px) 92vw, 46vw', stats: '100vw' };

// "more than 5,700": the copy's wording, the live count. Rounded down so it stays true.
export const moreThan = (total) => roundedTotal(total).replace(/^over /, 'more than ');
// the Spanish page's "más de 5,700": the same rounded-down count, the copy's own number format
export const masDe = (total) => roundedTotal(total).replace(/^over /, 'más de ');
export const RATING = business.reviews.rating;
export const MAPS_URL = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${business.name}, ${business.streetAddress}, ${business.addressLocality}, ${business.addressRegion} ${business.postalCode}`);
export const GOOGLE_REVIEWS_URL = business.sameAs.find((u) => u.includes('google.com/maps')) || business.reviews.writeUrl;
export const ADDRESS_LINE = `${business.streetAddress}, ${business.addressLocality}, ${business.addressRegion} ${business.postalCode}`;

/** A review excerpt for a card. Every part of `words` (split on "...") must be in the posted
    review, verbatim, or the build stops. */
export function reviewExcerpt(author, words) {
  const r = reviews.find((x) => x.author === author);
  if (!r) throw new Error(`review by ${author} is not in reviews.json`);
  for (const part of words.split('...').map((s) => s.trim()).filter(Boolean)) {
    if (!r.text.includes(part)) throw new Error(`review excerpt is not verbatim (${author}): "${part}"`);
  }
  return { author: r.author, rating: r.rating, date: r.date, words };
}

export const crumbLd = (items, inLanguage) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  ...(inLanguage ? { inLanguage } : {}),
  itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: business.siteUrl + c.href })),
});

/** Service: what the page offers, provided by the Restaurant node Base.astro defines. No rating
    and no price markup. */
export const serviceLd = ({ url, name, serviceType, description, areaServed, inLanguage }) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  '@id': business.siteUrl + url + '#service',
  name,
  serviceType,
  description,
  url: business.siteUrl + url,
  provider: { '@id': RESTAURANT_ID },
  areaServed: (areaServed || ['Germantown, MD']).map((a) => ({ '@type': 'City', name: a })),
  ...(inLanguage ? { inLanguage } : {}),
});

// "(301) 569-4574", the way the page copy writes it, from business.json
export const PHONE_PAREN = business.telephone.replace(/^\+1-(\d{3})-(\d{3})-(\d{4})$/, '($1) $2-$3');
// the weekly hours the 16 November copy repeats in prose; pages pass this to assertFacts()
export const HOURS_NOV16 = [
  { days: ['Monday', 'Tuesday', 'Wednesday'], opens: '15:00', closes: '22:00' },
  { days: ['Thursday'], opens: '15:00', closes: '00:00' },
  { days: ['Friday'], opens: '15:00', closes: '01:00' },
  { days: ['Saturday'], opens: '11:00', closes: '01:00' },
  { days: ['Sunday'], opens: '11:00', closes: '22:00' },
];

// Party and catering prices in prose, read from quote.json so a page cannot drift from the quote.
const perPerson = ([, low, high]) => `$${low} to $${high}`;
export const TACO_PRICE = perPerson(QUOTE.entree.taco);
export const FAJITA_PRICE = perPerson(QUOTE.entree.fajita);
// the lowest entrée a party can pick on the quote, the way /holiday-parties words it
export const PARTY_FROM = '$' + Math.min(...Object.values(QUOTE.entree).map((e) => e[1]).filter(Boolean));
