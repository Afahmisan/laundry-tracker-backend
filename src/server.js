import 'dotenv/config';
import { app } from './app.js';

for (const name of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[name]) {
    console.error(`${name} belum diisi. Salin .env.example ke .env lalu isi.`);
    process.exit(1);
  }
}

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`API berjalan di http://localhost:${port}/api`);
});
