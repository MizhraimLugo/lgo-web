// ════════════════════════════════════════════════════════════════
//  OG IMAGE — Curso Deducciones que sí cuentan
// ════════════════════════════════════════════════════════════════
//
// Genera public/og-cursos-deducciones.jpg (1200×630), la imagen que se
// comparte al enlazar /cursos/deducciones-que-si-cuentan/. Lee el
// encabezado, la fecha, el horario y el precio de src/data/cursos/deducciones.ts
// y escribe junto a los datos un sello (og-deducciones.json) con los valores
// que usó: la prueba de cursos falla si los datos cambian y la imagen no se
// regenera.
//
// Cómo usar (Node 22.18 o posterior, lee TypeScript sin compilar):
//
//   node scripts/og-curso-deducciones.mjs
//
// Se corre a mano y el resultado se commitea, como og-amparo-m40.mjs: el
// build no la regenera (depende de las fuentes instaladas en la máquina).
//
// Colores: tokens de src/styles/global.css. Si cambia la paleta, cámbialos
// aquí también; sharp no lee el CSS.

import sharp from 'sharp';
import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { deducciones as curso } from '../src/data/cursos/deducciones.ts';
import { fechaLarga, rangoHorario, precioTexto } from '../src/data/cursos/formato.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const LOGO = join(ROOT, 'public', 'images', 'logos', 'grupo-lgo.png');
const SALIDA = join(ROOT, 'public', `og-cursos-${curso.clave}.jpg`);
const SELLO = join(ROOT, 'src', 'data', 'cursos', `og-${curso.clave}.json`);

const W = 1200;
const H = 630;

// Tokens de la paleta (global.css)
const OSCURO = '#1A1A1A'; // --color-foreground-strong
const CLARO = '#FAF8F4'; //  --color-on-dark
const GRIS = '#C8C8C8'; //   --color-gray-300
const NARANJA = '#B8461A'; // --color-accent-strong

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Parte el texto en líneas de hasta `max` caracteres. */
function lineas(texto, max) {
  const salida = [];
  let actual = '';
  for (const palabra of texto.split(' ')) {
    if ((actual + ' ' + palabra).trim().length > max) {
      salida.push(actual);
      actual = palabra;
    } else {
      actual = (actual + ' ' + palabra).trim();
    }
  }
  if (actual) salida.push(actual);
  return salida;
}

const e = curso.edicion;
const sello = {
  encabezado: curso.comercial.encabezado,
  fecha: fechaLarga(e.fechaISO),
  horario: rangoHorario(e.horaInicio, e.horaFin),
  precio: precioTexto(curso.precio)
};

const titulo = lineas(sello.encabezado, 30);
const FUENTE = 'Arial, Helvetica, Inter, sans-serif';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="${OSCURO}"/>
  <rect x="0" y="0" width="14" height="${H}" fill="${NARANJA}"/>

  <rect x="80" y="70" width="222" height="50" rx="6" fill="${NARANJA}"/>
  <text x="100" y="104" fill="${CLARO}" font-family="${FUENTE}" font-size="26" font-weight="700">Curso en vivo</text>

  ${titulo
    .map(
      (l, i) =>
        `<text x="78" y="${210 + i * 74}" fill="${CLARO}" font-family="${FUENTE}" font-size="64" font-weight="700" letter-spacing="-1">${esc(l)}</text>`
    )
    .join('\n  ')}

  <rect x="80" y="${210 + titulo.length * 74 - 20}" width="72" height="5" fill="${NARANJA}"/>
  <text x="80" y="${210 + titulo.length * 74 + 40}" fill="${CLARO}" font-family="${FUENTE}" font-size="34" font-weight="700">${esc(sello.fecha)} · ${esc(sello.horario)}</text>
  <text x="80" y="${210 + titulo.length * 74 + 90}" fill="${GRIS}" font-family="${FUENTE}" font-size="32">${esc(sello.precio)}</text>
</svg>`;

async function main() {
  // Logo sobre una placa clara: el PNG está pensado para fondo blanco.
  const logo = await sharp(LOGO).resize({ height: 64, fit: 'inside' }).png().toBuffer();
  const { width: logoW = 0, height: logoH = 0 } = await sharp(logo).metadata();
  const placa = await sharp({
    create: { width: logoW + 32, height: logoH + 24, channels: 4, background: CLARO }
  })
    .composite([{ input: logo, top: 12, left: 16 }])
    .png()
    .toBuffer();

  const buffer = await sharp(Buffer.from(svg))
    .composite([{ input: placa, top: H - 80 - logoH - 24 + 20, left: W - 80 - logoW - 32 }])
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4' })
    .toBuffer();

  await fs.writeFile(SALIDA, buffer);
  await fs.writeFile(SELLO, JSON.stringify(sello, null, 2) + '\n');
  console.log(`\n  ${SALIDA}  ${W}×${H}  ${(buffer.length / 1024).toFixed(1)} KB`);
  console.log(`  ${SELLO}\n`);
}

main().catch((err) => {
  console.error('Fallo:', err);
  process.exit(1);
});
