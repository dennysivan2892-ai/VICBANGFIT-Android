const fs = require('node:fs');
const path = require('node:path');

const source = path.resolve('web/vendor/supabase.min.js');
const target = path.resolve('dist/vendor/supabase.min.js');
const htmlTarget = path.resolve('dist/index.html');

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.copyFileSync(source, target);

// Android WebView must not depend on loading a second local script before the
// application starts. Inline the already bundled Supabase client so auth and
// every button are available as soon as index.html is evaluated.
const bundle = fs.readFileSync(source, 'utf8');
const html = fs.readFileSync(htmlTarget, 'utf8');
const tag = '<script src="./vendor/supabase.min.js"></script>';
if (!html.includes(tag)) {
  throw new Error('No se encontró la etiqueta local de Supabase en dist/index.html');
}
fs.writeFileSync(htmlTarget, html.replace(tag, `<script>${bundle}</script>`));

// Keep the illustrated nutrition catalogue local in every native build.
const foodPhotosSource=path.resolve('web/food-photos');
const foodPhotosTarget=path.resolve('dist/food-photos');
fs.mkdirSync(foodPhotosTarget,{recursive:true});
for(let i=1;i<=10;i++){
  const name='atlas-'+String(i).padStart(2,'0')+'.webp';
  fs.copyFileSync(path.join(foodPhotosSource,name),path.join(foodPhotosTarget,name));
}
