// Inlines engine.js and app.js into head.html and writes index.html (one self-contained file).
const fs = require('fs'); const path = require('path'); const dir = __dirname;
const rd = f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/<\/script/gi, '<\\/script');
const head = fs.readFileSync(path.join(dir, 'head.html'), 'utf8');
if (!head.includes('/*ENGINE*/')) throw new Error('placeholder missing');
const html = head.replace('/*ENGINE*/', () => rd('engine.js')) + '<script>\n' + rd('app.js') + '\n</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log('built index.html', fs.statSync(path.join(dir, 'index.html')).size, 'bytes');
