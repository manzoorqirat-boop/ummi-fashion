/* ============================================================
   UMMI FASHION STYLE - PRODUCT LIST
   BACKUP LIST. Day-to-day changes are made in the owner area (/admin/). The shop only
   uses this list if the database cannot be reached. To change it: copy one block,
   photos to the "img" folder and videos to the "video" folder.
   Then upload the whole folder again to Cloudflare Pages.

   price : selling price in rupees. Use 0 to show "Ask price".
   mrp   : the cut price (higher than price) to show a "% off" badge. Use 0 for none.
   cat   : category name. When two or more different categories exist,
           round category buttons appear at the top of the shop.
   photos: list of photo files. The first is the cover photo.
   videos: list of video files (mp4, H.264) with an optional poster photo.
   rating / reviews: leave out unless you have real customer ratings.
   ============================================================ */
window.UMMI_PRODUCTS = [
  {
    id: 'red-beauty-pheron',
    name: 'Red Beauty Pheron',
    cat: 'Winter',
    tag: 'New',
    price: 0,
    mrp: 0,
    photos: [
      'img/red-beauty-1.jpg',
      'img/red-beauty-4.jpg',
      'img/red-beauty-3.jpg',
      'img/red-beauty-2.jpg',
      'img/red-beauty-5.jpg'
    ],
    videos: [
      { src: 'video/red-beauty-reel.mp4', poster: 'video/red-beauty-reel-poster.jpg', title: 'Red Beauty reel' }
    ],
    colours: [['Red', '#b3122f']],
    option: { label: 'Type', values: ['Unstitched', 'Stitched'] },
    details: [
      ['Fabric', 'Pure wool'],
      ['Work', 'Kashmiri aari embroidery'],
      ['Kurti', 'U-neck with heavy pink aari embroidery'],
      ['Sleeves', 'Full jaal with paisley work'],
      ['Pant', 'Border work at the bottom only'],
      ['Set', '2-piece, no stole'],
      ['Available', 'Unstitched or stitched']
    ],
    desc: 'Pure wool with Kashmiri aari work. Winter\'s most premium suit.\n\nA deep red pheron with soft pink aari embroidery worked by hand around the neck, down the sleeves and along the hem. Message us on WhatsApp to order.'
  }
];
