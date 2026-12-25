import { getStore } from '@netlify/blobs';

const STORE_NAME = 'xmas-guestbook';
const DATA_KEY = 'messages.json';
const PAGE_SIZE = 5;

const PINNED = {
  tag: '置顶祝福',
  name: '圣诞老人',
  text: '圣诞快乐！愿铃儿响叮当，把平安、温暖与好运送到你身边，Merry Christmas & Happy New Year！',
};

const SEED_MESSAGES = [
  ['小雪', '愿这个圣诞有热可可、有亮晶晶的灯，也有陪你一起听歌的人。'],
  ['林间风', 'Jingle Bells 一响，就觉得冬天变得可爱起来了，祝大家圣诞快乐！'],
  ['阿禾', '平安夜，愿所有奔赴都有回响，所有等待都有温柔的结局。'],
  ['南方的圣诞节', '虽然这里不下雪，但音乐一响，心里就已经飘雪啦。'],
  ['星河', '把这一年的辛苦都放进雪里，明年只装满满的好运和开心。'],
  ['Merry', 'We wish you a Merry Christmas！愿家人朋友都健康顺遂。'],
  ['铃铛', '循环了好多遍铃儿响叮当，送给每一个还在加班的小伙伴。'],
  ['月光', '愿夜色温柔，愿炉火长明，愿平安夜真的平安。'],
  ['橙子汽水', '今年也要好好吃饭、好好睡觉、好好爱自己呀。'],
  ['北岛', '一首平安夜，敬过去一年的坚持，也敬即将到来的新篇章。'],
  ['小满', '愿望：想要的都慢慢靠近，不想要的都轻轻走开，圣诞快乐～'],
  ['白昼', '听到这首曲子就想起小时候拆礼物的心情，愿你永远保有这份雀跃。'],
];

function nowStr(date = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

function seedRows() {
  const now = Date.now();
  return SEED_MESSAGES.map(([name, text], i) => ({
    id: now - (SEED_MESSAGES.length - i) * 17 * 60 * 1000,
    name,
    text,
    created_at: nowStr(new Date(now - (SEED_MESSAGES.length - i) * 17 * 60 * 1000)),
  }));
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

async function loadRows(store) {
  let rows = await store.get(DATA_KEY, { type: 'json' });
  if (!Array.isArray(rows)) {
    rows = seedRows();
    await store.setJSON(DATA_KEY, rows);
  }
  return rows;
}

export async function handleRequest(request, store) {
  const url = new URL(request.url);

  if (request.method === 'GET') {
    const rawPage = Number.parseInt(url.searchParams.get('page') || '1', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const rows = await loadRows(store);
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const items = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
    return json({
      ok: true,
      pinned: PINNED,
      items,
      page: safePage,
      pageSize: PAGE_SIZE,
      total,
      totalPages,
    });
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: '请求格式不正确' }, 400);
    }
    const text = String(body?.text || '').trim();
    const name = String(body?.name || '').trim() || '圣诞访客';
    if (!text) return json({ ok: false, error: '写一句圣诞祝福再发送吧' }, 400);
    if (text.length > 120) return json({ ok: false, error: '祝福最多 120 个字' }, 400);
    if (name.length > 24) return json({ ok: false, error: '昵称最多 24 个字' }, 400);

    const rows = await loadRows(store);
    const item = { id: Date.now(), name, text, created_at: nowStr() };
    rows.unshift(item);
    await store.setJSON(DATA_KEY, rows);
    return json({ ok: true, item, total: rows.length });
  }

  return json({ ok: false, error: 'Method not allowed' }, 405);
}

export default async (request) => {
  const store = getStore({ name: STORE_NAME, consistency: 'strong' });
  return handleRequest(request, store);
};

export const config = { path: '/api/messages' };
