const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');

const ACTIVE_FILTER = { isActive: { $ne: false } };

function parseAndValidateProduct(body) {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid product payload' };
  }

  const doc = {};

  if (typeof body.name !== 'string' || !body.name.trim()) {
    return { error: 'Product name is required' };
  }
  doc.name = body.name.trim();

  if (body.brand !== undefined) {
    if (typeof body.brand !== 'string') {
      return { error: 'Brand must be a string' };
    }
    doc.brand = body.brand.trim();
  }

  if (body.weight !== undefined) {
    if (typeof body.weight !== 'string') {
      return { error: 'Weight must be a string' };
    }
    doc.weight = body.weight.trim();
  }

  if (body.category !== undefined) {
    if (typeof body.category !== 'string') {
      return { error: 'Category must be a string' };
    }
    doc.category = body.category.trim();
  }

  const rawPrice = body.price;
  const price =
    typeof rawPrice === 'number'
      ? rawPrice
      : typeof rawPrice === 'string' && rawPrice.trim() !== ''
      ? Number(rawPrice)
      : NaN;
  if (!Number.isFinite(price) || price < 0) {
    return { error: 'Price must be a number >= 0' };
  }
  doc.price = price;

  if (body.inStock !== undefined) {
    if (typeof body.inStock !== 'boolean') {
      return { error: 'inStock must be a boolean' };
    }
    doc.inStock = body.inStock;
  }

  if (body.imageUrl !== undefined) {
    if (typeof body.imageUrl !== 'string') {
      return { error: 'imageUrl must be a string' };
    }
    const img = body.imageUrl.trim();
    if (img !== '' && !img.startsWith('/products/') && !img.startsWith('https://')) {
      return { error: "imageUrl must be empty or start with '/products/' or 'https://'" };
    }
    doc.imageUrl = img;
  }

  if (body.aliases !== undefined) {
    let rawList;
    if (Array.isArray(body.aliases)) {
      if (!body.aliases.every((item) => typeof item === 'string')) {
        return { error: 'aliases array must contain only strings' };
      }
      rawList = body.aliases;
    } else if (typeof body.aliases === 'string') {
      rawList = body.aliases.split(',');
    } else {
      return { error: 'aliases must be an array of strings or a comma-separated string' };
    }

    const deduped = [];
    const seen = new Set();
    for (const entry of rawList) {
      const cleaned = entry.trim().toLowerCase();
      if (!cleaned || seen.has(cleaned)) continue;
      if (cleaned.length > 40) {
        return { error: 'Each alias must be at most 40 characters' };
      }
      seen.add(cleaned);
      deduped.push(cleaned);
    }

    if (deduped.length > 20) {
      return { error: 'At most 20 aliases are allowed' };
    }
    doc.aliases = deduped;
  }

  return { doc };
}

const getStats = async (req, res, next) => {
  try {
    const [orderAgg, retailerCount, activeProductCount] = await Promise.all([
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] },
            },
            processingOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'PROCESSING'] }, 1, 0] },
            },
            deliveredOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'DELIVERED'] }, 1, 0] },
            },
            totalRevenue: { $sum: '$totalAmount' },
          },
        },
      ]),
      User.countDocuments({ role: 'RETAILER' }),
      Product.countDocuments(ACTIVE_FILTER),
    ]);

    const stats = orderAgg[0] || {
      totalOrders: 0,
      pendingOrders: 0,
      processingOrders: 0,
      deliveredOrders: 0,
      totalRevenue: 0,
    };

    res.status(200).json({
      success: true,
      data: {
        totalOrders: stats.totalOrders,
        pendingOrders: stats.pendingOrders,
        processingOrders: stats.processingOrders,
        deliveredOrders: stats.deliveredOrders,
        totalRevenue: stats.totalRevenue,
        retailerCount,
        activeProductCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getRetailers = async (req, res, next) => {
  try {
    const data = await User.aggregate([
      { $match: { role: 'RETAILER' } },
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: 'orders',
          localField: '_id',
          foreignField: 'retailerId',
          as: 'orders',
        },
      },
      {
        $project: {
          _id: 1,
          name: 1,
          phone: 1,
          address: 1,
          createdAt: 1,
          orderCount: { $size: '$orders' },
          totalSpent: { $ifNull: [{ $sum: '$orders.totalAmount' }, 0] },
          lastOrderAt: { $ifNull: [{ $max: '$orders.createdAt' }, null] },
        },
      },
    ]);

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

const getAdminProducts = async (req, res, next) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: products.length, data: products });
  } catch (error) {
    next(error);
  }
};

const createAdminProduct = async (req, res, next) => {
  try {
    const { doc, error } = parseAndValidateProduct(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    const product = await Product.create(doc);
    return res.status(201).json({ success: true, data: product });
  } catch (error) {
    return next(error);
  }
};

const updateAdminProduct = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID' });
    }
    const { doc, error } = parseAndValidateProduct(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, doc, {
      new: true,
      runValidators: true,
    });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    return res.status(200).json({ success: true, data: product });
  } catch (error) {
    return next(error);
  }
};

const setProductActive = (isActive) => async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product ID' });
    }
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    );
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    return res.status(200).json({ success: true, data: product });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getStats,
  getRetailers,
  getAdminProducts,
  createAdminProduct,
  updateAdminProduct,
  archiveAdminProduct: setProductActive(false),
  restoreAdminProduct: setProductActive(true),
};
