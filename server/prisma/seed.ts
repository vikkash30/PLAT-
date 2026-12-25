/**
 * Idempotent seed script.
 *
 * Run with:  npm run db:seed   (from repo root or /server)
 * Safe to run repeatedly — every write is an upsert keyed on a natural key.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { Role } from '../src/domain/constants';

const prisma = new PrismaClient();

const IMAGE_SIZE = 'landscape_4_3';
/** Builds a deterministic, real food photo URL from a descriptive prompt. */
function img(prompt: string): string {
  return `https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=${encodeURIComponent(
    prompt,
  )}&image_size=${IMAGE_SIZE}`;
}

type SeedItem = {
  name: string;
  description: string;
  price: number; // paise
  imageUrl: string;
};

const MENU: { category: string; sortOrder: number; items: SeedItem[] }[] = [
  {
    category: 'Starters',
    sortOrder: 1,
    items: [
      { name: 'Paneer Tikka', description: 'Char-grilled cottage cheese cubes marinated in yoghurt and spices', price: 32000, imageUrl: img('paneer tikka skewers on a sizzling plate, indian appetizer, restaurant food photography') },
      { name: 'Chicken 65', description: 'Crispy fried chicken tossed with curry leaves and green chilli', price: 36000, imageUrl: img('chicken 65 crispy fried indian appetizer in a bowl, garnish with curry leaves, food photography') },
      { name: 'Veg Spring Rolls', description: 'Golden rolls stuffed with julienned garden vegetables', price: 26000, imageUrl: img('crispy vegetable spring rolls on a white plate with dipping sauce, appetizer food photography') },
      { name: 'Chilli Garlic Mushroom', description: 'Button mushrooms wok-tossed with chilli, garlic and spring onion', price: 29000, imageUrl: img('chilli garlic mushrooms indo-chinese style in a black bowl, glossy sauce, food photography') },
    ],
  },
  {
    category: 'Soups & Salads',
    sortOrder: 2,
    items: [
      { name: 'Sweet Corn Soup', description: 'Creamy sweet corn soup with a hint of white pepper', price: 18000, imageUrl: img('sweet corn soup in a white ceramic bowl, garnished with coriander, food photography') },
      { name: 'Tomato Shorba', description: 'Slow-simmered tomato broth with warming Indian spices', price: 17000, imageUrl: img('tomato shorba indian tomato soup in a bowl with cream swirl and coriander, food photography') },
      { name: 'Caesar Salad', description: 'Crisp lettuce, parmesan shavings and croutons in classic dressing', price: 24000, imageUrl: img('caesar salad with romaine lettuce parmesan croutons in a white bowl, food photography') },
      { name: 'Green Garden Salad', description: 'Seasonal greens, cucumber, cherry tomato with lemon dressing', price: 19000, imageUrl: img('fresh green garden salad bowl with cucumber tomatoes and lemon, healthy food photography') },
    ],
  },
  {
    category: 'Main Course',
    sortOrder: 3,
    items: [
      { name: 'Butter Chicken', description: 'Tandoori chicken simmered in a silky tomato and butter gravy', price: 42000, imageUrl: img('butter chicken murgh makhani creamy orange curry in a copper bowl, indian food photography') },
      { name: 'Paneer Butter Masala', description: 'Cottage cheese in a rich cashew-tomato gravy', price: 38000, imageUrl: img('paneer butter masala rich creamy curry in a bowl garnished with cream, indian food photography') },
      { name: 'Dal Makhani', description: 'Black lentils slow cooked overnight with butter and cream', price: 32000, imageUrl: img('dal makhani black lentil curry in a bowl with cream swirl, indian food photography') },
      { name: 'Veg Biryani', description: 'Fragrant basmati layered with seasonal vegetables and saffron', price: 34000, imageUrl: img('vegetable biryani in a clay pot with saffron rice and mint, indian food photography') },
      { name: 'Chicken Biryani', description: 'Hyderabadi dum biryani with succulent chicken and boiled egg', price: 45000, imageUrl: img('hyderabadi chicken dum biryani in a handi with raita, indian food photography') },
      { name: 'Fish Curry', description: 'Coastal style fish simmered in coconut and tamarind gravy', price: 48000, imageUrl: img('coastal fish curry coconut gravy in a clay bowl, south indian food photography') },
    ],
  },
  {
    category: 'Breads & Rice',
    sortOrder: 4,
    items: [
      { name: 'Garlic Naan', description: 'Tandoor-baked naan brushed with garlic butter', price: 9000, imageUrl: img('garlic naan flatbread with butter on a wooden board, indian bread food photography') },
      { name: 'Butter Roti', description: 'Whole wheat flatbread with a touch of butter', price: 6000, imageUrl: img('butter roti whole wheat flatbread stacked on a plate, indian bread food photography') },
      { name: 'Jeera Rice', description: 'Steamed basmati tempered with cumin', price: 18000, imageUrl: img('jeera rice cumin basmati rice in a bowl, indian food photography') },
      { name: 'Steamed Rice', description: 'Simple fluffy steamed basmati rice', price: 12000, imageUrl: img('steamed white basmati rice in a white bowl, food photography') },
    ],
  },
  {
    category: 'Desserts',
    sortOrder: 5,
    items: [
      { name: 'Gulab Jamun', description: 'Warm milk dumplings soaked in rose cardamom syrup', price: 16000, imageUrl: img('gulab jamun indian dessert in syrup garnished with pistachio, food photography') },
      { name: 'Chocolate Brownie', description: 'Fudgy brownie served warm with vanilla ice cream', price: 24000, imageUrl: img('warm chocolate brownie with vanilla ice cream scoop and sauce, dessert food photography') },
      { name: 'Rasmalai', description: 'Saffron milk pudding with crushed pistachio', price: 18000, imageUrl: img('rasmalai indian dessert in saffron milk garnished with pistachio, food photography') },
      { name: 'Tiramisu', description: 'Classic coffee-soaked Italian dessert with mascarpone', price: 28000, imageUrl: img('tiramisu slice dusted with cocoa on a plate, italian dessert food photography') },
    ],
  },
  {
    category: 'Beverages',
    sortOrder: 6,
    items: [
      { name: 'Masala Chai', description: 'Spiced Indian tea brewed with milk', price: 8000, imageUrl: img('masala chai indian spiced tea in a glass cup with steam, beverage photography') },
      { name: 'Fresh Lime Soda', description: 'Chilled lime soda, sweet or salted', price: 9000, imageUrl: img('fresh lime soda with ice and mint in a tall glass, beverage photography') },
      { name: 'Mango Lassi', description: 'Creamy yoghurt smoothie with Alphonso mango', price: 14000, imageUrl: img('mango lassi yoghurt drink in a glass garnished with pistachio, indian beverage photography') },
      { name: 'Cold Coffee', description: 'Iced coffee blended with vanilla ice cream', price: 15000, imageUrl: img('cold coffee iced blended drink in a tall glass with cream, beverage photography') },
      { name: 'Bottled Water', description: '500 ml packaged drinking water', price: 4000, imageUrl: img('bottled mineral water on a table in a restaurant, beverage photography') },
    ],
  },
];

const STAFF: { email: string; name: string; password: string; role: Role }[] = [
  { email: 'admin@restaurant.test', name: 'Restaurant Admin', password: 'admin123', role: Role.ADMIN },
  { email: 'kitchen@restaurant.test', name: 'Head Chef', password: 'kitchen123', role: Role.KITCHEN },
  { email: 'cashier@restaurant.test', name: 'Front Desk Cashier', password: 'cashier123', role: Role.CASHIER },
];

async function main() {
  console.log('Seeding database…');

  // ── Staff accounts ──────────────────────────────────────────────────────
  for (const s of STAFF) {
    const passwordHash = await bcrypt.hash(s.password, 10);
    await prisma.user.upsert({
      where: { email: s.email },
      update: { name: s.name, role: s.role, passwordHash },
      create: { email: s.email, name: s.name, role: s.role, passwordHash },
    });
    console.log(`  ✓ staff ${s.role.padEnd(7)} ${s.email} / ${s.password}`);
  }

  // ── Tables (each gets a unique QR token) ────────────────────────────────
  const tableCount = 12;
  for (let n = 1; n <= tableCount; n += 1) {
    const seats = n <= 4 ? 2 : n <= 9 ? 4 : 8;
    await prisma.restaurantTable.upsert({
      where: { number: n },
      update: { seats },
      create: {
        number: n,
        label: `Table ${n}`,
        seats,
        isActive: true,
        qrToken: randomBytes(9).toString('hex'),
      },
    });
  }
  console.log(`  ✓ ${tableCount} tables`);

  // ── Menu ────────────────────────────────────────────────────────────────
  let itemCount = 0;
  for (const group of MENU) {
    const category = await prisma.menuCategory.upsert({
      where: { name: group.category },
      update: { sortOrder: group.sortOrder },
      create: { name: group.category, sortOrder: group.sortOrder },
    });

    let sort = 0;
    for (const item of group.items) {
      sort += 1;
      // MenuItem has no natural unique key besides id, so match on (category,name).
      const existing = await prisma.menuItem.findFirst({
        where: { categoryId: category.id, name: item.name },
      });
      if (existing) {
        await prisma.menuItem.update({
          where: { id: existing.id },
          data: {
            description: item.description,
            price: item.price,
            imageUrl: item.imageUrl,
            sortOrder: sort,
          },
        });
      } else {
        await prisma.menuItem.create({
          data: {
            categoryId: category.id,
            name: item.name,
            description: item.description,
            price: item.price,
            imageUrl: item.imageUrl,
            sortOrder: sort,
            isAvailable: true,
          },
        });
      }
      itemCount += 1;
    }
  }
  console.log(`  ✓ ${MENU.length} categories / ${itemCount} menu items`);

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
