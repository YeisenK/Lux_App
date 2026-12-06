#!/usr/bin/env node
/**
 * Genera los PDF del librito de la Misa a partir de /misa/librito/ (la misma fuente que la app).
 *   node scripts/misa-librito.mjs [URL]   (por defecto http://localhost:3000/misa/librito/)
 * Salidas en public/misa/:
 *   lux-misa-paginas.pdf  páginas media carta en orden
 *   lux-misa-folleto.pdf  folleto imponido: hojas carta apaisadas, 2 páginas por cara, para doble cara
 *                          volteando por el borde corto, doblar y grapar (lo hace scripts/impose_booklet.py)
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const url = process.argv[2] ?? 'http://localhost:3000/misa/librito/';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../public/misa');
const pages = path.join(out, 'lux-misa-paginas.pdf');
const folleto = path.join(out, 'lux-misa-folleto.pdf');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.addInitScript(() => localStorage.setItem('bc.onboarding.v1', '1'));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForSelector('.booklet');
await page.emulateMedia({ media: 'print' });
await page.pdf({ path: pages, preferCSSPageSize: true, printBackground: true, tagged: true, outline: false });
await browser.close();
execFileSync('python3', [path.join(here, 'impose_booklet.py'), pages, folleto], { stdio: 'inherit' });
console.log('Listo:', pages, folleto);
