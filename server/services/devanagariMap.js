const WORD_MAP = {
  साबुन: 'sabun',
  तेल: 'tel',
  चावल: 'chawal',
  चाय: 'chai',
  नमक: 'namak',
  दाल: 'dal',
  तूर: 'toor',
  तुअर: 'toor',
  आटा: 'atta',
  चिप्स: 'chips',
  मैगी: 'maggi',
  नूडल्स: 'noodles',
  टूथपेस्ट: 'toothpaste',
  बिस्कुट: 'biscuit',
  बिस्किट: 'biscuit',
  मूंग: 'moong',
  मूँग: 'moong',
  चीनी: 'cheeni',
  दूध: 'doodh',
};

function toRoman(text) {
  return String(text || '').replace(/[\u0900-\u097F]+/g, (word) => {
    if (Object.prototype.hasOwnProperty.call(WORD_MAP, word)) {
      return WORD_MAP[word];
    }
    const normalized = word.replace(/\u093C/g, '').replace(/\u0901/g, '\u0902');
    if (Object.prototype.hasOwnProperty.call(WORD_MAP, normalized)) {
      return WORD_MAP[normalized];
    }
    return word;
  });
}

module.exports = { toRoman };
