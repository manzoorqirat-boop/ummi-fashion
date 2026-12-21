import { page, html } from './_page.js';
// Public: how to measure for a stitched suit, and how to care for the fabrics we sell.
export function onRequestGet({ request }) {
  const origin = new URL(request.url).origin;
  const wa = 'https://wa.me/919310077460?text=' + encodeURIComponent('Hello Ummi Fashion Style, here are my measurements for stitching: ');
  return html(page({
    title: 'Size and fabric guide', canonical: origin + '/guide',
    description: 'How to measure for a stitched Pakistani suit, and how to care for pashmina, wool, velvet and embroidered suits.',
    body: `<h1>Size and fabric guide</h1><p class="muted">Most of our suits come unstitched. If you choose a stitched option, send us your measurements on WhatsApp.</p>
<div class="card"><h2 style="margin-top:0">How to measure</h2><p>Use a soft tape. Measure over light clothing and keep the tape snug, not tight. Write the numbers in inches.</p>
<table><tbody>
<tr><th>Bust</th><td>Around the fullest part of the chest, under the arms.</td></tr>
<tr><th>Waist</th><td>Around the narrowest part of the waist.</td></tr>
<tr><th>Hip</th><td>Around the fullest part of the hips.</td></tr>
<tr><th>Shoulder</th><td>From one shoulder edge to the other, across the back.</td></tr>
<tr><th>Sleeve length</th><td>From the shoulder edge to where you want the sleeve to end.</td></tr>
<tr><th>Kurta length</th><td>From the top of the shoulder, near the neck, down to where you want it to end.</td></tr>
<tr><th>Bottom length</th><td>From the waist down to the ankle.</td></tr>
</tbody></table>
<p style="margin-top:12px"><a href="${wa}">Send your measurements on WhatsApp</a></p></div>
<div class="card"><h2 style="margin-top:0">Fabric care</h2>
<p><b>Pashmina and wool:</b> dry clean, or hand wash in cold water with a mild liquid. Do not wring; dry flat in the shade.</p>
<p><b>Velvet:</b> dry clean only. Steam rather than iron, from the back of the fabric.</p>
<p><b>Embroidered and aari work:</b> iron on the reverse side on low heat, with a cloth between.</p>
<p><b>Dark and bright colours:</b> wash separately the first few times.</p>
<p class="muted">Always follow any care label that comes with your suit.</p></div>
<div class="card"><h2 style="margin-top:0">Colours</h2><p>Our photos and videos are of the real suits. Colours can look a little different on different phone screens. Ask us on WhatsApp for a live video if you want to be sure.</p></div>`,
  }), 3600);
}
