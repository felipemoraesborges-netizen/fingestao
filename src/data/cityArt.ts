type VisibleBounds = readonly [width: number, height: number, left: number, top: number, right: number, bottom: number];

// Pixel bounds at alpha ≥ 48 for the building WebPs in public/cidade.
const bounds: Record<string, VisibleBounds> = {
  'aeroporto': [320, 320, 6, 25, 313, 300],
  'banco': [320, 320, 3, 76, 314, 316],
  'biblioteca': [320, 426, 6, 45, 312, 279],
  'casa-1': [320, 427, 17, 148, 305, 390],
  'casa-10': [320, 426, 11, 42, 314, 279],
  'casa-2': [320, 426, 12, 146, 309, 388],
  'casa-3': [320, 427, 15, 146, 304, 389],
  'casa-4': [320, 426, 13, 146, 309, 392],
  'casa-5': [320, 427, 14, 97, 311, 330],
  'casa-6': [320, 426, 13, 82, 312, 323],
  'casa-7': [320, 427, 11, 85, 309, 335],
  'casa-8': [320, 426, 7, 87, 311, 328],
  'casa-9': [320, 427, 13, 44, 315, 279],
  'centro-comercial': [320, 319, 3, 41, 315, 280],
  'centro-financeiro': [320, 320, 13, 14, 309, 305],
  'centro-pesquisa': [320, 320, 7, 41, 309, 293],
  'centro-tecnologico': [320, 320, 8, 18, 310, 299],
  'condominio': [320, 320, 5, 54, 320, 316],
  'empresa': [320, 319, 7, 50, 312, 281],
  'escola': [320, 427, 9, 43, 310, 278],
  'estacao': [320, 320, 5, 54, 319, 288],
  'estadio': [320, 320, 1, 44, 313, 287],
  'farmacia': [320, 320, 13, 0, 309, 285],
  'fortaleza': [320, 320, 6, 26, 315, 288],
  'hospital': [320, 321, 7, 31, 317, 298],
  'industria': [320, 320, 5, 66, 317, 278],
  'loja': [320, 320, 15, 59, 307, 281],
  'monumento': [320, 320, 9, 30, 312, 297],
  'museu': [320, 320, 5, 37, 315, 283],
  'parque-eolico': [320, 320, 7, 16, 308, 300],
  'parque': [320, 320, 4, 24, 316, 289],
  'porto': [320, 320, 6, 34, 312, 302],
  'praca': [320, 321, 6, 35, 317, 284],
  'prefeitura': [320, 321, 5, 26, 317, 287],
  'restaurante': [320, 320, 6, 67, 312, 289],
  'supermercado': [320, 321, 7, 64, 315, 288],
  'torre-residencial': [320, 319, 26, 13, 300, 319],
  'universidade': [320, 319, 7, 77, 314, 308],
  'usina-solar': [320, 320, 6, 39, 314, 282],
};
const fallback: VisibleBounds = [320, 320, 0, 0, 320, 320];

export function positionCityArt(asset: string, x: number, ground: number, width: number, height: number) {
  const [imageWidth, imageHeight, left, top, right, bottom] = bounds[asset] ?? fallback;
  const scale = Math.min(width / (right - left), height / (bottom - top));
  const clip = [top, imageWidth - right, imageHeight - bottom, left]
    .map(padding => Math.max(0, padding - 2) * scale + 'px');
  return {
    width: imageWidth * scale,
    height: imageHeight * scale,
    left: x - (left + right) / 2 * scale,
    top: ground - bottom * scale,
    clipPath: 'inset(' + clip.join(' ') + ')',
  };
}
