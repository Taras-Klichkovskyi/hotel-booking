// Звернення з форми «Контакти».
import { Router } from 'express';
import { db } from '../services/db.js';
import { HttpError } from '../utils/httpError.js';
import { requireFields, isEmail } from '../utils/validate.js';

const router = Router();

router.post('/', async (req, res) => {
  requireFields(req.body, ['name', 'email', 'text']);
  const email = String(req.body.email).trim().toLowerCase();
  if (!isEmail(email)) throw new HttpError(400, 'Некоректний email');
  const text = String(req.body.text).trim();
  if (text.length < 5) throw new HttpError(400, 'Повідомлення закоротке');
  const message = await db.insert('messages', {
    name: String(req.body.name).trim().slice(0, 100),
    email,
    phone: String(req.body.phone || '').trim().slice(0, 30),
    text: text.slice(0, 2000),
    status: 'new',
  });
  res.status(201).json({ message: { id: message.id, createdAt: message.createdAt } });
});

export default router;
