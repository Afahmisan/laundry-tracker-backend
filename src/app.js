import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import optionsRoutes from './routes/options.routes.js';
import { errorHandler } from './middleware/error-handler.js';

export const app = express();

// Di production Express berada di belakang Nginx: IP asli klien dari X-Forwarded-For.
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const api = express.Router();
api.get('/health', (req, res) => res.json({ ok: true }));
api.use('/auth', authRoutes);
api.use('/options', optionsRoutes);
api.use('/dashboard', dashboardRoutes);
// Tambahkan router lain di sini: customers, services, orders, payments, billing, dashboard, public, users.

api.use((req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan' } });
});

app.use('/api', api);
app.use(errorHandler);
