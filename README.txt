UMMI FASHION STYLE - website folder (version 2)
================================================
Upload this whole folder to Cloudflare Pages. index.html must stay at the top.

FILES
  index.html      the website
  products.js     backup product list (the owner area is used for day-to-day changes)
  admin/          the owner area
  functions/      the back end (login, products API, uploads)
  schema.sql      the database tables
  img/            product photos, share image, icons
  video/          product videos
  fonts/          fonts used by the site
  logo.svg, logo-gold.svg, mark.svg   the Ummi logo (light, dark background, app icon)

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

NOTE ABOUT THE VIDEO
  video/red-beauty-reel.mp4 was made from the five product photos as a placeholder.
  Replace it with a real video of the suit (same file name) when you have one.

STILL TO CONFIRM WITH THE CLIENT
  - Prices (Red Beauty shows "Ask price" until a price is given)
  - Spelling: the site now says "Ummi". The sign in product photo 4 and the Instagram
    handle (umi_fashion_style) still say "umi".
  - Wording of the product description

AUTO-DEPLOY
  This folder is the GitHub repo manzoorqirat-boop/ummi-fashion. Cloudflare Pages
  publishes the site automatically every time a change is pushed to the main branch.
