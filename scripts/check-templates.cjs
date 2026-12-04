// Pemeriksa template: menolak template yang slotnya bertumpuk, keluar kertas,
// atau rasionya meleset. Jalankan dengan `npm run check:templates`.

const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, '.template-check');

const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');

execFileSync(
  process.execPath,
  [
    tsc,
    'lib/paper.ts',
    'lib/template.ts',
    '--outDir',
    '.template-check',
    '--module',
    'commonjs',
    '--target',
    'es2022',
    '--skipLibCheck',
  ],
  { cwd: root, stdio: 'inherit' }
);

const { PAPERS, paperPixels } = require(path.join(outDir, 'paper.js'));
const { TEMPLATES, checkTemplate } = require(path.join(outDir, 'template.js'));

let failed = false;

for (const [paperId, template] of Object.entries(TEMPLATES)) {
  const paper = PAPERS[paperId];
  const expected = paperPixels(paper);
  const problems = checkTemplate(template);

  const sameOrientation =
    template.width === expected.width && template.height === expected.height;
  const rotated =
    template.width === expected.height && template.height === expected.width;
  if (!sameOrientation && !rotated) {
    problems.push(`ukuran ${template.width}x${template.height} bukan ${expected.width}x${expected.height}`);
  }

  const slots = template.slots
    .map((slot) => `${slot.width}x${slot.height}@${slot.x},${slot.y}`)
    .join(' | ');

  if (problems.length > 0) {
    failed = true;
    console.error(`GAGAL ${template.id} (${paper.label})`);
    for (const problem of problems) console.error(`  - ${problem}`);
  } else {
    console.log(
      `OK ${template.id} (${paper.label}) ${template.width}x${template.height}, ` +
        `${template.slots.length} slot rasio ${template.slotRatio}: ${slots}`
    );
  }
}

if (failed) process.exit(1);
console.log('Semua template sah.');
