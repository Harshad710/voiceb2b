require('dotenv').config();
const fs = require('fs');
const mongoose = require('mongoose');
const Product = require('../models/Product');

const slugify = (s) =>
    s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    const products = await Product.find({}, 'name category').sort({ category: 1, name: 1 });

    const lines = products.map(
        (p) => `${p.category || 'no-category'} | ${p.name} | ${slugify(p.name)}.webp`
    );
    fs.writeFileSync('product-checklist.txt', lines.join('\n'));
    console.log(lines.join('\n'));
    console.log(`\nTotal: ${products.length} products`);

    await mongoose.disconnect();
})();