import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const stylesDir = path.join(srcDir, 'app', 'styles');
const outFile = path.join(root, '生产与秩序.html');
const templateFile = path.join(srcDir, 'index.html');

const styleOrder = ['tokens.css', 'base.css', 'components.css', 'views.css', 'responsive.css'];

async function collectCss() {
  let css = '';
  for (const name of styleOrder) {
    const file = path.join(stylesDir, name);
    if (existsSync(file)) css += `\n/* ===== ${name} ===== */\n` + (await readFile(file, 'utf8'));
  }
  return css;
}

async function runBuild() {
  const result = await build({
    entryPoints: [path.join(srcDir, 'main.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    write: false,
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'warning'
  });
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const css = await collectCss();
  let html = await readFile(templateFile, 'utf8');
  if (!html.includes('/*__CSS__*/') || !html.includes('/*__JS__*/')) {
    throw new Error('src/index.html 缺少内联占位符');
  }
  html = html.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);
  await writeFile(outFile, html, 'utf8');
  const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`built ${path.basename(outFile)} (${kb} KB)`);
}

await runBuild();