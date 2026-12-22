import sharp from "sharp";
import { mkdirSync } from "node:fs";

// Flat, warm, clearly-labelled placeholder frames. NOT photographs of the business.
const items: { file: string; w: number; h: number; bg: string; fg: string; label: string }[] = [
  { file: "hero", w: 1600, h: 2000, bg: "#2b2724", fg: "#8a7a68", label: "Hero photo: barber with client" },
  { file: "about", w: 1400, h: 1000, bg: "#d9cfc0", fg: "#6d6254", label: "Shop interior photo" },
  { file: "g1", w: 1000, h: 1300, bg: "#3a3531", fg: "#9a8a76", label: "Skin fade, side profile" },
  { file: "g2", w: 1200, h: 900, bg: "#cbbfae", fg: "#5f5547", label: "Taper fade, back view" },
  { file: "g3", w: 1000, h: 1000, bg: "#a89479", fg: "#3d352b", label: "Classic cut, finished" },
  { file: "g4", w: 1000, h: 1400, bg: "#4a423a", fg: "#a89a86", label: "Beard trim and shape-up" },
  { file: "g5", w: 1400, h: 900, bg: "#e4dccf", fg: "#6d6254", label: "Barber at work" },
  { file: "g6", w: 1000, h: 1250, bg: "#7d6b57", fg: "#e8dfd0", label: "Textured crop" },
  { file: "g7", w: 1200, h: 1200, bg: "#2f2b28", fg: "#8a7a68", label: "Low taper, close-up" },
  { file: "g8", w: 1000, h: 1300, bg: "#bfb19c", fg: "#4e463a", label: "Haircut and beard" },
];

mkdirSync("public/placeholders", { recursive: true });
async function main() {
for (const i of items) {
  const fs = Math.round(i.w / 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${i.w}" height="${i.h}">
    <rect width="100%" height="100%" fill="${i.bg}"/>
    <rect x="${i.w * 0.06}" y="${i.w * 0.06}" width="${i.w * 0.88}" height="${i.h - i.w * 0.12}" fill="none" stroke="${i.fg}" stroke-opacity="0.35" stroke-width="2"/>
    <text x="50%" y="48%" text-anchor="middle" font-family="Georgia, serif" font-size="${fs * 1.4}" fill="${i.fg}">${i.label}</text>
    <text x="50%" y="48%" dy="${fs * 2.2}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fs * 0.8}" letter-spacing="3" fill="${i.fg}" fill-opacity="0.8">PLACEHOLDER IMAGE - REPLACE IN ADMIN</text>
  </svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(`public/placeholders/${i.file}.webp`);
}
console.log("placeholders written");
}
main();
