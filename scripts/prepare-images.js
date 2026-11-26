const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function processImages() {
  const outDir = path.join(__dirname, '../public/images');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const img1 = path.join(__dirname, '../example/1.jpeg');
  const img2 = path.join(__dirname, '../example/2.jpeg');

  // 1. Essential Moisturizer
  await sharp(img1)
    .extract({ left: 105, top: 290, width: 260, height: 260 })
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'essential-moisturizer.webp'));

  // 2. Velvet Lipstick
  await sharp(img1)
    .extract({ left: 405, top: 290, width: 260, height: 260 })
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'velvet-lipstick.webp'));

  // 3. Clarifying Serum
  await sharp(img1)
    .extract({ left: 105, top: 760, width: 260, height: 260 })
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'clarifying-serum.webp'));

  // 4. Sunscreen SPF 50+
  await sharp(img1)
    .extract({ left: 405, top: 760, width: 260, height: 260 })
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'sunscreen-spf50.webp'));

  // 5. Lip Tint & Serum Set (main bottle)
  await sharp(img2)
    .extract({ left: 95, top: 780, width: 270, height: 270 })
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'lip-tint-serum-set.webp'));

  // 6. Lip Tint Rose variant
  await sharp(img2)
    .extract({ left: 95, top: 780, width: 270, height: 270 })
    .resize(600, 600, { fit: 'cover' })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'lip-tint-rose.webp'));

  // 7. Lip Tint side bottle / set serum
  await sharp(img2)
    .extract({ left: 630, top: 795, width: 110, height: 180 })
    .resize(400, 600, { fit: 'contain', background: { r: 247, g: 246, b: 242, alpha: 1 } })
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'lip-serum-mini.webp'));

  // 8. Generate swatch/texture gallery shots for the bottom sheet
  // Gallery 1: Product main
  // Gallery 2: Texture / skin application (created with soft aesthetic gradients/textures)
  const textureSvg = `
    <svg width="600" height="600" viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="grad1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#E5989B" stop-opacity="0.9"/>
          <stop offset="40%" stop-color="#B5838D" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#F7F6F2" stop-opacity="1"/>
        </radialGradient>
      </defs>
      <rect width="600" height="600" fill="#F7F6F2"/>
      <path d="M 120 300 Q 200 180 340 220 T 500 350 Q 420 480 280 440 Z" fill="url(#grad1)" filter="blur(8px)"/>
      <text x="300" y="520" font-family="-apple-system, sans-serif" font-size="20" fill="#6D6875" text-anchor="middle" letter-spacing="2">SWATCH ON SKIN</text>
    </svg>
  `;
  await sharp(Buffer.from(textureSvg))
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'lip-tint-swatch.webp'));

  const ingredientsSvg = `
    <svg width="600" height="600" viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">
      <rect width="600" height="600" fill="#F7F6F2"/>
      <circle cx="300" cy="270" r="140" fill="#E8E4D9"/>
      <circle cx="300" cy="270" r="100" fill="#DFD9CB"/>
      <text x="300" y="275" font-family="-apple-system, sans-serif" font-size="24" font-weight="600" fill="#4A4E69" text-anchor="middle" letter-spacing="3">100% ORGANIC</text>
      <text x="300" y="310" font-family="-apple-system, sans-serif" font-size="16" fill="#6D6875" text-anchor="middle">Peptides &amp; Hyaluron</text>
      <text x="300" y="520" font-family="-apple-system, sans-serif" font-size="20" fill="#6D6875" text-anchor="middle" letter-spacing="2">CLEAN FORMULA</text>
    </svg>
  `;
  await sharp(Buffer.from(ingredientsSvg))
    .webp({ quality: 85 })
    .toFile(path.join(outDir, 'lip-tint-texture.webp'));

  console.log('All product images processed into public/images/*.webp!');
}

processImages().catch(console.error);
