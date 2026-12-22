/* eslint-env node */
const fs = require('fs');
const path = require('path');

// Some packages register every file they ship when imported from their main entry, and every
// registered file is packed into the app, used or not. Import the one piece you need by path:
//   import Ionicons from '@expo/vector-icons/Ionicons';             (not the barrel: 19 fonts, ~5.6 MB)
//   import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';  (not the family: 18 fonts, ~6 MB)
const ROOT = path.resolve(__dirname, '../..');
const SKIP = new Set(['node_modules', '__tests__', '__mocks__']);

const WHOLE_PACKAGE_IMPORTS = [
  { name: '@expo/vector-icons', pattern: /(?:from\s+|require\(\s*)['"]@expo\/vector-icons['"]/ },
  { name: '@expo-google-fonts/*', pattern: /(?:from\s+|require\(\s*)['"]@expo-google-fonts\/[\w-]+['"]/ },
];

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(jsx?|tsx?)$/.test(entry.name) ? [full] : [];
  });
}

const files = [path.join(ROOT, 'App.js'), ...sourceFiles(path.join(ROOT, 'src'))];

describe('imports that would pack unused files into the app', () => {
  it.each(WHOLE_PACKAGE_IMPORTS)('never imports the whole $name package', ({ pattern }) => {
    const offenders = files.filter((file) => pattern.test(fs.readFileSync(file, 'utf8')));
    expect(offenders.map((file) => path.relative(ROOT, file))).toEqual([]);
  });
});
