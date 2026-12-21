// Shared look for the small extra pages (review, size guide, invoice).
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function page({ title, description = '', canonical = '', body, script = '', noindex = false }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} | Ummi Fashion Style</title>${description ? `<meta name="description" content="${esc(description)}">` : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}${noindex ? '<meta name="robots" content="noindex">' : ''}
<link rel="icon" type="image/svg+xml" href="/mark.svg"><meta name="theme-color" content="#3a0a30">
<style>
body{margin:0;background:#f6f4f8;color:#2f2a38;font:16px/1.6 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
header{background:#3a0a30;padding:14px 18px}header a{color:#f6dc95;text-decoration:none;font-weight:600}
main{max-width:720px;margin:0 auto;padding:22px 18px 40px}h1{color:#570d48;font-size:1.6rem;margin:6px 0 8px}h2{color:#570d48;font-size:1.15rem;margin:24px 0 6px}
p{margin:0 0 10px}a{color:#9f2089}.muted{color:#7a7488;font-size:.92rem}
.card{background:#fff;border:1px solid #ebe7f0;border-radius:14px;padding:18px;margin-top:16px}
label{display:block;font-weight:600;font-size:.92rem;margin-top:12px}
input,textarea,select{width:100%;box-sizing:border-box;font:inherit;padding:12px;border:1.5px solid #ebe7f0;border-radius:10px;margin-top:6px;background:#fff}
input:focus,textarea:focus,select:focus{outline:0;border-color:#9f2089}
button{margin-top:16px;width:100%;font:inherit;font-weight:600;border:0;border-radius:10px;padding:13px;background:#f43397;color:#fff;cursor:pointer}
.err{background:#fdecea;color:#9b1c1c;border-radius:10px;padding:10px 12px;margin-top:12px}.ok{background:#e6f6ef;color:#05603f;border-radius:10px;padding:12px;margin-top:12px}
table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:left;padding:9px 6px;border-bottom:1px solid #ebe7f0;vertical-align:top}th{color:#7a7488;font-weight:500}
</style></head><body><header><a href="/">&larr; Ummi Fashion Style</a></header><main>${body}</main>${script ? `<script>${script}</script>` : ''}</body></html>`;
}
export const html = (s, maxAge = 300) => new Response(s, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': maxAge ? `public, max-age=${maxAge}` : 'no-store' } });
