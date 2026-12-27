import type { MenuItem } from '@/types';

/**
 * Customer-portal-only presentation layer. Maps real menu items (from the
 * backend) onto a brand accent, an optional exploded-view layer breakdown, an
 * optional real `.glb` model and a short story. Nothing here changes the product
 * data or pricing — it is presentation only. Dishes without a model render as
 * high-quality photography (see `imageFor`).
 */

export type DishShape =
  | 'curry'
  | 'skewer'
  | 'fried'
  | 'roll'
  | 'soup'
  | 'salad'
  | 'biryani'
  | 'bread'
  | 'rice'
  | 'dumpling'
  | 'brownie'
  | 'pudding'
  | 'cakeSlice'
  | 'cup'
  | 'glass'
  | 'bottle';

export interface DishLayer {
  id: string;
  name: string;
  description: string;
}

export interface DishStyle {
  shape: DishShape;
  /** Vibrant per-item accent used for spotlights, rings and UI highlights. */
  accent: string;
  story: string;
  layers?: DishLayer[];
  /** Optional real .glb model; when absent the dish renders as photography. */
  modelUrl?: string | null;
}

/**
 * Local, high-resolution food photography shipped with the customer portal
 * (`client/public/food`). Every seeded menu item maps to one of these files so
 * thumbnails never depend on a remote generator.
 */
const LOCAL_IMAGES: Record<string, string> = {
  'paneer tikka': '/food/paneer-tikka.jpg',
  'chicken 65': '/food/chicken-65.jpg',
  'veg spring rolls': '/food/veg-spring-rolls.jpg',
  'chilli garlic mushroom': '/food/chilli-garlic-mushroom.jpg',
  'sweet corn soup': '/food/sweet-corn-soup.jpg',
  'tomato shorba': '/food/tomato-shorba.jpg',
  'caesar salad': '/food/caesar-salad.jpg',
  'green garden salad': '/food/green-garden-salad.jpg',
  'butter chicken': '/food/butter-chicken.jpg',
  'paneer butter masala': '/food/paneer-butter-masala.jpg',
  'dal makhani': '/food/dal-makhani.jpg',
  'veg biryani': '/food/veg-biryani.jpg',
  'chicken biryani': '/food/chicken-biryani.jpg',
  'fish curry': '/food/fish-curry.jpg',
  'garlic naan': '/food/garlic-naan.jpg',
  'butter roti': '/food/butter-roti.jpg',
  'jeera rice': '/food/jeera-rice.jpg',
  'steamed rice': '/food/steamed-rice.jpg',
  'gulab jamun': '/food/gulab-jamun.jpg',
  'chocolate brownie': '/food/chocolate-brownie.jpg',
  rasmalai: '/food/rasmalai.jpg',
  tiramisu: '/food/tiramisu.jpg',
  'masala chai': '/food/masala-chai.jpg',
  'fresh lime soda': '/food/lime-soda.jpg',
  'mango lassi': '/food/mango-lassi.jpg',
  'cold coffee': '/food/cold-coffee.jpg',
  'bottled water': '/food/bottled-water.jpg',
};

/** Keyword fallbacks for any menu item not in the explicit map. */
const LOCAL_FALLBACKS: [RegExp, string][] = [
  [/salad/, '/food/caesar-salad.jpg'],
  [/soup|shorba|broth/, '/food/tomato-shorba.jpg'],
  [/biryani|pulao|rice|biryani/, '/food/veg-biryani.jpg'],
  [/naan|roti|bread|flatbread/, '/food/garlic-naan.jpg'],
  [/curry|masala|butter|dal|paneer|chicken|fish|shrimp|lamb|mutton/, '/food/butter-chicken.jpg'],
  [/spring roll|samosa|tikka|starter|fried|chilli|chili|mushroom|65/, '/food/chicken-65.jpg'],
  [/brownie|cake|pastry|ice ?cream|dessert|sweet|jamun|rasmalai|tiramisu|gulab/, '/food/chocolate-brownie.jpg'],
  [/lassi|shake|smoothie|juice|soda|coffee|chai|tea|drink|beverage|water|sorbet/, '/food/mango-lassi.jpg'],
];

const DEFAULT_IMAGE = '/food/butter-chicken.jpg';

/** True when the backend supplied a usable image (upload or real URL). */
function hasUsableImage(imageUrl: string | null | undefined): imageUrl is string {
  if (!imageUrl) return false;
  // Seeded rows point at a dead text-to-image endpoint; treat them as missing.
  if (imageUrl.includes('text_to_image') || imageUrl.includes('trae.ai')) return false;
  return true;
}

/**
 * Guarantees a real, locally-hosted food photo for every product. Prefers a
 * genuine backend image (e.g. cashier uploads) and otherwise resolves the item
 * name to a shipped photograph — so the portal never renders a broken image,
 * an empty box or a remote "image is generating" placeholder.
 */
export function imageFor(
  item: Pick<MenuItem, 'name' | 'imageUrl'>,
  _size: 'square' | 'portrait_4_3' | 'landscape_4_3' = 'landscape_4_3',
): string {
  if (hasUsableImage(item.imageUrl)) return item.imageUrl;
  const key = item.name.trim().toLowerCase();
  if (LOCAL_IMAGES[key]) return LOCAL_IMAGES[key];
  for (const [pattern, url] of LOCAL_FALLBACKS) {
    if (pattern.test(key)) return url;
  }
  return DEFAULT_IMAGE;
}

const ACCENTS = [
  '#F97316',
  '#E11D48',
  '#0EA5E9',
  '#22C55E',
  '#A855F7',
  '#F59E0B',
  '#14B8A6',
  '#EF4444',
  '#3B82F6',
  '#EC4899',
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

const BY_NAME: Record<string, { shape: DishShape; layers?: DishLayer[] }> = {
  'paneer tikka': { shape: 'skewer' },
  'chicken 65': { shape: 'fried' },
  'veg spring rolls': { shape: 'roll' },
  'chilli garlic mushroom': { shape: 'fried' },
  'sweet corn soup': { shape: 'soup' },
  'tomato shorba': { shape: 'soup' },
  'caesar salad': { shape: 'salad' },
  'green garden salad': { shape: 'salad' },
  'butter chicken': { shape: 'curry' },
  'paneer butter masala': { shape: 'curry' },
  'dal makhani': { shape: 'curry' },
  'veg biryani': { shape: 'biryani' },
  'chicken biryani': { shape: 'biryani' },
  'fish curry': { shape: 'curry' },
  'garlic naan': { shape: 'bread' },
  'butter roti': { shape: 'bread' },
  'jeera rice': { shape: 'rice' },
  'steamed rice': { shape: 'rice' },
  'gulab jamun': { shape: 'dumpling' },
  'chocolate brownie': {
    shape: 'brownie',
    layers: [
      {
        id: 'brownie',
        name: 'Fudgy brownie',
        description: 'A dense, molten-centred chocolate brownie baked to order.',
      },
      {
        id: 'icecream',
        name: 'Vanilla ice cream',
        description: 'A cold scoop to contrast the warmth of the brownie.',
      },
      {
        id: 'sauce',
        name: 'Chocolate sauce',
        description: 'Warm chocolate sauce, drizzled over the top and left to pool.',
      },
    ],
  },
  rasmalai: { shape: 'pudding' },
  tiramisu: {
    shape: 'cakeSlice',
    layers: [
      {
        id: 'sponge',
        name: 'Coffee sponge',
        description: 'Ladyfingers soaked in freshly pulled espresso.',
      },
      {
        id: 'mascarpone',
        name: 'Mascarpone cream',
        description: 'Whipped mascarpone, light and airy.',
      },
      { id: 'cocoa', name: 'Cocoa dusting', description: 'A bitter cocoa finish, sifted on top.' },
    ],
  },
  'masala chai': { shape: 'cup' },
  'fresh lime soda': { shape: 'glass' },
  'mango lassi': { shape: 'glass' },
  'cold coffee': { shape: 'glass' },
  'bottled water': { shape: 'bottle' },
};

const BY_CATEGORY: Record<string, DishShape> = {
  Starters: 'fried',
  'Soups & Salads': 'soup',
  'Main Course': 'curry',
  'Breads & Rice': 'rice',
  Desserts: 'pudding',
  Beverages: 'glass',
};

const STORY_BY_SHAPE: Record<DishShape, string> = {
  curry: 'Slow-simmered gravies built on hand-ground masalas, finished with cream or butter.',
  skewer: 'Marinated overnight, then charred over live coals in the tandoor.',
  fried: 'Crisped to order in small batches so every bite stays light and hot.',
  roll: 'Hand-rolled and fried till golden, a crowd favourite to start the meal.',
  soup: 'Comforting broths simmered slowly and finished à la minute.',
  salad: 'Market-fresh greens tossed with a bright, house-made dressing.',
  biryani: 'Fragrant basmati layered with spices and sealed for a slow dum cook.',
  bread: 'Slapped onto the tandoor wall and pulled hot, brushed with butter.',
  rice: 'Fluffy aged basmati, tempered with whole spices.',
  dumpling: 'Soft milk dumplings soaked in a warm, floral syrup.',
  brownie: 'Baked daily in small pans so the centre stays impossibly fudgy.',
  pudding: 'Chilled, saffron-scented milk with hand-set curds.',
  cakeSlice: 'Espresso-soaked sponge and mascarpone, dusted with cocoa.',
  cup: 'Brewed strong with whole spices and milk, poured hot.',
  glass: 'Blended fresh behind the bar and served ice-cold.',
  bottle: 'Chilled, sealed and served straight from the cold room.',
};

/** Deterministic presentation style for a real menu item. */
export function dishForItem(
  item: Pick<MenuItem, 'name'>,
  categoryName?: string | null,
): DishStyle {
  const key = item.name.trim().toLowerCase();
  const named = BY_NAME[key];
  const shape = named?.shape ?? (categoryName ? BY_CATEGORY[categoryName] : undefined) ?? 'curry';
  return {
    shape,
    accent: ACCENTS[hash(key) % ACCENTS.length],
    story: STORY_BY_SHAPE[shape],
    layers: named?.layers,
  };
}

export interface FeaturedDish {
  item: MenuItem;
  categoryName: string;
}

const FEATURED_ORDER = [
  'butter chicken',
  'chicken biryani',
  'paneer tikka',
  'chocolate brownie',
  'mango lassi',
  'garlic naan',
  'tiramisu',
];

/** Chooses the signature dishes used by the hero showreel from live data. */
export function pickFeatured(
  categories: { name: string; items: MenuItem[] }[],
  max = 5,
): FeaturedDish[] {
  const out: FeaturedDish[] = [];
  const seen = new Set<string>();

  for (const name of FEATURED_ORDER) {
    if (out.length >= max) break;
    for (const category of categories) {
      for (const item of category.items) {
        if (!seen.has(item.id) && item.name.trim().toLowerCase() === name) {
          out.push({ item, categoryName: category.name });
          seen.add(item.id);
        }
      }
    }
  }

  for (const category of categories) {
    for (const item of category.items) {
      if (out.length >= max) break;
      if (!seen.has(item.id)) {
        out.push({ item, categoryName: category.name });
        seen.add(item.id);
      }
    }
  }

  return out.slice(0, max);
}
