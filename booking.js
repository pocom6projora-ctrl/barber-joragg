function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
function clean(value, max = 300) {
  return String(value ?? '').trim().replace(/[<>]/g, '').slice(0, max);
}
export async function onRequestPost({ request, env }) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return json({ error: 'Приём заявок временно не настроен. Свяжитесь с барбершопом по телефону.' }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Некорректная заявка.' }, 400); }
  // Honeypot: bots often fill hidden fields; silently reject.
  if (body.website) return json({ ok: true });
  const name = clean(body.name, 80);
  const phone = clean(body.phone, 40);
  const service = clean(body.service, 120);
  const date = clean(body.date, 20);
  const time = clean(body.time, 10);
  const comment = clean(body.comment, 500);
  if (!name || !phone || !service || !date || !time) return json({ error: 'Заполните имя, телефон, услугу, дату и время.' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return json({ error: 'Проверьте дату и время.' }, 400);
  const message = [
    '✂️ <b>Новая заявка BARBER «JORA»</b>',
    `Имя: ${escapeHtml(name)}`,
    `Телефон: ${escapeHtml(phone)}`,
    `Услуга: ${escapeHtml(service)}`,
    `Дата: ${escapeHtml(date)}`,
    `Время: ${escapeHtml(time)}`,
    comment ? `Комментарий: ${escapeHtml(comment)}` : ''
  ].filter(Boolean).join('\n');
  try {
    const tg = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: message, parse_mode: 'HTML' })
    });
    const result = await tg.json();
    if (!tg.ok || !result.ok) return json({ error: 'Не удалось доставить заявку администратору. Попробуйте позже.' }, 502);
    return json({ ok: true });
  } catch {
    return json({ error: 'Ошибка соединения. Попробуйте позже.' }, 502);
  }
}
function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
