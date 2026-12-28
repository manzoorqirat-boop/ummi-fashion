UMMI FASHION STYLE - website folder (version 2)
================================================
Upload this whole folder to Cloudflare Pages. index.html must stay at the top.

FILES
  index.html      the website
  products.js     backup product list (the owner area is used for day-to-day changes)
  admin/          the owner area
  functions/      the back end (login, products API, uploads, checkout, payments, orders)
  schema.sql      the database tables
  img/            product photos, share image, icons
  video/          product videos
  fonts/          fonts used by the site
  logo.svg, logo-gold.svg, mark.svg   the Ummi logo (light, dark background, app icon)
  img/logo-header*.png                 the logo in the shop header (normal and sharp phone screens)

PUT IT ONLINE / UPDATE IT
  Cloudflare dashboard > Workers & Pages > ummi-fashion > Deployments >
  Create new deployment > upload this folder (or the zip) > Deploy.

OWNER AREA (add, edit, remove products, photos and videos)
  Go to  https://ummi.qmsofts.com/admin/  and sign in as "owner".
  - Add product: name, category, price, cut price, colours, choices (e.g. Stitched /
    Unstitched), details table, description, photos and videos. Changes are live at once.
  - Edit or Delete any product. Use the arrows to change the order on the shop.
  - Photos are shrunk automatically. Videos: mp4 or WebM, up to 40 MB each.
  - Use the Password button to change the password (at least 10 characters).
  After 6 wrong passwords the login locks for 15 minutes.
  Products live in a Cloudflare D1 database (ummi-db); uploaded files in R2 (ummi-media).
  products.js is only a backup list that the shop uses if the database cannot be reached.

ONLINE ORDERS AND PAYMENTS
  Customers can check out from the cart: they enter their delivery address and pay
  online (Razorpay: UPI, cards, netbanking, wallets) or choose cash on delivery.
  The WhatsApp button still works as before. Items with "Ask price" (price 0) can only
  be ordered on WhatsApp, so set a price on a product to sell it online.
  Orders: owner area > Orders. Change status (New, Confirmed, Shipped, Delivered,
  Cancelled), add a note such as the courier tracking number, call or WhatsApp the
  customer, and mark cash on delivery orders as "Cash received".
  Cash on delivery and the delivery charge are set at the bottom of the Orders page.

  PAY BY UPI (straight to your UPI ID, no Razorpay needed)
  Owner area > Orders > bottom card: tick "Allow payment by UPI", enter your UPI ID,
  optionally upload a photo of your UPI QR, then Save.
  The customer sees the amount, a "Pay with a UPI app" button, your QR and UPI ID.
  After paying, they paste the 12-digit UPI transaction ID (UTR) and place the order.
  The order shows "UPI: check payment". Check your UPI or bank app for that amount and
  transaction ID, then tap "UPI received" and send the parcel.
  A business UPI ID (PhonePe Business, Paytm for Business, GPay for Business or your bank)
  works best: some UPI apps block fixed-amount payments to personal UPI IDs.

  TURN ON ONLINE PAYMENT (all from the phone)
  1. Razorpay dashboard (dashboard.razorpay.com) > Account & Settings > API Keys.
     Use Test Mode first. Generate a key: you get a Key ID (rzp_test_...) and a Key Secret.
  2. Cloudflare dashboard > Workers & Pages > ummi-fashion > Settings >
     Variables and Secrets > Production > Add:
       RAZORPAY_KEY_ID          the Key ID          (type: Text)
       RAZORPAY_KEY_SECRET      the Key Secret      (type: Secret)
       RAZORPAY_WEBHOOK_SECRET  any long random text you make up (type: Secret)
  3. Razorpay dashboard > Account & Settings > Webhooks > Add new webhook:
       URL     https://ummi.qmsofts.com/api/payment/webhook
       Secret  the same text as RAZORPAY_WEBHOOK_SECRET
       Events  order.paid, payment.captured, payment.failed
     (Webhooks are set separately in Test Mode and Live Mode.)
  4. Cloudflare > ummi-fashion > Deployments > latest > Retry deployment, so the new
     variables are used. The checkout now shows "Pay online".
  5. To take real money: complete Razorpay activation (KYC), switch Razorpay to
     Live Mode, make live keys and a live webhook, and replace the three variables
     with the live values. Then redeploy again.
  Test cards and UPI ids for Test Mode: razorpay.com/docs/payments/payments/test-card-details
  Keys are never stored in this folder. Do not paste them into any file here.

STOCK (SOLD OUT)
  Owner area > edit a product > Colours: type how many you have in each colour in
  the "Left" box. Leave it empty for no limit. At 0 that colour shows "Sold out" and
  cannot be ordered; the product card shows "Sold out" when every colour is at 0.
  Each order takes from the count. Cancelling an order puts the items back, and
  online orders not paid within a day are cancelled by themselves so their stock
  comes back. If an order comes in while you are editing that product, check the
  count again before you save.

NEW-ORDER ALERTS ON TELEGRAM
  1. In Telegram, open @BotFather, send /newbot and follow the steps. Copy the token.
  2. Open your new bot and send it any message (it can only write to you after that).
  3. Find your chat ID: open @userinfobot in Telegram and send /start; it replies with
     your ID (a number).
  4. Cloudflare > Workers & Pages > ummi-fashion > Settings > Variables and Secrets >
     Production > Add:
       TELEGRAM_BOT_TOKEN   the token from BotFather   (type: Secret)
       TELEGRAM_CHAT_ID     your chat ID               (type: Text)
  5. Deployments > latest > Retry deployment. Then owner area > Orders >
     "Send a test alert". Cash on delivery and UPI orders alert straight away;
     online orders alert once Razorpay confirms the payment.

CASH ON DELIVERY AND UPI CHECKS
  - "Cash on delivery only up to" (Orders page) stops big COD orders. 0 = no limit.
  - New COD orders have an "Ask to confirm on WhatsApp" button with the message ready.
  - A UPI order cannot be marked Shipped or Delivered until you tap "UPI received",
    and an unpaid online order cannot be marked Shipped at all.

POLICY PAGES
  /policy/shipping, /policy/returns, /policy/privacy, /policy/terms, /policy/contact
  are linked in the footer and at checkout. Fill in owner area > Orders > "Shop details
  for your policy pages". Until a detail is filled in, the page shows "to be confirmed".
  Razorpay asks for these pages before it turns on live payments.

PRODUCT LINKS AND GOOGLE
  Every product has its own address, e.g. https://ummi.qmsofts.com/p/red-beauty-pheron
  (old links with #/p/ still work). Shared links show that product's photo and price.
  /sitemap.xml and /robots.txt are made by the site and follow whichever domain it is on,
  so nothing needs changing when the shop moves to ummifashion.com.
  After the move: add the domain in Google Search Console and submit /sitemap.xml.

NOTE ABOUT THE VIDEO
  video/red-beauty-reel.mp4 was made from the five product photos as a placeholder.
  Replace it with a real video of the suit (same file name) when you have one.

STILL TO CONFIRM WITH THE CLIENT
  - Prices (Red Beauty shows "Ask price" until a price is given)
  - Spelling: the site now says "Ummi". The sign in product photo 4 and the Instagram
    handle (umi_fashion_style) still say "umi".
  - Wording of the product description

ORDER TRACKING
  Customers open /track (link in the footer and on the thank-you screen) and enter their
  order number and mobile number. They see the status and the "Courier and tracking
  number" you save on the order in owner area > Orders. The private note stays private.
  Each order also has ready-made WhatsApp messages: "confirmed", "sent" and a review request.

COUPONS, PREPAID DISCOUNT AND OFFER LINE
  Owner area > Orders > Coupon codes: add a code (e.g. EID10) as % off or a rupee amount,
  with an optional minimum order, number of uses and last day. Turn it off or delete it.
  "Discount for UPI or online payment" gives that % off when a customer pays by UPI or
  online. "Offer line" shows at the top of the shop, e.g. a festival sale.

SAVED LIST AND RECENTLY VIEWED
  Customers tap the heart on a product to save it; "Saved" appears with the categories.
  "Recently viewed" shows on the home page. Both stay on the customer's own phone.

ORDERS: SEARCH, CSV, REFUNDS
  Owner area > Orders: search by order number, phone or name; "Download CSV" saves the
  orders shown as a spreadsheet. "Refund due" lists cancelled orders that were paid
  online or by UPI; after you send the money back, tap "Refund sent".

VISITOR COUNTS (optional)
  Cloudflare > Analytics & Logs > Web Analytics > add your site, copy the token, and paste
  it in owner area > Orders > "Cloudflare Web Analytics token". It sets no cookies.

CUSTOMER REVIEWS
  Only buyers can review: they need their order number and mobile number, and the order must be marked delivered.
  Each review waits in the owner area (Orders > Customer reviews) until you tap "Show on shop". Hide or delete any time.
  Stars on the shop and in Google results come only from approved reviews. Star ratings typed on a product are not shown.
  On a delivered order, "Ask for a review" opens WhatsApp with the review link (/review?o=ORDER).

BILLS
  "Print bill" on each order opens a printable bill. Print it or save it as a PDF.
  It shows your GSTIN if you fill it in under Shop details. It is a simple bill, not a full GST tax invoice with HSN codes.

SIZE AND FABRIC GUIDE
  /guide has general measuring and fabric care advice, linked from each product page and the footer.

FILTERS, DELIVERY TIME AND HINDI
  The collection has price filters and "In stock only" (shown only when they help).
  Product pages show the sending and delivery days and the return window from Shop details.
  The button in the header switches the shop to Hindi. Product names and descriptions stay as you typed them.

SOCIAL LINKS
  Owner area > Orders > shop settings > "Social links on the shop": paste your Instagram,
  Facebook or YouTube profile link, or type @yourname, then Save. A blank box hides that
  link everywhere on the shop and on the contact page. Until Instagram is saved once, the
  shop keeps the old link (instagram.com/umi_fashion_style).

NOTE FOR CHANGES
  The ummifashion.com Worker build copies only admin, fonts, img, video, index.html,
  products.js, the .svg files and _headers. Put new pictures in img/, and serve any new
  page or file from functions/ (like /policy/ and /manifest.webmanifest), or add it to
  the build command in Cloudflare.

AUTO-DEPLOY
  This folder is the GitHub repo manzoorqirat-boop/ummi-fashion. Cloudflare Pages
  publishes the site automatically every time a change is pushed to the main branch.
