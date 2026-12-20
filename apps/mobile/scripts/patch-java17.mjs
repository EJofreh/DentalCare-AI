// Capacitor 7.6.x ships its Android library compiled for Java 21, but this
// project builds with JDK 17. This script patches the generated/library Gradle
// files from VERSION_21 to VERSION_17. It is idempotent and runs on postinstall.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const mobileDir = path.resolve(here, '..');

const targets = [
  'node_modules/@capacitor/android/capacitor/build.gradle',
  'android/app/capacitor.build.gradle',
  'android/capacitor-cordova-android-plugins/build.gradle',
];

let changed = 0;
for (const rel of targets) {
  const file = path.join(mobileDir, rel);
  if (!fs.existsSync(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  if (!content.includes('VERSION_21')) continue;
  fs.writeFileSync(file, content.replaceAll('VERSION_21', 'VERSION_17'), 'utf8');
  console.log(`patched Java 21 -> 17: ${rel}`);
  changed += 1;
}
console.log(changed ? `✓ patched ${changed} file(s)` : '✓ nothing to patch (already Java 17)');
