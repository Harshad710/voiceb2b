function normalizeAddress(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/ +/g, ' ');
}

function validateAddress(raw) {
  if (typeof raw !== 'string' || /[\r\n]/.test(raw)) {
    return {
      valid: false,
      value: '',
      error: 'Address must be 3 to 15 words on one line.',
    };
  }
  const normalized = raw.trim().replace(/\s+/g, ' ');
  const words = normalized ? normalized.split(' ') : [];
  if (words.length < 3 || words.length > 15 || normalized.length > 150) {
    return {
      valid: false,
      value: normalized,
      error: 'Address must be 3 to 15 words on one line.',
    };
  }
  return { valid: true, value: normalized, error: null };
}

function validatePhone(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d{10}$/.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Phone number must be 10 digits.',
    };
  }
  return { valid: true, value: trimmed, error: null };
}

function validateName(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (trimmed.length < 2 || trimmed.length > 50) {
    return {
      valid: false,
      value: trimmed,
      error: 'Name must be 2 to 50 characters.',
    };
  }
  return { valid: true, value: trimmed, error: null };
}

module.exports = {
  normalizeAddress,
  validateAddress,
  validatePhone,
  validateName,
};
