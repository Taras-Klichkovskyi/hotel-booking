import { useEffect } from 'react';

const BASE = 'Готель «Карпатська Зоря»';

// Заголовок вкладки браузера для кожної сторінки.
export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — ${BASE}` : `${BASE} — онлайн-бронювання`;
  }, [title]);
}
