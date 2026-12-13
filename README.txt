UMMI FASHION STYLE - website folder (version 2)
================================================
Upload this whole folder to Cloudflare Pages. index.html must stay at the top.

FILES
  index.html      the website
  products.js     the product list (edit this to add or change products)
  img/            product photos, share image, icons
  video/          product videos
  fonts/          fonts used by the site
  logo.svg, logo-gold.svg, mark.svg   the Ummi logo (light, dark background, app icon)

PUT IT ONLINE / UPDATE IT
  Cloudflare dashboard > Workers & Pages > ummi-fashion > Deployments >
  Create new deployment > upload this folder (or the zip) > Deploy.

ADD A PRODUCT
  1. Put the photos in the img folder and any video (mp4) in the video folder.
  2. Open products.js, copy the Red Beauty block, paste it after the last block
     (keep the comma between blocks) and change the name, price, photo and video file names.
  3. Upload the folder again. The new product gets its own page with photo gallery,
     video, colour and type choice, and a WhatsApp order button.
  Tips: photos 3:4 portrait (about 720x960) look best. Keep videos under 20 MB, mp4 (H.264).
  Prices: price 0 shows "Ask price". Add mrp (cut price) to show a "% off" badge.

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
