// The breadcrumb name of every page that takes its BreadcrumbList from Base.astro. A page built
// from the section kit, and every guide, emits crumbLd() itself and stays out of this map, so no
// page ever carries two. A new page goes in here or brings its own. The homepage has none.
// See DESIGN-DEBT.md entry 184.
export const CRUMB_NAMES = {
  '/menu': 'Menu',
  '/our-story': 'Our Story',
  '/takeout-delivery': 'Takeout & Delivery',
  '/birria-tacos': 'Birria Tacos',
  '/birria-ramen': 'Birria Ramen',
  '/street-tacos': 'Street Tacos',
  '/fajitas-molcajetes': 'Fajitas & Molcajetes',
  '/la-dulceria': 'La Dulcería',
  '/private-parties': 'Private Parties',
  '/private-parties/quinceaneras-celebrations': 'Quinceañeras & Celebrations',
  '/private-parties/weddings-receptions': 'Weddings & Receptions',
  '/holiday-parties': 'Holiday Parties',
  '/catering': 'Catering',
  '/margaritas': 'Margaritas',
  '/tequila-bar': 'Tequila Bar',
  '/happy-hour': 'Happy Hour',
  '/late-night': 'Late Night',
  '/karaoke': 'Karaoke',
  '/taco-tuesday': 'Taco Tuesday',
  '/game-day': 'Game Day',
  '/friendsgiving': 'Friendsgiving',
  '/new-years-eve': "New Year's Eve",
  '/mexican-restaurant-gaithersburg-md': 'Mexican Food Near Gaithersburg',
  '/guides': 'Guides',
  '/contact': 'Contact',
  '/privacy': 'Privacy',
};

/** Home, then each named page on the way down to `path`. null for a page not in the map. */
export function crumbTrail(path) {
  const p = path.replace(/\/+$/, '');
  if (!(p in CRUMB_NAMES)) return null;
  const parts = p.split('/').filter(Boolean);
  const trail = [{ name: 'Home', href: '/' }];
  parts.forEach((_, i) => {
    const href = '/' + parts.slice(0, i + 1).join('/');
    if (href in CRUMB_NAMES) trail.push({ name: CRUMB_NAMES[href], href });
  });
  return trail;
}
