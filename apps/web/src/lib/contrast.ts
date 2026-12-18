/**
 * Readable theme colours. Owners pick any brand colours, but text must stay readable
 * (WCAG AA: 4.5:1 for normal text). When a colour is too light to carry white text,
 * or to be read on white, we use a darker shade of the same hue instead.
 */

const parse = (hex: string): [number, number, number] | null => {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};

const luminance = ([r, g, b]: [number, number, number]) => {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};

export function contrastRatio(a: string, b: string): number {
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return 21;
  const la = luminance(pa);
  const lb = luminance(pb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** The colour itself if white text on it (and it on white) reads at `target`; otherwise the lightest darker shade that does. */
export function readableOnWhite(hex: string, target = 4.5): string {
  const rgb = parse(hex);
  if (!rgb) return hex;
  for (let k = 0; k <= 1.0001; k += 0.04) {
    const shade = toHex(rgb.map((v) => v * (1 - k)));
    if (contrastRatio(shade, "#ffffff") >= target) return shade;
  }
  return "#000000";
}
