const { transcribe } = require('../services/stt');
const voiceLimiter = require('../middleware/voiceLimiter');

const BAD_AUDIO_RESPONSE = {
  success: false,
  code: 'VOICE_BAD_AUDIO',
  message: 'No usable audio received.',
};

const UNAVAILABLE_RESPONSE = {
  success: false,
  code: 'VOICE_UNAVAILABLE',
  message: 'Voice search is unavailable. Please type your search.',
};

async function transcribeVoice(req, res) {
  if (!Buffer.isBuffer(req.body) || req.body.length < 1000) {
    return res.status(400).json(BAD_AUDIO_RESPONSE);
  }

  voiceLimiter.record(req.user && req.user.userId);

  try {
    const { text, lowConfidence } = await transcribe(req.body, req.headers['content-type']);
    return res.status(200).json({ success: true, text, lowConfidence });
  } catch (err) {
    if (err && err.code === 'STT_BAD_AUDIO') {
      return res.status(400).json(BAD_AUDIO_RESPONSE);
    }
    return res.status(503).json(UNAVAILABLE_RESPONSE);
  }
}

module.exports = { transcribeVoice };
