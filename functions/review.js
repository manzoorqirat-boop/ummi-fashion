import { page, html } from './_page.js';
// Public: a buyer reviews items from a delivered order.
export function onRequestGet({ request }) {
  const origin = new URL(request.url).origin;
  return html(page({
    title: 'Review your order', canonical: origin + '/review', noindex: true,
    body: `<h1>Review your order</h1><p class="muted">Tell other shoppers about your suit. Reviews show on the shop after we check them.</p>
<form class="card" id="f1"><label>Order number<input name="order" placeholder="UM261221-K7Q4" autocapitalize="characters" required maxlength="20"></label>
<label>Mobile number<input name="phone" inputmode="numeric" placeholder="10-digit number" required maxlength="14"></label><div class="err" id="e1" hidden></div><button>Continue</button></form>
<form class="card" id="f2" hidden><label>Which item?<select name="product" id="items"></select></label>
<label>Your rating</label><div id="stars" role="radiogroup" aria-label="Rating" style="font-size:2rem;letter-spacing:4px;cursor:pointer;user-select:none"></div>
<label>Your review <span class="muted">(optional)</span><textarea name="text" rows="4" maxlength="800" placeholder="How is the fabric, the colour, the fit?"></textarea></label>
<label>Name to show<input name="name" maxlength="40"></label><div class="err" id="e2" hidden></div><button>Send review</button></form>
<div class="ok" id="done" hidden>Thank you! Your review will show on the shop once we have checked it.</div>`,
    script: `(function(){var q=new URLSearchParams(location.search),f1=document.getElementById('f1'),f2=document.getElementById('f2'),rating=0;
if(q.get('o'))f1.elements.order.value=q.get('o');try{var b=JSON.parse(localStorage.getItem('ummi-buyer')||'null');if(b&&b.phone)f1.elements.phone.value=b.phone}catch(e){}
function post(body){return fetch('/api/reviews',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Something went wrong.');return j})})}
function stars(){var s=document.getElementById('stars');s.innerHTML=[1,2,3,4,5].map(function(i){return '<span role="radio" tabindex="0" aria-checked="'+(i===rating)+'" aria-label="'+i+' star'+(i>1?'s':'')+'" data-r="'+i+'" style="color:'+(i<=rating?'#e6a700':'#d8d2e0')+'">&#9733;</span>'}).join('')}
document.getElementById('stars').addEventListener('click',function(e){var t=e.target.closest('[data-r]');if(t){rating=+t.dataset.r;stars()}});stars();
f1.addEventListener('submit',function(e){e.preventDefault();var er=document.getElementById('e1');er.hidden=true;
post({order:f1.elements.order.value,phone:f1.elements.phone.value}).then(function(j){var open=j.items.filter(function(i){return !i.reviewed});
if(!open.length){er.textContent='You have reviewed every item in this order. Thank you!';er.hidden=false;return}
var sel=document.getElementById('items');sel.innerHTML='';open.forEach(function(i){var o=document.createElement('option');o.value=i.id;o.textContent=i.name;sel.appendChild(o)});
f2.elements.name.value=j.name;f1.hidden=true;f2.hidden=false}).catch(function(x){er.textContent=x.message;er.hidden=false})});
f2.addEventListener('submit',function(e){e.preventDefault();var er=document.getElementById('e2');er.hidden=true;if(!rating){er.textContent='Please tap the stars to rate.';er.hidden=false;return}
post({order:f1.elements.order.value,phone:f1.elements.phone.value,product:f2.elements.product.value,rating:rating,text:f2.elements.text.value,name:f2.elements.name.value}).then(function(){f2.hidden=true;document.getElementById('done').hidden=false}).catch(function(x){er.textContent=x.message;er.hidden=false})});})();`,
  }));
}
