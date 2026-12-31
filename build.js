// node build.js  ->  index.html (one file, works offline)
const fs = require('fs'), path = require('path');
const rd = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const code = ['src/data.js', 'src/cad2d.js', 'src/model.js', 'src/ui.js']
  .map((f) => rd(f).replace(/if \(typeof module[^\n]*\n?/g, ''))
  .join('\n')
  .replace(/<\/script/gi, '<\\/script');
const out = rd('src/page.html').replace('/*CODE*/', () => code);
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('index.html ' + (out.length / 1024).toFixed(0) + ' KB');
