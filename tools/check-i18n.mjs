// Fails when a language is missing a key another language has. Run: npm run check-i18n
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src/locales/', import.meta.url).pathname;
const languages = readdirSync(root);

function keys(object, prefix = '') {
  return Object.entries(object).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

const files = new Set(languages.flatMap((lang) => readdirSync(join(root, lang))));
let problems = 0;
for (const file of files) {
  const sets = Object.fromEntries(
    languages.map((lang) => {
      try {
        return [lang, new Set(keys(JSON.parse(readFileSync(join(root, lang, file), 'utf8'))))];
      } catch {
        return [lang, null];
      }
    }),
  );
  const all = new Set(Object.values(sets).flatMap((set) => (set ? [...set] : [])));
  for (const [lang, set] of Object.entries(sets)) {
    if (!set) {
      console.error(`${lang}/${file}: file missing`);
      problems += 1;
      continue;
    }
    for (const key of all) {
      if (!set.has(key)) {
        console.error(`${lang}/${file}: missing "${key}"`);
        problems += 1;
      }
    }
  }
}
if (problems > 0) process.exit(1);
console.log(`check-i18n: ${languages.join(', ')} match (${files.size} files)`);
