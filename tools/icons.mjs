// Optionaler Neu-Export aus der eigenen SVG-Zeichnung. Für den Build liegen die PNGs bei.
import { mkdtemp, readFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const env = {...process.env};
delete env.DISPLAY;
delete env.WAYLAND_DISPLAY;
const dir = 'resources/icons/';
const source = await readFile(dir+'spesen.svg','utf8');
const folder = await mkdtemp(join(tmpdir(), 'spesen-icons-'));
const input = join(folder, 'icon.svg');
for (const [file,size,mode] of [
  ['icon-192',192,'any'],['icon-512',512,'any'],
  ['apple-touch-icon',180,'apple'],['maskable-512',512,'maskable']
]) {
  let svg = source;
  if (mode !== 'any') svg = svg.replace('rx="112"','rx="0"');
  if (mode === 'maskable') svg = svg.replace('id="mark"','id="mark" transform="translate(51.2 51.2) scale(.8)"');
  await writeFile(input,svg);
  execFileSync('inkscape',[input,'--export-type=png','--export-width='+size,
    '--export-filename='+dir+file+'.png'],{env,stdio:'inherit',timeout:15000});
}
await unlink(input);
await rmdir(folder);
