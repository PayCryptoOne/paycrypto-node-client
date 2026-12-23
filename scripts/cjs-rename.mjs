import { readdir, readFile, writeFile, unlink } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cjsDir = join(__dirname, '..', 'dist', 'cjs');

const files = await readdir(cjsDir);
const commonJsFiles = files.filter((file) => file.endsWith('.js') || file.endsWith('.d.ts'));
for (const file of commonJsFiles) {
  const path = join(cjsDir, file);
  const content = await readFile(path, 'utf8');
  const rewritten = content.replace(/(['"])\.\/([^'"]+)\.js\1/g, '$1./$2.cjs$1');
  const output = file.endsWith('.d.ts')
    ? file.replace(/\.d\.ts$/, '.d.cts')
    : file.replace(/\.js$/, '.cjs');
  await writeFile(join(cjsDir, output), rewritten);
  await unlink(path);
}
