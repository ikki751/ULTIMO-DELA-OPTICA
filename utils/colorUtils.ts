
export const hexToRgba = (hex: string, alpha: number): string => {
  let c: any;
  if (/^#([A-F0-9]{3}){1,2}$/i.test(hex)) {
    c = hex.substring(1).split('');
    if (c.length === 3) {
      c = [c[0], c[0], c[1], c[1], c[2], c[2]];
    }
    c = '0x' + c.join('');
    return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${alpha})`;
  }
  // Fallback for invalid hex
  return `rgba(79, 70, 229, ${alpha})`; // Default to indigo-600
};
