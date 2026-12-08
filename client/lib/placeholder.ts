const BG_COLOR = '#E6F1FB';
const ICON_COLOR = '#185FA5';

const CATEGORY_ICON_SHAPES: Record<string, string> = {
  'Staples': `
    <line x1="100" y1="50" x2="100" y2="150" stroke="${ICON_COLOR}" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="80" cy="70" rx="12" ry="20" fill="${ICON_COLOR}" transform="rotate(-30 80 70)"/>
    <ellipse cx="120" cy="70" rx="12" ry="20" fill="${ICON_COLOR}" transform="rotate(30 120 70)"/>
    <ellipse cx="80" cy="100" rx="12" ry="20" fill="${ICON_COLOR}" transform="rotate(-30 80 100)"/>
    <ellipse cx="120" cy="100" rx="12" ry="20" fill="${ICON_COLOR}" transform="rotate(30 120 100)"/>
    <ellipse cx="80" cy="130" rx="12" ry="20" fill="${ICON_COLOR}" transform="rotate(-30 80 130)"/>
    <ellipse cx="120" cy="130" rx="12" ry="20" fill="${ICON_COLOR}" transform="rotate(30 120 130)"/>
  `,
  'Beverages': `
    <path d="M70 70 L130 70 L120 160 Q100 170 80 160 Z" fill="none" stroke="${ICON_COLOR}" stroke-width="6" stroke-linejoin="round"/>
    <line x1="110" y1="70" x2="115" y2="40" stroke="${ICON_COLOR}" stroke-width="6" stroke-linecap="round"/>
  `,
  'Snacks': `
    <circle cx="100" cy="100" r="55" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
    <circle cx="80" cy="80" r="6" fill="${ICON_COLOR}"/>
    <circle cx="120" cy="85" r="6" fill="${ICON_COLOR}"/>
    <circle cx="100" cy="110" r="6" fill="${ICON_COLOR}"/>
    <circle cx="75" cy="120" r="6" fill="${ICON_COLOR}"/>
    <circle cx="125" cy="125" r="6" fill="${ICON_COLOR}"/>
  `,
  'Personal care': `
    <rect x="80" y="90" width="40" height="80" rx="8" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
    <rect x="90" y="65" width="20" height="25" rx="4" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
    <line x1="80" y1="115" x2="120" y2="115" stroke="${ICON_COLOR}" stroke-width="4"/>
  `,
  'Home care': `
    <rect x="75" y="100" width="50" height="70" rx="8" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
    <rect x="90" y="75" width="15" height="25" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
    <path d="M105 80 L135 65" stroke="${ICON_COLOR}" stroke-width="6" stroke-linecap="round"/>
    <path d="M105 90 L130 85" stroke="${ICON_COLOR}" stroke-width="6" stroke-linecap="round"/>
  `,
  'Confectionery': `
    <rect x="65" y="70" width="70" height="60" rx="6" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
    <line x1="100" y1="70" x2="100" y2="130" stroke="${ICON_COLOR}" stroke-width="4"/>
    <line x1="65" y1="100" x2="135" y2="100" stroke="${ICON_COLOR}" stroke-width="4"/>
  `,
};

const DEFAULT_ICON_SHAPE = `
  <rect x="70" y="70" width="60" height="60" rx="8" fill="none" stroke="${ICON_COLOR}" stroke-width="6"/>
`;

export function placeholderFor(category?: string): string {
  const shape = (category && CATEGORY_ICON_SHAPES[category]) || DEFAULT_ICON_SHAPE;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 200 200">
    <rect width="200" height="200" fill="${BG_COLOR}"/>
    ${shape}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
