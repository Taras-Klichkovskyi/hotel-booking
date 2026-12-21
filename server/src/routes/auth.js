import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../services/db.js';
import { signToken, publicUser, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../utils/httpError.js';
import { ratingsMap, withRating } from '../services/ratings.js';
import { requireFields, isEmail } from '../utils/validate.js';

const router = Router();

router.post('/register', async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  const name = String(req.body.name).trim();
  const email = String(req.body.email).trim().toLowerCase();
  const { password, phone = '' } = req.body;
  if (!isEmail(email)) throw new HttpError(400, 'Некоректний email');
  if (String(password).length < 6) throw new HttpError(400, 'Пароль має містити щонайменше 6 символів');
  if (await db.findOne('users', { email })) {
    throw new HttpError(409, 'Користувач з таким email вже існує');
  }
  const user = await db.insert('users', {
    name,
    email,
    phone: String(phone).trim(),
    role: 'user',
    blocked: false,
    passwordHash: await bcrypt.hash(String(password), 10),
  });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const email = String(req.body.email).trim().toLowerCase();
  const user = await db.findOne('users', { email });
  if (!user || !(await bcrypt.compare(String(req.body.password), user.passwordHash))) {
    throw new HttpError(401, 'Невірний email або пароль');
  }
  if (user.blocked) throw new HttpError(403, 'Обліковий запис заблоковано');
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.put('/me', requireAuth, async (req, res) => {
  const patch = {};
  if (req.body.name !== undefined) {
    if (!String(req.body.name).trim()) throw new HttpError(400, "Ім'я не може бути порожнім");
    patch.name = String(req.body.name).trim();
  }
  if (req.body.phone !== undefined) patch.phone = String(req.body.phone).trim();
  if (req.body.newPassword) {
    if (!(await bcrypt.compare(String(req.body.currentPassword || ''), req.user.passwordHash))) {
      throw new HttpError(400, 'Поточний пароль введено невірно');
    }
    if (String(req.body.newPassword).length < 6) throw new HttpError(400, 'Новий пароль закороткий');
    patch.passwordHash = await bcrypt.hash(String(req.body.newPassword), 10);
  }
  const user = await db.update('users', req.user.id, patch);
  res.json({ user: publicUser(user) });
});

// ---- Обрані номери ----
router.get('/me/favorites', requireAuth, async (req, res) => {
  const ids = req.user.favorites || [];
  const ratings = await ratingsMap();
  const rooms = (await db.find('rooms', { id: { $in: ids } })).filter((r) => r.active !== false).map((r) => withRating(r, ratings));
  res.json({ favorites: ids, rooms });
});

router.post('/me/favorites/:roomId', requireAuth, async (req, res) => {
  const room = await db.findById('rooms', req.params.roomId);
  if (!room) throw new HttpError(404, 'Номер не знайдено');
  const favorites = [...new Set([...(req.user.favorites || []), room.id])].slice(-50);
  await db.update('users', req.user.id, { favorites });
  res.json({ favorites });
});

router.delete('/me/favorites/:roomId', requireAuth, async (req, res) => {
  const favorites = (req.user.favorites || []).filter((id) => id !== req.params.roomId);
  await db.update('users', req.user.id, { favorites });
  res.json({ favorites });
});

export default router;
