import { BakeryItem, MenuCategory, Weekday } from '../types/bakery';

export const BAKERY_INFO = {
  name: 'The Cheesecake Studio',
  address: '418 Alder Street, Portland, OR 97205',
  phone: '(503) 555-0148',
  email: 'hello@thecheesecakestudio.com',
  hours: [
    { days: 'Mon – Fri', time: '11:00 AM – 10:00 PM' },
    { days: 'Saturday – Sunday', time: '11:00 AM – 11:00 PM' },
  ],
  freeDeliveryThreshold: 1500,
  deliveryFee: 99,
  taxRate: 0.0,
};

export const WEEKDAYS: Weekday[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function getTodayWeekday(): Weekday {
  const index = new Date().getDay();
  const map: Weekday[] = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  return map[index] ?? 'Tuesday';
}

export const MENU_CATEGORY_LIST: MenuCategory[] = [
  'No Bake Cheesecake',
  'Burnt Basque',
  'Brownies',
  'Tiramisu',
  'Tres Leches',
  'Cookie Tins',
  'Arabian Kunafa',
  'Add-Ons',
];

export const CATEGORIES: ('All' | MenuCategory)[] = ['All', ...MENU_CATEGORY_LIST];

export const PICKUP_SLOTS = [
  { id: 'today-1200', label: 'Today, 12:00 – 12:30 PM', tag: 'Midday' },
  { id: 'today-1430', label: 'Today, 2:30 – 3:00 PM', tag: 'Afternoon' },
  { id: 'today-1700', label: 'Today, 5:00 – 5:30 PM', tag: 'Evening' },
  { id: 'today-1930', label: 'Today, 7:30 – 8:00 PM', tag: 'After Dinner' },
  { id: 'tomorrow-1130', label: 'Tomorrow, 11:30 AM – 12:00 PM', tag: 'Fresh Set' },
];

// Helper builders for crisp, consistent entries
function noBake(id: string, name: string, price: number, shortDescription: string, extraAllergens: string[] = []): BakeryItem {
  return {
    id: `nb-${id}`,
    name: `${name} Cheesecake`,
    category: 'No Bake Cheesecake',
    price,
    weight: 'Single Slice',
    shortDescription,
    description: `Velvety whipped cream cheese layered over a buttery biscuit base, finished fresh with ${name.toLowerCase()} topping. Served chilled.`,
    ingredients: ['Cream cheese', 'Heavy cream', 'Butter', 'Digestive biscuit crust', name],
    allergens: ['Dairy', 'Wheat', ...extraAllergens],
    dietary: ['Vegetarian'],
    bakeTime: 'Chilled Fresh',
    variants: [{ id: 'single', label: 'Single Slice', priceDelta: 0 }],
  };
}

function burntBasque(id: string, name: string, slicePrice: number, g250Price: number, shortDescription: string, extraAllergens: string[] = []): BakeryItem {
  return {
    id: `bb-${id}`,
    name: `${name} Burnt Basque`,
    category: 'Burnt Basque',
    price: slicePrice,
    weight: 'Slice / 250g',
    shortDescription,
    description: `High-heat caramelized crust giving way to a custardy, ultra-creamy center finished with ${name.toLowerCase()}. Available as a slice or 250g cake.`,
    ingredients: ['Cream cheese', 'Fresh cream', 'Sugar', 'Vanilla', name],
    allergens: ['Dairy', ...extraAllergens],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [
      { id: 'slice', label: 'Slice', priceDelta: 0 },
      { id: '250g', label: '250g', priceDelta: g250Price - slicePrice },
    ],
  };
}

function brownie(id: string, name: string, singlePrice: number, tubPrice: number, shortDescription: string, extraAllergens: string[] = []): BakeryItem {
  return {
    id: `br-${id}`,
    name: `${name} Brownie`,
    category: 'Brownies',
    price: singlePrice,
    weight: 'Single Pack / Tub',
    shortDescription,
    description: `Rich, fudgy crackle-top chocolate brownie finished with ${name.toLowerCase()}. Choose a single pack or an indulgent tub.`,
    ingredients: ['Cocoa', 'Couverture chocolate', 'Butter', 'Flour', 'Sugar', name],
    allergens: ['Wheat', 'Dairy', ...extraAllergens],
    dietary: ['Vegetarian'],
    bakeTime: 'Baked Daily',
    variants: [
      { id: 'single', label: 'Single Pack', priceDelta: 0 },
      { id: 'tub', label: 'Tub', priceDelta: tubPrice - singlePrice },
    ],
  };
}

function tiramisu(id: string, name: string, price: number, shortDescription: string, extraAllergens: string[] = []): BakeryItem {
  return {
    id: `tm-${id}`,
    name: `${name} Tiramisu`,
    category: 'Tiramisu',
    price,
    weight: 'Single Tub',
    shortDescription,
    description: `Espresso-soaked sponge layered with airy mascarpone cream and finished with ${name.toLowerCase()}.`,
    ingredients: ['Mascarpone', 'Espresso', 'Sponge fingers', 'Whipped cream', name],
    allergens: ['Dairy', 'Wheat', ...extraAllergens],
    dietary: ['Vegetarian'],
    bakeTime: 'Chilled Daily',
    variants: [{ id: 'tub', label: 'Single Tub', priceDelta: 0 }],
  };
}

function tresLeches(id: string, name: string, price: number, shortDescription: string, extraAllergens: string[] = []): BakeryItem {
  return {
    id: `tl-${id}`,
    name: `${name} Tres Leches`,
    category: 'Tres Leches',
    price,
    weight: 'Single Tub',
    shortDescription,
    description: `Featherlight vanilla sponge soaked in three-milk syrup, topped with soft cream and ${name.toLowerCase()}.`,
    ingredients: ['Milk', 'Condensed milk', 'Cream', 'Soft sponge', 'Vanilla', name],
    allergens: ['Dairy', 'Wheat', ...extraAllergens],
    dietary: ['Vegetarian'],
    bakeTime: 'Chilled Daily',
    variants: [{ id: 'tub', label: 'Single Tub', priceDelta: 0 }],
  };
}

function cookieTin(id: string, name: string, g350Price: number, g650Price: number, shortDescription: string, extraAllergens: string[] = []): BakeryItem {
  return {
    id: `ct-${id}`,
    name: `${name} Cookie Tin`,
    category: 'Cookie Tins',
    price: g350Price,
    weight: '350g / 650g',
    shortDescription,
    description: `Warm, chewy gourmet cookies packed neatly in our keepsake tin, generously loaded with ${name.toLowerCase()}.`,
    ingredients: ['Butter', 'Flour', 'Brown sugar', 'Vanilla', name],
    allergens: ['Wheat', 'Dairy', ...extraAllergens],
    dietary: ['Vegetarian'],
    bakeTime: 'Baked Fresh',
    variants: [
      { id: '350g', label: '350g', priceDelta: 0 },
      { id: '650g', label: '650g', priceDelta: g650Price - g350Price },
    ],
  };
}

// Complete 75-item menu transcribed exactly from The Cheesecake Studio menu sheets
export const MENU_CATALOG_ITEMS: BakeryItem[] = [
  // 1. No Bake Cheesecake (15)
  noBake('oreo', 'Oreo', 149, 'Crushed dark Oreo cookie base with creamy cheesecake and cookie crumble.'),
  noBake('coffee', 'Coffee', 149, 'Smooth roasted espresso cream cheese over a toasted biscuit crust.'),
  noBake('dairymilk', 'Dairymilk', 159, 'Silky no-bake cheesecake finished with creamy Dairy Milk chocolate ganache.'),
  noBake('white-chocolate', 'White Chocolate', 159, 'Delicate whipped white chocolate cheesecake with crisp white curls.'),
  noBake('chocos', 'Chocos', 159, 'Velvety chocolate cheesecake crowned with crunchy Chocos cereal bites.'),
  noBake('blueberry', 'Blueberry', 169, 'Classic chilled cheesecake topped with tangy slow-cooked blueberry compote.'),
  noBake('strawberry', 'Strawberry', 169, 'Sweet strawberry preserve swirled generously over silky cream cheese.'),
  noBake('nutella', 'Nutella', 169, 'Rich roasted hazelnut cocoa spread layered over whipped cheesecake.', ['Tree Nuts']),
  noBake('dark-chocolate', 'Dark Chocolate', 179, 'Bittersweet dark chocolate ganache poured smooth over chilled cheesecake.'),
  noBake('lotus-biscoff', 'Lotus Biscoff', 189, 'Spiced caramelized biscuit base with melted Biscoff spread and crumb.'),
  noBake('kitkat', 'KitKat', 189, 'Creamy chocolate cheesecake loaded with crisp wafer KitKat chunks.'),
  noBake('mango', 'Mango', 189, 'Sunny ripe mango puree glazed over cool whipped cheesecake.'),
  noBake('pistachio', 'Pistachio', 199, 'Roasted green pistachio cream and crushed nut garnish.', ['Tree Nuts']),
  noBake('ferrero-rocher', 'Ferrero Rocher', 199, 'Hazelnut praline cream cheese crowned with crisp Ferrero Rocher.', ['Tree Nuts']),
  noBake('kunafa', 'Kunafa', 249, 'Signature pistachio cream cheesecake layered with crisp golden toasted kunafa.', ['Tree Nuts']),

  // 2. Burnt Basque Cheesecake (12)
  burntBasque('classic', 'Classic', 189, 359, 'Deeply caramelized top with a custard-soft vanilla cream cheese center.'),
  burntBasque('chocolate', 'Chocolate', 199, 379, 'Velvety baked chocolate cheesecake with bittersweet caramelized edges.'),
  burntBasque('nutella', 'Nutella', 199, 379, 'Molten Basque center swirled and finished with glossy Nutella.', ['Tree Nuts']),
  burntBasque('biscoff', 'Biscoff', 199, 379, 'Caramelized Basque slice draped in warm Lotus Biscoff butter.'),
  burntBasque('white-chocolate', 'White Chocolate', 199, 379, 'Rich creamy white chocolate baked until deeply golden on top.'),
  burntBasque('dark-chocolate', 'Dark Chocolate', 199, 379, 'Intense dark cocoa Basque finished with glossy dark ganache.'),
  burntBasque('mango', 'Mango', 199, 379, 'Signature soft Basque topped with bright Alphonso-style mango glaze.'),
  burntBasque('strawberry', 'Strawberry', 199, 379, 'Warm caramelized cheesecake balanced with vibrant strawberry compote.'),
  burntBasque('blueberry', 'Blueberry', 199, 379, 'Creamy baked Basque topped with sweet-tart blueberry reduction.'),
  burntBasque('kitkat', 'KitKat', 199, 379, 'Silky chocolate Basque finished with crunchy KitKat shards.'),
  burntBasque('pistachio', 'Pistachio', 199, 379, 'Roasted pistachio butter poured over our soft baked Basque.', ['Tree Nuts']),
  burntBasque('ferrero-rocher', 'Ferrero Rocher', 219, 399, 'Hazelnut chocolate Basque crowned with Ferrero Rocher and toasted nuts.', ['Tree Nuts']),

  // 3. Brownies & Signature Boxes (9 + 4)
  brownie('classic', 'Classic', 59, 149, 'Dense, fudgy dark cocoa brownie with a glossy crinkle top.'),
  brownie('milk-chocolate', 'Milk Chocolate', 79, 179, 'Rich brownie generously topped with smooth melted milk chocolate.'),
  brownie('white-chocolate', 'White Chocolate', 79, 179, 'Fudgy cocoa square finished with sweet silky white chocolate drizzle.'),
  brownie('biscoff', 'Biscoff', 79, 179, 'Warm chocolate brownie swirled with spiced Lotus Biscoff spread.'),
  brownie('nutella', 'Nutella', 79, 179, 'Gooey chocolate fudge brownie coated in rich Nutella.', ['Tree Nuts']),
  brownie('coffee', 'Coffee', 79, 179, 'Deep espresso-infused brownie with bold mocha finish.'),
  brownie('dark-chocolate', 'Dark Chocolate', 89, 179, 'Extra-intense bittersweet dark chocolate fudge brownie.'),
  brownie('pistachio', 'Pistachio', 89, 179, 'Rich brownie topped with silky roasted pistachio cream.', ['Tree Nuts']),
  brownie('ferrero-nutella', 'Ferrero Nutella', 109, 199, 'Loaded Nutella brownie topped with crisp Ferrero Rocher hazelnut crumble.', ['Tree Nuts']),
  {
    id: 'box-4pc-brownie',
    name: '4 Piece Brownie Box',
    category: 'Brownies',
    price: 399,
    weight: 'Box of 4',
    shortDescription: 'Signature assorted gift box featuring four full-size fudgy brownies.',
    description: 'Four handcrafted brownies packed cleanly in our signature ribbon box — ideal for gifting or sharing.',
    ingredients: ['Couverture chocolate', 'Butter', 'Cocoa', 'Flour', 'Sugar'],
    allergens: ['Wheat', 'Dairy', 'Tree Nuts'],
    dietary: ['Vegetarian'],
    bakeTime: 'Packed Fresh',
    variants: [{ id: 'box', label: '4 Pieces', priceDelta: 0 }],
  },
  {
    id: 'box-16pc-bites',
    name: '16 Piece Brownie Bites Box',
    category: 'Brownies',
    price: 399,
    weight: '16 Bites',
    shortDescription: 'Bite-sized assortment of sixteen rich chocolate brownies.',
    description: 'Sixteen fudgy brownie bites finished with assorted chocolate and nut toppings for effortless sharing.',
    ingredients: ['Couverture chocolate', 'Butter', 'Cocoa', 'Flour', 'Sugar'],
    allergens: ['Wheat', 'Dairy', 'Tree Nuts'],
    dietary: ['Vegetarian'],
    bakeTime: 'Packed Fresh',
    variants: [{ id: 'box', label: '16 Bites', priceDelta: 0 }],
  },
  {
    id: 'box-9pc-brownie',
    name: '9 Piece Brownie Box',
    category: 'Brownies',
    price: 999,
    weight: 'Box of 9',
    shortDescription: 'Celebration box of nine generous signature brownies.',
    description: 'Nine full-size assorted brownies in our studio gift box, curated fresh from the morning bake.',
    ingredients: ['Couverture chocolate', 'Butter', 'Cocoa', 'Flour', 'Sugar'],
    allergens: ['Wheat', 'Dairy', 'Tree Nuts'],
    dietary: ['Vegetarian'],
    bakeTime: 'Packed Fresh',
    variants: [{ id: 'box', label: '9 Pieces', priceDelta: 0 }],
  },
  {
    id: 'box-36pc-bites',
    name: '36 Piece Brownie Bites Box',
    category: 'Brownies',
    price: 999,
    weight: '36 Bites',
    shortDescription: 'Party platter box of thirty-six assorted fudgy brownie bites.',
    description: 'Thirty-six decadent brownie bites ideal for birthdays, office gatherings, and celebrations.',
    ingredients: ['Couverture chocolate', 'Butter', 'Cocoa', 'Flour', 'Sugar'],
    allergens: ['Wheat', 'Dairy', 'Tree Nuts'],
    dietary: ['Vegetarian'],
    bakeTime: 'Packed Fresh',
    variants: [{ id: 'box', label: '36 Bites', priceDelta: 0 }],
  },

  // 4. Tiramisu (7)
  tiramisu('classic', 'Classic', 219, 'Espresso-soaked sponge, whipped mascarpone cream, and cocoa dusting.'),
  tiramisu('nutella', 'Nutella', 229, 'Classic coffee mascarpone layered with silky Nutella swirls.', ['Tree Nuts']),
  tiramisu('chocolate', 'Chocolate', 229, 'Velvety chocolate cream balanced with freshly brewed espresso sponge.'),
  tiramisu('biscoff', 'Biscoff', 249, 'Caramelized Biscoff biscuit cream paired with light coffee-soaked sponge.'),
  tiramisu('dark-chocolate', 'Dark Chocolate', 249, 'Rich bittersweet dark chocolate shavings over espresso mascarpone.'),
  tiramisu('pistachio', 'Pistachio', 249, 'Delicate roasted pistachio cream layered over espresso sponge.', ['Tree Nuts']),
  tiramisu('ferrero-rocher', 'Ferrero Rocher', 249, 'Hazelnut praline mascarpone topped with Ferrero Rocher.', ['Tree Nuts']),

  // 5. Tres Leches (6)
  tresLeches('classic', 'Classic', 199, 'Ultra-moist vanilla sponge soaked in chilled three-milk cream.'),
  tresLeches('biscoff', 'Biscoff', 249, 'Spiced Lotus Biscoff drizzle over pillowy three-milk soaked cake.'),
  tresLeches('nutella', 'Nutella', 249, 'Chilled milk cake layered with lush hazelnut Nutella cream.', ['Tree Nuts']),
  tresLeches('chocolate', 'Chocolate', 249, 'Chocolate-soaked tres leches finished with silky cocoa whipped cream.'),
  tresLeches('pistachio', 'Pistachio', 249, 'Fragrant green pistachio milk soak with crushed toasted pistachios.', ['Tree Nuts']),
  tresLeches('mango', 'Mango', 249, 'Bright tropical mango cream draped over cool soaked sponge.'),

  // 6. Cookie Tins & Cakes (6 + 2)
  cookieTin('milk-chocolate', 'Milk Chocolate', 499, 799, 'Crisp-edged chewy cookies packed with creamy milk chocolate chunks.'),
  cookieTin('dark-chocolate', 'Dark Chocolate', 499, 799, 'Deep cocoa cookies studded with bittersweet dark chocolate shards.'),
  cookieTin('biscoff', 'Biscoff', 599, 899, 'Caramelized brown butter cookies stuffed with Lotus Biscoff butter.'),
  cookieTin('nutella', 'Nutella', 559, 859, 'Soft-baked chocolate chip cookies filled with molten Nutella.', ['Tree Nuts']),
  cookieTin('kinder-bueno', 'Kinder Bueno', 649, 949, 'Decadent wafer-hazelnut stuffed cookies topped with Kinder Bueno.', ['Tree Nuts']),
  cookieTin('white-double-choco', 'White Chocolate with Double Choco', 649, 949, 'Double chocolate dough loaded with creamy white chocolate chunks.'),
  {
    id: 'cake-dream-tin',
    name: 'Dream Cake Tin',
    category: 'Cookie Tins',
    price: 499,
    weight: '400 g',
    shortDescription: 'Five-layer crackable chocolate ganache torte chilled in a keepsake tin.',
    description: 'Signature layered chocolate sponge, silky mousse, and snap-crisp dark chocolate shell dusted with cocoa.',
    ingredients: ['Dark chocolate', 'Cocoa', 'Fresh cream', 'Soft sponge', 'Butter'],
    allergens: ['Dairy', 'Wheat'],
    dietary: ['Vegetarian'],
    bakeTime: 'Chilled Daily',
    variants: [{ id: '400g', label: '400g Tin', priceDelta: 0 }],
  },
  {
    id: 'cake-dot-400g',
    name: 'Dot Cake',
    category: 'Cookie Tins',
    price: 499,
    weight: '400 g',
    shortDescription: 'Soft layered celebration cake dotted with rich chocolate ganache.',
    description: 'Moist house sponge layered generously and finished with our signature dot ganache pattern.',
    ingredients: ['Chocolate ganache', 'Fresh cream', 'Soft sponge', 'Butter'],
    allergens: ['Dairy', 'Wheat'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: '400g', label: '400g Cake', priceDelta: 0 }],
  },

  // 7. Arabian Kunafa (4)
  {
    id: 'ku-pistachio-tub',
    name: 'Pistachio Kunafa Tub',
    category: 'Arabian Kunafa',
    price: 249,
    weight: 'Single Tub',
    shortDescription: 'Crispy golden toasted kataifi pastry folded in rich pistachio cream.',
    description: 'Buttery oven-toasted kunafa threads layered with lush green pistachio cream and chilled ganache.',
    ingredients: ['Kataifi pastry', 'Pistachio cream', 'Butter', 'Milk chocolate'],
    allergens: ['Wheat', 'Dairy', 'Tree Nuts'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: 'tub', label: 'Single Tub', priceDelta: 0 }],
  },
  {
    id: 'ku-hazelnut-tub',
    name: 'Hazelnut Kunafa Tub',
    category: 'Arabian Kunafa',
    price: 249,
    weight: 'Single Tub',
    shortDescription: 'Crisp toasted kunafa layered with roasted hazelnut chocolate praline.',
    description: 'Crunchy golden kataifi balanced with velvety hazelnut cream in an indulgent single tub.',
    ingredients: ['Kataifi pastry', 'Hazelnut cream', 'Butter', 'Chocolate'],
    allergens: ['Wheat', 'Dairy', 'Tree Nuts'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: 'tub', label: 'Single Tub', priceDelta: 0 }],
  },
  {
    id: 'ku-biscoff-tub',
    name: 'Biscoff Kunafa Tub',
    category: 'Arabian Kunafa',
    price: 259,
    weight: 'Single Tub',
    shortDescription: 'Warm spiced Lotus Biscoff butter woven into crisp toasted kunafa.',
    description: 'Caramelized Biscoff spread paired with buttery crisp kataifi pastry and silky cream.',
    ingredients: ['Kataifi pastry', 'Lotus Biscoff spread', 'Butter', 'Cream'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: 'tub', label: 'Single Tub', priceDelta: 0 }],
  },
  {
    id: 'ku-dubai-chocolate',
    name: 'Dubai Kunafa Chocolate',
    category: 'Arabian Kunafa',
    price: 449,
    weight: '200 g',
    shortDescription: 'Thick Belgian-style chocolate bar filled with crunchy pistachio kunafa.',
    description: 'Our viral studio bar: snappy tempered milk chocolate filled generously with buttery toasted kataifi and green pistachio cream.',
    ingredients: ['Milk chocolate', 'Kataifi pastry', 'Pistachio paste', 'Tahini', 'Butter'],
    allergens: ['Dairy', 'Wheat', 'Tree Nuts', 'Sesame'],
    dietary: ['Vegetarian'],
    bakeTime: 'Limited Batch',
    variants: [{ id: '200g', label: '200g Bar', priceDelta: 0 }],
  },

  // 8. Add-Ons (10)
  {
    id: 'ao-molten-cookie',
    name: 'Molten Cookie with Ice Cream',
    category: 'Add-Ons',
    price: 199,
    weight: 'Served Warm',
    shortDescription: 'Warm gooey chocolate chip skillet cookie paired with vanilla ice cream.',
    description: 'Fresh-baked soft cookie with a molten chocolate center served alongside cold vanilla bean scoop.',
    ingredients: ['Chocolate chips', 'Butter', 'Flour', 'Vanilla ice cream'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'To Order',
    variants: [{ id: 'single', label: 'Single Serving', priceDelta: 0 }],
  },
  {
    id: 'ao-strawberry-molten',
    name: 'Strawberry Molten Cookie with Ice Cream',
    category: 'Add-Ons',
    price: 249,
    weight: 'Served Warm',
    shortDescription: 'Warm molten cookie topped with strawberry compote and vanilla ice cream.',
    description: 'Gooey chocolate cookie draped in sweet-tart strawberry glaze and cold vanilla scoop.',
    ingredients: ['Chocolate chips', 'Strawberry compote', 'Butter', 'Vanilla ice cream'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'To Order',
    variants: [{ id: 'single', label: 'Single Serving', priceDelta: 0 }],
  },
  {
    id: 'ao-strawberry-mud-cake',
    name: 'Strawberry Mud Cake',
    category: 'Add-Ons',
    price: 239,
    weight: 'Single Tub',
    shortDescription: 'Dense chocolate mud cake layered with fresh strawberry glaze.',
    description: 'Rich moist dark mud cake finished with glossy strawberry sauce and soft cream.',
    ingredients: ['Dark chocolate', 'Strawberries', 'Cocoa', 'Fresh cream'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: 'single', label: 'Single Portion', priceDelta: 0 }],
  },
  {
    id: 'ao-london-strawberry',
    name: 'London Strawberry',
    category: 'Add-Ons',
    price: 199,
    weight: 'Single Cup',
    shortDescription: 'Juicy fresh strawberries drenched in warm silky milk chocolate.',
    description: 'Inspired by Borough Market: crisp ripe strawberries finished generously with melted chocolate ganache.',
    ingredients: ['Fresh strawberries', 'Milk chocolate'],
    allergens: ['Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'To Order',
    variants: [{ id: 'cup', label: 'Single Cup', priceDelta: 0 }],
  },
  {
    id: 'ao-choco-crunch-tub',
    name: 'Choco Crunch Tub',
    category: 'Add-Ons',
    price: 149,
    weight: 'Single Tub',
    shortDescription: 'Crispy chocolate pearls layered with airy whipped chocolate mousse.',
    description: 'Light, crunchy chocolate dessert tub built for spooning straight from the fridge.',
    ingredients: ['Crispy chocolate pearls', 'Milk chocolate mousse', 'Fresh cream'],
    allergens: ['Dairy', 'Wheat'],
    dietary: ['Vegetarian'],
    bakeTime: 'Chilled Daily',
    variants: [{ id: 'tub', label: 'Single Tub', priceDelta: 0 }],
  },
  {
    id: 'ao-dot-cake',
    name: 'Dot Cake',
    category: 'Add-Ons',
    price: 99,
    weight: 'Single Slice',
    shortDescription: 'Mini single serving of our signature chocolate ganache dot cake.',
    description: 'Moist chocolate sponge finished with soft ganache dots for a quick sweet craving.',
    ingredients: ['Chocolate ganache', 'Fresh cream', 'Soft sponge'],
    allergens: ['Dairy', 'Wheat'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: 'slice', label: 'Single Serving', priceDelta: 0 }],
  },
  {
    id: 'ao-brownie-ice-cream',
    name: 'Brownie with Ice Cream',
    category: 'Add-Ons',
    price: 149,
    weight: 'Served Warm',
    shortDescription: 'Warm classic fudgy brownie topped with chilled vanilla ice cream.',
    description: 'Crisp-topped studio brownie warmed slightly and crowned with a scoop of creamy vanilla.',
    ingredients: ['House brownie', 'Chocolate drizzle', 'Vanilla ice cream'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'To Order',
    variants: [{ id: 'single', label: 'Single Serving', priceDelta: 0 }],
  },
  {
    id: 'ao-scoopable-cookie-tin',
    name: 'Scoopable Cookie Tin (Small)',
    category: 'Add-Ons',
    price: 129,
    weight: 'Small Tin',
    shortDescription: 'Soft warm spoonable chocolate chip cookie baked inside a mini tin.',
    description: 'Gooey underbaked cookie center dotted with melting chocolate chunks, ready to scoop.',
    ingredients: ['Butter', 'Brown sugar', 'Flour', 'Chocolate chunks'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'Fresh Daily',
    variants: [{ id: 'small', label: 'Small Tin', priceDelta: 0 }],
  },
  {
    id: 'ao-korean-garlic-classic',
    name: 'Korean Garlic Bun (Classic)',
    category: 'Add-Ons',
    price: 149,
    weight: 'Single Bun',
    shortDescription: 'Soft brioche bun filled with sweetened cream cheese and garlic herb butter.',
    description: 'Fluffy golden bun piped generously with cool cream cheese and soaked in savory roasted garlic butter.',
    ingredients: ['Brioche bun', 'Cream cheese', 'Garlic butter', 'Parsley'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'Baked Warm',
    variants: [{ id: 'single', label: 'Single Bun', priceDelta: 0 }],
  },
  {
    id: 'ao-korean-garlic-tandoori',
    name: 'Korean Garlic Bun (Tandoori)',
    category: 'Add-Ons',
    price: 179,
    weight: 'Single Bun',
    shortDescription: 'Smoky spiced tandoori cream cheese stuffed in warm garlic butter brioche.',
    description: 'Our signature savory twist combining soft garlic herb brioche with creamy spiced tandoori filling.',
    ingredients: ['Brioche bun', 'Cream cheese', 'Tandoori spice blend', 'Garlic butter'],
    allergens: ['Wheat', 'Dairy'],
    dietary: ['Vegetarian'],
    bakeTime: 'Baked Warm',
    variants: [{ id: 'single', label: 'Single Bun', priceDelta: 0 }],
  },
];

// Lookup helper for rotating daily specials
function pickItem(id: string, batchLimit: number, bakeTime: string): BakeryItem {
  const found = MENU_CATALOG_ITEMS.find((i) => i.id === id)!;
  return {
    ...found,
    isDailySpecial: true,
    batchLimit,
    bakeTime,
  };
}

export const WEEKLY_SPECIALS_SCHEDULE: Record<
  Weekday,
  { note: string; items: BakeryItem[] }
> = {
  Monday: {
    note: 'Start the week with chilled pistachio kunafa cheesecake, classic burnt basque, and warm garlic buns.',
    items: [
      pickItem('nb-kunafa', 16, '11:30 AM'),
      pickItem('bb-classic', 14, '12:00 PM'),
      pickItem('ao-korean-garlic-classic', 20, '1:00 PM'),
    ],
  },
  Tuesday: {
    note: 'Today’s highlights feature crispy kunafa cheesecake, pistachio burnt basque, and viral Dubai chocolate.',
    items: [
      pickItem('nb-kunafa', 18, '11:30 AM'),
      pickItem('bb-pistachio', 12, '12:00 PM'),
      pickItem('ku-dubai-chocolate', 10, '12:30 PM'),
    ],
  },
  Wednesday: {
    note: 'Midweek decadence: Lotus Biscoff no-bake, Ferrero Rocher tiramisu, and gooey brownie tubs.',
    items: [
      pickItem('nb-lotus-biscoff', 16, '11:30 AM'),
      pickItem('tm-ferrero-rocher', 12, '12:00 PM'),
      pickItem('br-ferrero-nutella', 18, '12:30 PM'),
    ],
  },
  Thursday: {
    note: 'Velvety Ferrero burnt basque alongside spiced tandoori Korean garlic buns and tres leches.',
    items: [
      pickItem('bb-ferrero-rocher', 12, '11:30 AM'),
      pickItem('tl-biscoff', 15, '12:00 PM'),
      pickItem('ao-korean-garlic-tandoori', 20, '1:00 PM'),
    ],
  },
  Friday: {
    note: 'Weekend openers: Dubai kunafa chocolate, Nutella burnt basque, and crackable dream cake tins.',
    items: [
      pickItem('ku-dubai-chocolate', 14, '11:30 AM'),
      pickItem('bb-nutella', 15, '12:00 PM'),
      pickItem('cake-dream-tin', 12, '12:30 PM'),
    ],
  },
  Saturday: {
    note: 'Our fullest weekend spread — reserve early before popular flavors sell out.',
    items: [
      pickItem('nb-ferrero-rocher', 20, '11:30 AM'),
      pickItem('bb-biscoff', 16, '12:00 PM'),
      pickItem('ao-london-strawberry', 24, '1:00 PM'),
    ],
  },
  Sunday: {
    note: 'Slow Sunday favorites: pistachio kunafa tubs, mango tres leches, and molten cookie tins.',
    items: [
      pickItem('ku-pistachio-tub', 18, '11:30 AM'),
      pickItem('tl-mango', 16, '12:00 PM'),
      pickItem('ct-kinder-bueno', 10, '12:30 PM'),
    ],
  },
};
