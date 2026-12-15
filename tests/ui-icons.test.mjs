import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url));
const json = name => JSON.parse(read('content/' + name + '.json'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const base = 'public/projects/ui-icons/';
const media = json('user-media').replacements.find(item => item.projectId === 89);
const groups = runInNewContext(read(base + 'catalog.js').toString() + '\nuiIconGroups');
const icons = groups.flatMap(group => group.icons);

test('The library defaults to the icon grid with a plain UI Icons heading', () => {
  const html = read(base + 'index.html').toString();
  assert.match(html, /<h1>UI Icons<\/h1>/);
  assert.match(html, /<button id="grid"[^>]*aria-pressed="true"/);
  assert.match(html, /<button id="list"[^>]*aria-pressed="false"/);
  assert.doesNotMatch(html, /id="count"|<sup\b/);
});

test('UI Icons opens the local catalogue directly from Work and preserves the gallery order', () => {
  const data = json('content-data');
  const editable = json('editable-content');
  const runtime = read('public/assets/index-CtCmjgre.js').toString();
  const project = data.projects.find(item => item.id === 89);
  const tile = data.tiles.find(item => item.id === 89);
  assert.equal(tile.label, 'UI Icons');
  assert.equal(tile.label, project.title);
  assert.equal(tile.directUrl, '/projects/ui-icons/index.html');
  assert.equal(tile.directUrl, project.directUrl);
  assert.equal(tile.directUrl, media.page);
  assert.equal(tile.directUrl, editable.tiles[89].directUrl);
  assert.equal(tile.directUrl, editable.words[89].directUrl);
  assert.equal(tile.image, '/' + media.outputs[0].path);
  assert.equal(tile.ratio, media.outputs[0].height / media.outputs[0].width);
  const [cover] = project.items;
  assert.equal(cover.src, tile.image);
  assert.deepEqual({ ...json('source-media-map')[cover.key], key: cover.key }, cover);
  assert.deepEqual(data.editableWords, editable);
  for (const entries of [data.tiles, data.projects]) {
    assert.equal(entries.filter(entry => entry.id === 89).length, 1);
    const position = entries.findIndex(entry => entry.id === 89);
    assert.deepEqual(entries.slice(position - 1, position + 2).map(item => item.id), [49, 89, 50]);
    assert.ok(runtime.includes(JSON.stringify(entries)));
  }
});

test('SVG code and downloads preserve the selected vector, its rotation and its Figma frame', () => {
  const exportSVG = runInNewContext(read(base + 'svg-source.js').toString() + '\nstandaloneSVG');
  for (const group of groups) {
    const size = group.title === 'System' ? 20 : 24;
    for (const icon of group.icons) {
      const source = read(base + 'icons/' + (icon.asset || icon.id) + '.svg').toString();
      const output = exportSVG(source, icon, size);
      const frame = output.slice(0, output.indexOf('>'));
      assert.ok(output.includes(source), icon.name);
      assert.ok(frame.includes(`viewBox="0 0 ${size} ${size}"`), icon.name);
      if (icon.rotate) assert.ok(output.includes(`rotate(${icon.rotate} 12 12)`), icon.name);
      if (icon.offset) assert.ok(output.includes(`translate(${icon.offset.join(' ')})`), icon.name);
      if (icon.id === 3952) assert.equal(output, source);
    }
  }
  assert.throws(() => exportSVG('<html></html>', {}, 24), /Invalid SVG/);
});

test('The full 101:1778 artboard keeps each icon addressable, including repeated labels', () => {
  assert.equal(media.sourceNode, '101:1778');
  assert.equal(groups.length, media.categoryCount);
  assert.deepEqual(Array.from(groups, group => group.icons.length),
    [70, 126, 64, 68, 17, 28, 22, 53, 30, 34, 38, 33, 61, 40, 46, 35, 78, 9, 17, 4]);
  for (const { title, columns, icons } of groups) {
    assert.equal(columns.length, 5, title);
    assert.equal(columns.reduce((sum, size) => sum + size, 0), icons.length, title);
  }
  assert.equal(icons.length, 873);
  assert.equal(icons.length, media.iconCount);
  const ids = new Set(icons.map(icon => icon.id));
  assert.equal(ids.size, icons.length);
  assert.ok(icons.every(icon => icon.name && Number.isInteger(icon.id)));
  assert.equal(icons.find(icon => icon.id === 4893).name, 'calendar-02');
  assert.deepEqual(Array.from(icons.filter(icon => icon.rotate), icon => [icon.id, icon.rotate]),
    [[2160, 180], [2164, 180], [5239, 90], [5243, 90], [5247, 90], [5251, 90]]);
  assert.ok(media.coverNodes.every(id => ids.has(id)));
});

test('All original SVGs, the cover, fonts and catalogue resources match local checksums', () => {
  const files = readdirSync(new URL('../' + base + 'icons/', import.meta.url))
    .filter(name => name.endsWith('.svg')).sort();
  const used = new Set(icons.map(icon => (icon.asset || icon.id) + '.svg'));
  assert.deepEqual(files, [...used].sort());
  assert.equal(files.length, 866);
  assert.equal(files.length, media.svgFiles);
  const checksums = files.map(file => {
    const svg = read(base + 'icons/' + file);
    assert.match(svg.toString(), /^<svg\b[\s\S]*<\/svg>\s*$/, file);
    return file + ' ' + hash(svg) + '\n';
  });
  assert.equal(hash(checksums.join('')), media.svgSetSha256);
  for (const resource of [...media.outputs, ...media.resources]) {
    const bytes = read('public/' + resource.path);
    assert.equal(bytes.length, resource.bytes, resource.path);
    assert.equal(hash(bytes), resource.sha256, resource.path);
  }
});
