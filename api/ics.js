// iPhoneのカレンダーに予定を追加するための窓口（Vercelで動く）
// アプリから受け取った予定の内容を、カレンダー用ファイル（.ics）として返す。内容は保存しない。
module.exports = (req, res) => {
  const d = String((req.query && req.query.d) || '');
  let text = '';
  try {
    text = Buffer.from(d.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch (e) {
    text = '';
  }
  const ok = text.length < 10000 && text.startsWith('BEGIN:VCALENDAR') && text.trimEnd().endsWith('END:VCALENDAR');
  if (!ok) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('カレンダーの内容を読み取れませんでした');
    return;
  }
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="event.ics"');
  res.setHeader('Cache-Control', 'no-store');
  res.end(text);
};
