const { toRoman } = require('./devanagariMap');

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const TIMEOUT_MS = 10_000;

function parseFloatEnv(val, fallback) {
  if (val === undefined || val === null || String(val).trim() === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

const NO_SPEECH_MAX = parseFloatEnv(process.env.VOICE_NO_SPEECH_MAX, 0.6);
const LOGPROB_MIN = parseFloatEnv(process.env.VOICE_LOGPROB_MIN, -1.5);
const LOW_CONF_LOGPROB = parseFloatEnv(process.env.VOICE_LOWCONF, -1.0);
const COMPRESSION_RATIO_MAX = 2.4;

const PROMPT = 'sabun, tel, chawal, chai, atta, dal, namak, chips, toothpaste';

const MIME_TO_FILENAME = {
  'audio/webm': 'voice.webm',
  'audio/mp4': 'voice.m4a',
  'audio/ogg': 'voice.ogg',
  'audio/mpeg': 'voice.mp3',
  'audio/wav': 'voice.wav',
  'audio/aac': 'voice.aac',
};

const SILENCE_HALLUCINATIONS = new Set([
  'thank you',
  'thanks for watching',
  'you',
  'bye',
]);

const FILLER_WORD_RE = /^(u+h*m+|h+m+|a+h+|e+u*m+|o+h+|oi|mm+|uh+|er+m*|huh|haa+|aa+)$/;

function makeError(message, code) {
  const err = new Error(message);
  err.code = code;
  return err;
}

async function requestGroq(buffer, baseMime, filename, apiKey, language) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: baseMime }), filename);
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  form.append('prompt', PROMPT);
  if (language) {
    form.append('language', language);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res;
  try {
    res = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: controller.signal,
    });
  } catch (err) {
    const reason = err && err.name === 'AbortError' ? 'timeout' : 'network';
    console.error(`STT provider error (${reason})`);
    throw makeError('Speech-to-text service unavailable', 'STT_UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    console.error(`STT provider error (status ${res.status})`);
    if (res.status === 400) {
      throw makeError('Invalid audio input', 'STT_BAD_AUDIO');
    }
    throw makeError('Speech-to-text service unavailable', 'STT_UNAVAILABLE');
  }

  try {
    return await res.json();
  } catch {
    console.error('STT provider error (invalid JSON response)');
    throw makeError('Speech-to-text service unavailable', 'STT_UNAVAILABLE');
  }
}

async function transcribe(buffer, mimeType) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error('STT provider error: missing API key');
    throw makeError('Speech-to-text service unavailable', 'STT_UNAVAILABLE');
  }

  const baseMime = String(mimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const filename = MIME_TO_FILENAME[baseMime];
  if (!filename) {
    throw makeError('Unsupported audio format', 'STT_BAD_AUDIO');
  }

  const initialLang = (process.env.VOICE_LANGUAGE || '').trim() || undefined;
  let data = await requestGroq(buffer, baseMime, filename, apiKey, initialLang);
  let retry = false;

  const firstRaw = String(data.text || '').trim();
  const hasLetters = /\p{L}/u.test(firstRaw);
  const hasLatin = /[A-Za-z]/.test(firstRaw);
  if (hasLetters && !hasLatin) {
    const mappedFirst = toRoman(firstRaw);
    if (!/[A-Za-z]/.test(mappedFirst)) {
      retry = true;
      data = await requestGroq(buffer, baseMime, filename, apiKey, 'hi');
    }
  }

  const providerRaw = String(data.text || '').trim();
  const segments = Array.isArray(data.segments) ? data.segments : null;
  let kept = null;
  let rawText = '';

  if (segments) {
    kept = segments.filter(
      (seg) =>
        !(
          seg.no_speech_prob > NO_SPEECH_MAX ||
          seg.avg_logprob < LOGPROB_MIN ||
          seg.compression_ratio > COMPRESSION_RATIO_MAX
        )
    );
    rawText = kept.map((seg) => seg.text || '').join(' ');
  } else {
    rawText = String(data.text || '');
  }

  const lowConfidence = Boolean(
    kept && kept.some((seg) => seg.avg_logprob < LOW_CONF_LOGPROB)
  );

  let collapsed = rawText.trim().replace(/\s+/g, ' ');
  let mapped = false;
  if (/[\u0900-\u097F]/.test(collapsed)) {
    const converted = toRoman(collapsed);
    if (converted !== collapsed) {
      mapped = true;
      collapsed = converted;
    }
  }

  const cleaned = collapsed
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim();

  const words = cleaned ? cleaned.split(/\s+/) : [];
  const isOnlyFillers = words.length > 0 && words.every((w) => FILLER_WORD_RE.test(w));

  let finalText = collapsed;
  let dropReason = '';
  if (!providerRaw) {
    finalText = '';
    dropReason = 'provider-empty';
  } else if (segments && kept.length === 0) {
    finalText = '';
    dropReason = 'segment-confidence';
  } else if (!collapsed) {
    finalText = '';
    dropReason = 'provider-empty';
  } else if (!/[A-Za-z]/.test(collapsed)) {
    finalText = '';
    dropReason = 'non-latin';
  } else if (cleaned.length < 2) {
    finalText = '';
    dropReason = 'too-short';
  } else if (isOnlyFillers) {
    finalText = '';
    dropReason = 'filler';
  } else if (SILENCE_HALLUCINATIONS.has(cleaned)) {
    finalText = '';
    dropReason = 'hallucination-phrase';
  }

  if (process.env.VOICE_DEBUG === 'true') {
    const segSummary = segments
      ? segments
          .map(
            (s, i) =>
              `#${i}(no_speech=${s.no_speech_prob},avg_logprob=${s.avg_logprob})`
          )
          .join(' ')
      : 'no-segments';
    const dropPart = dropReason ? ` dropped=${dropReason}` : '';
    console.log(
      `VOICE_DEBUG first="${firstRaw}" raw="${providerRaw}" text="${finalText}"${dropPart} lowConf=${lowConfidence} retry=${retry} mapped=${mapped} segments=[${segSummary}]`
    );
  }

  return { text: finalText, lowConfidence };
}

module.exports = { transcribe, PROMPT };
