#!/usr/bin/env node
// Rebuilds the GitHub Pages gallery (docs/*.html) from the examples. Run after any runtime or example
// change: `npm run gallery`. test/smoke.test.mjs checks the pages against this same list.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EN = 'skills/iso-explainer/examples', PT = 'i18n/pt-BR/examples';
// English pages come from the skill's examples; the pt-BR gallery from the frozen copies in i18n/pt-BR/examples.
export const GALLERY = [
  ['course', `${EN}/engineering-in-practice.course`], ['architecture', `${EN}/orders-architecture.docs`], ['story', `${EN}/orders-story.story`], ['catalog', `${EN}/looks-catalog.course`],
  ['pt-BR/curso', `${PT}/engenharia-na-pratica.course`], ['pt-BR/arquitetura', `${PT}/arquitetura-pedidos.docs`], ['pt-BR/historia', `${PT}/historia-pedidos.story`], ['pt-BR/catalogo', `${PT}/catalogo-looks.course`],
];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [page, src] of GALLERY) {
    process.stdout.write(execFileSync(process.execPath, [path.join(PKG, 'bin', 'iso-explainer.mjs'), 'build', path.join(PKG, `${src}.json`), '-o', path.join(PKG, 'docs', `${page}.html`)], { encoding: 'utf8' }));
  }
}
