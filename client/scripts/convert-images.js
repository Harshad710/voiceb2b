const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const RAW_DIR = path.join(__dirname, '../product-images-raw');
const OUT_DIR = path.join(__dirname, '../public/products');
const VALID_EXTS = new Set(['.jpg', '.jpeg', '.png', '.avif', '.webp', '.gif']);

const KNOWN_SLUGS = [
  'surf-excel-1kg',
  'bisleri-mineral-water',
  'bru-instant-coffee',
  'coca-cola',
  'frooti',
  'nescafe-classic-coffee',
  'red-bull',
  'red-label-tea',
  'tata-tea-gold',
  'amul-butter',
  'cadbury-dairy-milk',
  'center-fresh-gum',
  'kinder-joy',
  'mentos-mint',
  'nestle-kitkat',
  'comfort-fabric-conditioner',
  'domex-toilet-cleaner',
  'harpic-toilet-cleaner',
  'lizol-surface-cleaner',
  'surf-excel-easy-wash-detergent',
  'tide-plus',
  'vim-dishwash-bar',
  'colgate-strong-teeth-toothpaste',
  'dettol-handwash',
  'dettol-soap',
  'glow-lovely',
  'head-shoulders-shampoo',
  'lifebuoy-soap',
  'pepsodent-toothpaste',
  'ponds-talcum-powder',
  'bingo-mad-angles',
  'britannia-digestive',
  'britannia-good-day',
  'haldiram-s-aloo-bhujia',
  'kurkure-masala-munch',
  'lays-classic-salted',
  'maggi-masala-noodles',
  'parle-hide-seek',
  'parle-g-biscuits',
  'aashirvaad-atta',
  'fortune-sunflower-oil',
  'india-gate-basmati-rice',
  'madhur-sugar',
  'rajdhani-poha',
  'saffola-gold-oil',
  'tata-salt',
  'tata-sampann-moong-dal',
  'tata-sampann-toor-dal',
];

const KNOWN_SET = new Set(KNOWN_SLUGS);

const slugify = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function findClosestSlug(slug) {
  let best = null;
  let bestDist = Infinity;
  for (const known of KNOWN_SLUGS) {
    const d = editDistance(slug, known);
    if (d < bestDist) {
      bestDist = d;
      best = known;
    }
  }
  return bestDist <= 3 ? best : null;
}

async function run() {
  const force = process.argv.slice(2).includes('--force');

  if (!fs.existsSync(RAW_DIR)) {
    fs.mkdirSync(RAW_DIR, { recursive: true });
    console.log(`Created missing folder: ${RAW_DIR}`);
  }
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const entries = fs.readdirSync(RAW_DIR, { withFileTypes: true });
  const rawFiles = entries
    .filter((e) => e.isFile() && VALID_EXTS.has(path.extname(e.name).toLowerCase()))
    .map((e) => e.name)
    .sort();

  let converted = 0;
  let skipped = 0;

  const bySlug = new Map();

  for (const fileName of rawFiles) {
    const baseName = path.basename(fileName, path.extname(fileName));
    const slug = slugify(baseName);

    if (!KNOWN_SET.has(slug) && !force) {
      const closest = findClosestSlug(slug);
      const hint = closest ? ` (did you mean "${closest}"?)` : '';
      console.log(`SKIP ${fileName}: unknown slug "${slug}"${hint}`);
      skipped += 1;
      continue;
    }

    const fullPath = path.join(RAW_DIR, fileName);
    const size = fs.statSync(fullPath).size;
    if (!bySlug.has(slug)) {
      bySlug.set(slug, []);
    }
    bySlug.get(slug).push({ fileName, fullPath, size });
  }

  for (const [slug, group] of bySlug.entries()) {
    let chosen = group[0];
    if (group.length > 1) {
      group.sort((a, b) => b.size - a.size);
      chosen = group[0];
      for (let i = 1; i < group.length; i += 1) {
        console.log(
          `SKIP ${group[i].fileName}: duplicate slug "${slug}" (converting larger file ${chosen.fileName})`
        );
        skipped += 1;
      }
    }

    const destName = `${slug}.webp`;
    const destPath = path.join(OUT_DIR, destName);

    const meta = await sharp(chosen.fullPath).metadata();
    const warnings = [];
    if (meta.width && meta.width < 300) {
      warnings.push('low resolution, may look blurry');
    }

    await sharp(chosen.fullPath)
      .rotate()
      .resize({ width: 400, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toFile(destPath);

    const outBytes = fs.statSync(destPath).size;
    const outKb = (outBytes / 1024).toFixed(1);
    if (outBytes > 60 * 1024) {
      warnings.push('output over 60 KB');
    }

    const warnStr = warnings.length ? ` [WARN: ${warnings.join('; ')}]` : '';
    console.log(`${chosen.fileName} -> ${destName} (${outKb} KB)${warnStr}`);
    converted += 1;
  }

  const outFiles = fs.readdirSync(OUT_DIR);
  const existingSlugs = new Set(
    outFiles.map((f) => path.basename(f, path.extname(f)).toLowerCase())
  );
  const missing = KNOWN_SLUGS.filter((s) => !existingSlugs.has(s));

  console.log('');
  console.log(`Converted: ${converted}, Skipped: ${skipped}`);
  console.log(`Missing photos (${missing.length}):`);
  for (const s of missing) {
    console.log(`  - ${s}`);
  }
}

run().catch((err) => {
  console.error('Conversion failed:', err.message);
  process.exit(1);
});
