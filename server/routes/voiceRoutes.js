const express = require('express');
const router = express.Router();

const protect = require('../middleware/authMiddleware');
const voiceLimiter = require('../middleware/voiceLimiter');
const { transcribeVoice } = require('../controllers/voiceController');

router.post(
  '/transcribe',
  protect,
  voiceLimiter,
  express.raw({
    type: (req) => /^audio\//.test(req.headers['content-type'] || ''),
    limit: '1mb',
  }),
  transcribeVoice
);

router.use((err, req, res, next) => {
  if (
    err &&
    (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413)
  ) {
    return res.status(413).json({
      success: false,
      code: 'VOICE_TOO_LARGE',
      message: 'Audio recording is too large.',
    });
  }
  return next(err);
});

module.exports = router;
