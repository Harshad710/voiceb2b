/**
 * seed-products.js — Catalog seed script.
 *
 * Populates the Product collection with realistic FMCG products for
 * Phase 3 (retailer catalog browse) and lays the alias groundwork for
 * Phase 4 (fuzzy search) and Phase 5 (voice search).
 *
 * This script is NEVER imported by server.js or exposed as an API route.
 * Run it manually from the server/ directory:
 *
 *   node scripts/seed-products.js
 *
 * Safe to re-run: each product is matched on {name, brand} and upserted,
 * so re-running updates existing entries in place and adds any missing
 * ones — it never creates duplicates and never wipes the collection.
 */

const fs       = require('fs');
const path     = require('path');
const mongoose = require('mongoose');
const dotenv   = require('dotenv');

// Load .env from the server/ directory (one level up from scripts/)
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Import AFTER dotenv so MONGODB_URI is available
const Product = require('../models/Product');

// ── Product photos ─────────────────────────────────────────────────────────
const PRODUCTS_DIR = path.join(__dirname, '../../client/public/products');
const PHOTO_EXTS   = ['webp', 'png', 'jpg', 'jpeg'];

const slugify = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const photoFor = (name) => {
  const slug = slugify(name);
  for (const ext of PHOTO_EXTS) {
    const filename = `${slug}.${ext}`;
    if (fs.existsSync(path.join(PRODUCTS_DIR, filename))) {
      return `/products/${filename}`;
    }
  }
  return '';
};

// ── Product data ───────────────────────────────────────────────────────────
// Aliases follow a 4-part taxonomy per product (not templated — generic
// aliases only make sense on genuinely generic items):
//   1. English misspelling/typo        — fat-finger typing
//   2. Hindi/Hinglish phonetic (Latin) — spoken/voice search in the
//                                        retailer's actual language
//   3. Dropped-letter / slurred speech — fast or mumbled STT transcription
//   4. Generic/shorthand term          — category-level or brand-shorthand
// Devanagari script is deliberately excluded — that's a Phase 5 concern once
// the actual STT pipeline's output format is known, not something to guess
// at now.

const products = [
  // Staples
  { name: 'Tata Salt', brand: 'Tata', category: 'Staples', weight: '1kg', price: 28,
    aliases: ['namak', 'tata namak', 'salr', 'tata slat', 'nimak', 'salt', 'namah'] },
  { name: 'Aashirvaad Atta', brand: 'ITC', category: 'Staples', weight: '5kg', price: 235,
    aliases: ['atta', 'ashirwad atta', 'ashirvad', 'aata', 'flour', 'gehu ka atta', 'ata'] },
  { name: 'India Gate Basmati Rice', brand: 'India Gate', category: 'Staples', weight: '1kg', price: 95,
    aliases: ['chawal', 'basmati chaval', 'rice', 'indya gate', 'basmti rice', 'chaval'] },
  { name: 'Fortune Sunflower Oil', brand: 'Fortune', category: 'Staples', weight: '1L', price: 145,
    aliases: ['tel', 'sunflower tel', 'fortun oil', 'khana ka tel', 'cooking oil', 'fortune tel', 'heil', 'heel', 'tail', 'oil'] },
  { name: 'Tata Sampann Toor Dal', brand: 'Tata', category: 'Staples', weight: '1kg', price: 165,
    aliases: ['dal', 'toor dal', 'arhar dal', 'tuar dal', 'tata dal', 'sampan dal'] },

  // Beverages
  { name: 'Tata Tea Gold', brand: 'Tata', category: 'Beverages', weight: '500g', price: 260,
    aliases: ['chai', 'chai patti', 'tata chai', 'tea patti', 'tee', 'chai pati'] },
  { name: 'Nescafe Classic Coffee', brand: 'Nestle', category: 'Beverages', weight: '50g', price: 165,
    aliases: ['coffee', 'kophi', 'nescafe classik', 'nes cafe', 'coffe powder'] },
  { name: 'Frooti', brand: 'Parle Agro', category: 'Beverages', weight: '200ml', price: 15,
    aliases: ['mango drink', 'fruti', 'frutti', 'aam ka juice', 'mango juice'] },
  { name: 'Bisleri Mineral Water', brand: 'Bisleri', category: 'Beverages', weight: '1L', price: 20,
    aliases: ['pani', 'paani bottle', 'bisleri botal', 'bisleri water', 'water bottle', 'bisliri'] },

  // Snacks
  { name: 'Lays Classic Salted', brand: 'PepsiCo', category: 'Snacks', weight: '52g', price: 20,
    aliases: ['chips', 'leys', 'lehz', 'aalu chips', 'potato chips', 'lays'] },
  { name: 'Parle-G Biscuits', brand: 'Parle', category: 'Snacks', weight: '100g', price: 10,
    aliases: ['biscuit', 'parle g', 'parlee ji', 'glucose biscuit', 'parle-ji', 'biscut'] },
  { name: "Haldiram's Aloo Bhujia", brand: "Haldiram's", category: 'Snacks', weight: '200g', price: 45,
    aliases: ['bhujia', 'aalu bhujiya', 'haldiram bhujiya', 'namkeen', 'haldirams'] },
  { name: 'Britannia Good Day', brand: 'Britannia', category: 'Snacks', weight: '100g', price: 30,
    aliases: ['good day biscuit', 'gud day', 'britania', 'cashew biscuit', 'guday'] },
  { name: 'Kurkure Masala Munch', brand: 'PepsiCo', category: 'Snacks', weight: '55g', price: 20,
    aliases: ['kurkurey', 'kurkure masala', 'krukure', 'spicy snack', 'kurkary'] },

  // Personal care
  { name: 'Lifebuoy Soap', brand: 'Unilever', category: 'Personal care', weight: '100g', price: 32,
    aliases: ['sabun', 'life boy', 'nahane ka sabun', 'lifeboy soap', 'bathing soap', 'sabon'] },
  { name: 'Colgate Strong Teeth Toothpaste', brand: 'Colgate', category: 'Personal care', weight: '100g', price: 55,
    aliases: ['colgate', 'dant manjan', 'toothpaste', 'colget', 'paste', 'danth majan'] },
  { name: 'Head & Shoulders Shampoo', brand: 'P&G', category: 'Personal care', weight: '180ml', price: 165,
    aliases: ['shampoo', 'head n shoulder', 'shampu', 'hair wash', 'head sholders'] },
  { name: 'Dettol Handwash', brand: 'Reckitt', category: 'Personal care', weight: '200ml', price: 85,
    aliases: ['handwash', 'detol', 'haath dhone wala', 'hand soap liquid', 'detol handwash'] },

  // Home care
  { name: 'Surf Excel Easy Wash Detergent', brand: 'Unilever', category: 'Home care', weight: '1kg', price: 120,
    aliases: ['surf', 'kapde dhone wala powder', 'safe excel', 'detergent powder', 'surph', 'washing powder'] },
  { name: 'Vim Dishwash Bar', brand: 'Unilever', category: 'Home care', weight: '200g', price: 20,
    aliases: ['vim bar', 'bartan dhone wala', 'vim', 'dishwash saban', 'bartan sabun', 'vim bhar'] },
  { name: 'Harpic Toilet Cleaner', brand: 'Reckitt', category: 'Home care', weight: '500ml', price: 95,
    aliases: ['harpik', 'toilet safai', 'bathroom cleaner', 'harpic clener', 'toilet cleaner liquid'] },

  // Confectionery
  { name: 'Cadbury Dairy Milk', brand: 'Mondelez', category: 'Confectionery', weight: '55g', price: 40,
    aliases: ['chocolate', 'dairy milk choklate', 'cadbary', 'chaklet', 'milk chocolate'] },
  { name: 'Amul Butter', brand: 'Amul', category: 'Confectionery', weight: '100g', price: 56,
    aliases: ['makhan', 'amul makhan', 'butter', 'amull', 'makhkan'] },

  // --- NEW ADDITIONS (24 Products) ---

  // Staples
  { name: 'Saffola Gold Oil', brand: 'Saffola', category: 'Staples', weight: '1L', price: 155,
    aliases: ['tel', 'cooking oil', 'safola', 'safola gold', 'safol', 'heil', 'heel', 'tail', 'oil'] }, // Collision: tel, cooking oil
  { name: 'Madhur Sugar', brand: 'Madhur', category: 'Staples', weight: '1kg', price: 50,
    aliases: ['chini', 'shakkar', 'madhur cheeni', 'madhur sugar', 'suger'] },
  { name: 'Tata Sampann Moong Dal', brand: 'Tata', category: 'Staples', weight: '500g', price: 85,
    aliases: ['dal', 'moong dal', 'mung dal', 'tata mung', 'mong dal'] }, // Exception: 4 words to match Toor Dal
  { name: 'Rajdhani Poha', brand: 'Rajdhani', category: 'Staples', weight: '500g', price: 45,
    aliases: ['poha', 'poaha', 'rajdhani', 'chivda', 'rajdani'] },

  // Beverages
  { name: 'Red Label Tea', brand: 'Brooke Bond', category: 'Beverages', weight: '250g', price: 140,
    aliases: ['chai', 'tea patti', 'red lebel', 'red label', 'brok bond'] }, // Collision: chai, tea patti
  { name: 'Coca Cola', brand: 'Coca Cola', category: 'Beverages', weight: '1.25L', price: 65,
    aliases: ['cold drink', 'coke', 'cocacola', 'thanda', 'koka kola'] },
  { name: 'Bru Instant Coffee', brand: 'Bru', category: 'Beverages', weight: '50g', price: 95,
    aliases: ['coffee', 'bru', 'brew coffee', 'bru kofi', 'koffi'] },
  { name: 'Red Bull', brand: 'Red Bull', category: 'Beverages', weight: '250ml', price: 125,
    aliases: ['energy drink', 'redbul', 'red bull', 'red bull can', 'redbal'] },

  // Snacks
  { name: 'Bingo Mad Angles', brand: 'Bingo', category: 'Snacks', weight: '70g', price: 20,
    aliases: ['chips', 'bingo', 'mad angles', 'bngo', 'kurkure type'] }, // Collision: chips
  { name: 'Maggi Masala Noodles', brand: 'Nestle', category: 'Snacks', weight: '70g', price: 14,
    aliases: ['noodles', 'magi', 'maggie', 'maagi', '2 minute noodle'] },
  { name: 'Parle Hide & Seek', brand: 'Parle', category: 'Snacks', weight: '100g', price: 30,
    aliases: ['biscuit', 'hide n seek', 'hiden seek', 'choco chip', 'hidenseek'] },
  { name: 'Britannia Digestive', brand: 'Britannia', category: 'Snacks', weight: '100g', price: 25,
    aliases: ['biscuit', 'digestive', 'britania', 'digestiv', 'healthy biscuit'] },

  // Personal care
  { name: 'Dettol Soap', brand: 'Dettol', category: 'Personal care', weight: '75g', price: 28,
    aliases: ['sabun', 'soap', 'detol', 'dettol sabun', 'detol soap'] }, // Collision: sabun, soap
  { name: 'Pepsodent Toothpaste', brand: 'Pepsodent', category: 'Personal care', weight: '150g', price: 80,
    aliases: ['toothpaste', 'paste', 'pepsodent', 'pepsodant', 'pepsodent paste'] }, // Collision: toothpaste, paste
  { name: 'Glow & Lovely', brand: 'Unilever', category: 'Personal care', weight: '50g', price: 110,
    aliases: ['cream', 'fair n lovely', 'glow n lovely', 'face cream', 'fair and lovely'] },
  { name: 'Ponds Talcum Powder', brand: 'Ponds', category: 'Personal care', weight: '100g', price: 105,
    aliases: ['powder', 'ponds powder', 'face powder', 'pond', 'pondz'] },

  // Home care
  { name: 'Tide Plus', brand: 'P&G', category: 'Home care', weight: '1kg', price: 105,
    aliases: ['detergent', 'washing powder', 'tide', 'tide powder', 'taid'] }, // Collision: detergent, washing powder
  { name: 'Domex Toilet Cleaner', brand: 'Unilever', category: 'Home care', weight: '500ml', price: 90,
    aliases: ['toilet cleaner', 'domex', 'bathroom clener', 'domax', 'toilet acid'] }, // Collision: toilet cleaner
  { name: 'Lizol Surface Cleaner', brand: 'Reckitt', category: 'Home care', weight: '500ml', price: 105,
    aliases: ['floor cleaner', 'lizol', 'pochha liquid', 'lysol', 'lizal'] },
  { name: 'Comfort Fabric Conditioner', brand: 'Unilever', category: 'Home care', weight: '220ml', price: 55,
    aliases: ['fabric conditioner', 'comfort', 'kamfort', 'kapde ka perfume', 'comfart'] },

  // Confectionery
  { name: 'Nestle KitKat', brand: 'Nestle', category: 'Confectionery', weight: '38g', price: 25,
    aliases: ['chocolate', 'kitkat', 'kit kat', 'wafers chocolate', 'kitkat choco'] }, // Collision: chocolate
  { name: 'Center Fresh Gum', brand: 'Perfetti', category: 'Confectionery', weight: '15g', price: 10,
    aliases: ['chewing gum', 'center fresh', 'center fresh gum', 'chuingam', 'centar fresh'] },
  { name: 'Mentos Mint', brand: 'Perfetti', category: 'Confectionery', weight: '10g', price: 10,
    aliases: ['mint', 'mentos', 'mint candy', 'mentoz', 'mentos mint'] },
  { name: 'Kinder Joy', brand: 'Ferrero', category: 'Confectionery', weight: '20g', price: 45,
    aliases: ['chocolate', 'kinder joy', 'toy chocolate', 'kender joy', 'kinderjoy'] } // Natural collision on chocolate too
];

// ── Run ──────────────────────────────────────────────────────────────────
function extractMongoHost(uri) {
  try {
    return new URL(uri).hostname || 'unknown';
  } catch {
    const stripped = String(uri).replace(/^mongodb(\+srv)?:\/\//i, '');
    const afterAuth = stripped.includes('@') ? stripped.split('@').slice(1).join('@') : stripped;
    return afterAuth.split('/')[0].split('?')[0].split(',')[0].split(':')[0] || 'unknown';
  }
}

const run = async () => {
  if (!process.env.MONGODB_URI) {
    console.error('❌  MONGODB_URI is not set in .env — cannot connect.');
    process.exit(1);
  }

  const host = extractMongoHost(process.env.MONGODB_URI);
  console.log(`Target database host: ${host}`);
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!isLocal && !process.argv.includes('--yes')) {
    console.error(`Refusing to run against non-local host "${host}" without --yes.`);
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('📦  MongoDB connected.');

  let insertedCount = 0;
  let updatedCount  = 0;
  let withPhotoCount = 0;
  const missingPhotos = [];

  for (const product of products) {
    const imageUrl = photoFor(product.name);
    if (imageUrl) {
      withPhotoCount += 1;
    } else {
      missingPhotos.push(product.name);
    }

    const doc = {
      ...product,
      imageUrl,
      inStock: true,
    };

    const result = await Product.findOneAndUpdate(
      { name: doc.name, brand: doc.brand },
      { $set: doc },
      { upsert: true, new: true, rawResult: true, setDefaultsOnInsert: true }
    );

    if (result.lastErrorObject && result.lastErrorObject.upserted) {
      insertedCount += 1;
    } else {
      updatedCount += 1;
    }
  }

  const total = await Product.countDocuments();

  console.log('✅  Seed complete.');
  console.log(`    Inserted : ${insertedCount}`);
  console.log(`    Updated  : ${updatedCount}`);
  console.log(`    Total products in collection now: ${total}`);
  console.log(`${withPhotoCount} with photos, ${missingPhotos.length} using placeholder`);
  if (missingPhotos.length > 0) {
    console.log('Products without a photo:');
    for (const name of missingPhotos) {
      console.log(`  - ${name}`);
    }
  }

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error('❌  Failed to seed products:', err.message);
  process.exit(1);
});