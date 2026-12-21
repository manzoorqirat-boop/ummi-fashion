// Public: "Track your order" page. The customer enters the order number and mobile number.
export function onRequestGet({ request }) {
  const origin = new URL(request.url).origin;
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Track your order | Ummi Fashion Style</title>
<meta name="description" content="Check where your Ummi Fashion Style order is with your order number and mobile number.">
<link rel="canonical" href="${origin}/track"><link rel="icon" type="image/svg+xml" href="/mark.svg"><meta name="theme-color" content="#3a0a30">
<style>
body{margin:0;background:#f6f4f8;color:#2f2a38;font:16px/1.55 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
header{background:#3a0a30;padding:14px 18px}header a{color:#f6dc95;text-decoration:none;font-weight:600}
main{max-width:560px;margin:0 auto;padding:22px 18px 40px}h1{color:#570d48;font-size:1.6rem;margin:6px 0 6px}
.card{background:#fff;border:1px solid #ebe7f0;border-radius:14px;padding:18px;margin-top:16px}
label{display:block;font-weight:600;font-size:.92rem;margin-top:12px}input{width:100%;box-sizing:border-box;font:inherit;padding:12px;border:1.5px solid #ebe7f0;border-radius:10px;margin-top:6px}
input:focus{outline:0;border-color:#9f2089}button{margin-top:16px;width:100%;font:inherit;font-weight:600;border:0;border-radius:10px;padding:13px;background:#f43397;color:#fff}
.err{background:#fdecea;color:#9b1c1c;border-radius:10px;padding:10px 12px;margin-top:12px}.muted{color:#7a7488;font-size:.92rem}
ol.steps{list-style:none;padding:0;margin:16px 0 0;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center;font-size:.8rem}
ol.steps li{padding-top:30px;position:relative;color:#7a7488}ol.steps li::before{content:"";position:absolute;top:6px;left:50%;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:#ebe7f0}
ol.steps li.on{color:#570d48;font-weight:600}ol.steps li.on::before{background:#9f2089}
.row{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid #ebe7f0}.row:first-child{border-top:0}
a.wa{display:block;text-align:center;margin-top:14px;color:#1f9d55;font-weight:600}
</style></head><body><header><a href="/">&larr; Ummi Fashion Style</a></header>
<main><h1>Track your order</h1><p class="muted">Use the order number from your order confirmation and the mobile number you ordered with.</p>
<form class="card" id="f"><label>Order number<input name="id" placeholder="UM261221-K7Q4" autocapitalize="characters" autocomplete="off" required maxlength="20"></label>
<label>Mobile number<input name="phone" inputmode="numeric" autocomplete="tel" placeholder="10-digit number" required maxlength="14"></label>
<div class="err" id="err" hidden></div><button>Track order</button></form>
<div id="out"></div>
<a class="wa" href="https://wa.me/919310077460?text=${encodeURIComponent('Hello Ummi Fashion Style, I have a question about my order.')}">Questions? Ask us on WhatsApp</a></main>
<script>
(function () {
  var f = document.getElementById('f'), q = new URLSearchParams(location.search);
  if (q.get('o')) f.id.value = q.get('o');
  try { var b = JSON.parse(localStorage.getItem('ummi-buyer') || 'null'); if (b && b.phone && !f.phone.value) f.phone.value = b.phone; } catch (e) {}
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var ORDER = ['new', 'confirmed', 'shipped', 'delivered'], NAMES = ['Received', 'Confirmed', 'Sent', 'Delivered'];
  f.addEventListener('submit', function (e) {
    e.preventDefault(); var err = document.getElementById('err'); err.hidden = true;
    fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: f.id.value, phone: f.phone.value }) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j; }); })
      .then(function (o) {
        var at = ORDER.indexOf(o.status), day = function (t) { return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };
        document.getElementById('out').innerHTML = '<div class="card"><b>Order ' + esc(o.id) + '</b> <span class="muted">placed ' + day(o.placed) + '</span>' +
          (o.status === 'cancelled' ? '<p class="err">This order was cancelled.</p>' : '<ol class="steps">' + NAMES.map(function (n, i) { return '<li class="' + (i <= at ? 'on' : '') + '">' + n + '</li>'; }).join('') + '</ol>') +
          '<div style="margin-top:14px"><div class="row"><span>Status</span><b>' + esc(o.step) + '</b></div><div class="row"><span>Payment</span><span>' + esc(o.payment) + '</span></div>' +
          '<div class="row"><span>Total</span><span>&#8377;' + Number(o.total).toLocaleString('en-IN') + '</span></div>' +
          (o.tracking ? '<div class="row"><span>Courier</span><b>' + esc(o.tracking) + '</b></div>' : '') + '</div>' +
          '<p class="muted" style="margin-top:12px">' + o.items.map(function (it) { return esc(it.name) + ' (' + esc(it.colour) + (it.option ? ', ' + esc(it.option) : '') + ') &times; ' + it.n; }).join('<br>') + '</p></div>';
      }).catch(function (x) { err.textContent = x.message; err.hidden = false; });
  });
  if (f.id.value && f.phone.value) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit'));
})();
</script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
