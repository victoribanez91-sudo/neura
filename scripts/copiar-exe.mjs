// Copia los ejecutables compilados por Tauri a la carpeta `entregables/`:
//   - NeuraPortable.exe  (el .exe suelto: funciona sin instalar y guarda en NeuraData/)
//   - el instalador NSIS (.exe) y el MSI
// Uso: node scripts/copiar-exe.mjs   (lo llama `npm run exe` después de `tauri build`)
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
// Cargo compila en `src-tauri/target` salvo que CARGO_TARGET_DIR diga otra cosa. (Hace falta
// cuando la ruta del proyecto es muy larga: el enlazador de Windows no pasa de 260 caracteres.)
const destinoCargo = process.env.CARGO_TARGET_DIR || join(raiz, 'src-tauri', 'target');
const release = join(destinoCargo, 'release');
const salida = join(raiz, 'entregables');
mkdirSync(salida, { recursive: true });

function tam(ruta) {
  return (statSync(ruta).size / (1024 * 1024)).toFixed(1) + ' MB';
}

// 1) Portable: el binario principal tal cual.
const candidatos = ['Neura.exe', 'neura.exe'].map((n) => join(release, n));
const binario = candidatos.find((c) => existsSync(c));
if (!binario) {
  console.error('No se encuentra el ejecutable en', release, '— ¿ha terminado `tauri build`?');
  process.exit(1);
}
const portable = join(salida, 'NeuraPortable.exe');
copyFileSync(binario, portable);
console.log('✔ Portable   →', portable, `(${tam(portable)})`);

// 2) Instaladores.
for (const [carpeta, extension] of [
  ['nsis', '.exe'],
  ['msi', '.msi'],
]) {
  const dir = join(release, 'bundle', carpeta);
  if (!existsSync(dir)) continue;
  for (const archivo of readdirSync(dir)) {
    if (!archivo.toLowerCase().endsWith(extension)) continue;
    const destino = join(salida, archivo);
    copyFileSync(join(dir, archivo), destino);
    console.log('✔ Instalador →', destino, `(${tam(destino)})`);
  }
}
