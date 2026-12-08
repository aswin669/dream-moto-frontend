const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3001;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const [urlPathPart, queryPart] = rawUrl.split('?');
  let reqPath;
  try {
    reqPath = decodeURI(urlPathPart);
  } catch (e) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
  let targetPath = path.join(ROOT_DIR, safePath);

  fs.stat(targetPath, (err, stats) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    if (stats.isDirectory()) {
      // Ensure directory requests end with '/' so relative asset links resolve correctly
      if (!urlPathPart.endsWith('/')) {
        const location = urlPathPart + '/' + (queryPart ? `?${queryPart}` : '');
        res.writeHead(301, { Location: location });
        res.end();
        return;
      }
      targetPath = path.join(targetPath, 'index.html');
    }

    fs.stat(targetPath, (fileErr, fileStats) => {
      if (fileErr || !fileStats.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }

      const ext = path.extname(targetPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      fs.createReadStream(targetPath).pipe(res);
    });
  });
});

server.listen(PORT, () => {
  console.log(`Dzone Parent Server running at http://localhost:${PORT}`);
  console.log(` - Dzone Hub:        http://localhost:${PORT}/`);
  console.log(` - Dream Moto Store: http://localhost:${PORT}/dream-moto-store/`);
  console.log(` - Dream Decore:     http://localhost:${PORT}/dream-decore/`);
});
