// Server web kecil supaya hosting yang "tidur" saat tidak ada traffic
// bisa dibangunkan oleh pinger (misalnya UptimeRobot).
const http = require('http');

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Bot musik hidup ✅');
});

server.on('error', (err) => {
  // Kalau port sudah dipakai (misalnya menjalankan beberapa bot di satu PC), abaikan saja.
  if (err.code === 'EADDRINUSE') {
    console.log(`[stay-alive] Port ${PORT} sudah dipakai, server web dilewati.`);
  } else {
    console.error('[stay-alive] Error:', err);
  }
});

server.listen(PORT, () => {
  console.log(`[stay-alive] Server web aktif di port ${PORT}`);
});
