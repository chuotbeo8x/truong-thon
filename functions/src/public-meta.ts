import fs from 'node:fs';
import path from 'node:path';
import { onRequest } from 'firebase-functions/v2/https';

import { db } from './helpers';

const FALLBACK_SHELL = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Trưởng Thôn</title>
</head>
<body><div id="root"></div></body>
</html>`;

let cachedShell: string | null = null;
function loadShell(): string {
  if (cachedShell) return cachedShell;
  const candidate = path.resolve(__dirname, '../assets/app-shell.html');
  cachedShell = fs.existsSync(candidate) ? fs.readFileSync(candidate, 'utf8') : FALLBACK_SHELL;
  return cachedShell;
}

export function resetShellCacheForTest() {
  cachedShell = null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectMeta(html: string, meta: { title: string; description: string; url: string; image: string }): string {
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Trưởng Thôn" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.url)}" />`,
    `<meta property="og:image" content="${escapeHtml(meta.image)}" />`,
    `<meta name="twitter:card" content="summary" />`,
  ].join('\n    ');

  const stripped = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta[^>]+(?:property=["']og:|name=["'](?:description|twitter:))[^>]*\/?>/gi, '');
  return stripped.replace(/<\/head>/i, `    ${tags}\n  </head>`);
}

export const publicMeta = onRequest({ region: 'asia-southeast1', maxInstances: 20 }, async (req, res) => {
  const host = req.get('x-forwarded-host') ?? req.get('host') ?? '';
  const proto = req.get('x-forwarded-proto') ?? 'https';
  const origin = host ? `${proto}://${host}` : '';
  const reqPath = (req.path || '/').replace(/\/+$/, '') || '/';

  let title = 'Trưởng Thôn — Sổ tay của tổ';
  let description = 'Báo tin, thu quỹ và việc chung của tổ dân phố.';

  try {
    const segments = reqPath.split('/').filter(Boolean);
    if (segments[0] === 't' && segments[1]) {
      const slug = segments[1].toLowerCase();
      const pubSnap = await db.collection('publicPages').doc(slug).get();
      const page = pubSnap.data()?.page as
        | {
            group?: { name?: string; area?: string };
            notices?: { id: string; title: string; body?: string }[];
            collections?: { id: string; name: string }[];
            polls?: { id: string; question: string }[];
          }
        | undefined;
      if (page?.group?.name) {
        const groupName = page.group.name;
        const area = page.group.area ? ` · ${page.group.area}` : '';
        if (segments[2] === 'n' && segments[3]) {
          const notice = page.notices?.find((n) => n.id === segments[3]);
          title = notice ? `${notice.title} — ${groupName}` : `${groupName} — Thông báo`;
          description = notice?.body?.slice(0, 140) || `Thông báo của ${groupName}${area}`;
        } else if (segments[2] === 'c' && segments[3]) {
          const col = page.collections?.find((c) => c.id === segments[3]);
          title = col ? `${col.name} — ${groupName}` : `${groupName} — Quỹ tổ`;
          description = `Xem QR chuyển khoản và danh sách đã nộp của ${groupName}.`;
        } else if (segments[2] === 'p' && segments[3]) {
          const poll = page.polls?.find((p) => p.id === segments[3]);
          title = poll ? `${poll.question} — ${groupName}` : `${groupName} — Lấy ý kiến`;
          description = `Bầu chọn ý kiến các nhà trong ${groupName}.`;
        } else if (segments[2] === 'du-lieu') {
          title = `Dữ liệu của các nhà — ${groupName}`;
          description = `Cách ${groupName} lưu trữ và bảo vệ thông tin hộ dân.`;
        } else {
          title = `${groupName}${area}`;
          description = `Trang thông báo, quỹ và việc chung dành cho các hộ trong ${groupName}.`;
        }
      }
    } else if (segments[0] === 'moi' && segments[1]) {
      const invSnap = await db.collection('invitations').doc(segments[1]).get();
      if (invSnap.exists && invSnap.data()?.kind === 'helper' && !invSnap.data()?.acceptedAt) {
        const gSnap = await db.collection('groups').doc(String(invSnap.data()!.groupId)).get();
        if (gSnap.exists && !gSnap.data()?.deletedAt) {
          title = `Mời tham gia giúp việc — ${gSnap.data()!.name}`;
          description = 'Mở link để tham gia hỗ trợ tổ trưởng quản lý tổ.';
        }
      }
    } else if (segments[0] === 'nhan-quyen') {
      title = 'Nhận quyền tổ trưởng — Trưởng Thôn';
      description = 'Xác nhận nhận bàn giao quyền quản lý tổ.';
    }
  } catch {
    // Fall back cleanly to default metadata if lookup fails.
  }

  const html = injectMeta(loadShell(), {
    title,
    description,
    url: `${origin}${reqPath}`,
    image: `${origin}/icon-512.png`,
  });

  res.status(200).set('Content-Type', 'text/html; charset=utf-8').set('Cache-Control', 'public, max-age=60').send(html);
});
