// M1-M3: case-insensitive, accent-insensitive (Đ/đ mapped to D/d explicitly), whitespace normalised.
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// M4: hyphens, apostrophes and full stops split words.
export function tokenize(value) {
  return normalizeText(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
