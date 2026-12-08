const express = require('express');
const router = express.Router();

const protect = require('../middleware/authMiddleware');
const isAdmin = require('../middleware/isAdmin');
const {
  getStats,
  getRetailers,
  getAdminProducts,
  createAdminProduct,
  updateAdminProduct,
  archiveAdminProduct,
  restoreAdminProduct,
} = require('../controllers/adminController');

router.use(protect, isAdmin);

router.get('/stats', getStats);
router.get('/retailers', getRetailers);
router.route('/products')
  .get(getAdminProducts)
  .post(createAdminProduct);
router.put('/products/:id', updateAdminProduct);
router.patch('/products/:id/archive', archiveAdminProduct);
router.patch('/products/:id/restore', restoreAdminProduct);

module.exports = router;
