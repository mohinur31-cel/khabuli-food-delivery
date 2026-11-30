# khabuli (খাবুলি) — Food delivery for Boraigram & Ahmedpur, Natore

A mobile-first, bilingual (English / বাংলা) food delivery website for customers in
Boraigram and Ahmedpur, Natore, Bangladesh. Customers can browse local restaurants, search
and filter dishes, build a cart, and send the order to the shop on **WhatsApp**. Payment is
cash on delivery. You don't need any paid APIs, a backend or a database.

## Features
- Responsive layout for Android, iPhone, tablet and desktop
- English ⇄ বাংলা toggle for all text, dish names and prices (৳ with Bengali digits)
- Delivery-area picker (Boraigram, Ahmedpur, nearby villages), which filters restaurants
- Restaurant cards, a food menu with photos, search and category filters
- Add to cart with + / − quantity controls; the cart is saved in the browser
- Checkout with name, Bangladeshi mobile number validation, area and address
- Sends the order as a pre-filled WhatsApp message to your number

## Tech
Plain **HTML + CSS + JavaScript**. There is no framework and no build step. The fonts are
Baloo Da 2 and Hind Siliguri from Google Fonts (free). Images live in `img/`. When the site runs
on Netlify, the images are served through the Netlify Image CDN as resized WebP.

## Project structure
```
index.html      → page layout
css/style.css   → all styles (colours at the top in :root)
js/data.js      → ✏️ EDIT THIS: WhatsApp number, areas, restaurants, foods, translations
js/app.js       → app logic (rendering, search, cart, checkout, WhatsApp)
img/            → food photos
netlify.toml    → hosting config (static, no build)
```

## Run it in VS Code
1. Install **VS Code** and open this folder (`File → Open Folder…`).
2. Install the **Live Server** extension (by Ritwick Dey) from the Extensions panel.
3. Right-click `index.html` → **Open with Live Server**. The site opens at
   `http://127.0.0.1:5500` and reloads each time you save.
4. To test on your phone, connect it to the same Wi-Fi and open
   `http://<your-computer-IP>:5500`.

You can also double-click `index.html` to open it directly in a browser.

## Common edits (all in `js/data.js`)
- **WhatsApp number:** `CONFIG.whatsappNumber`. Use the country code with digits only, e.g. `8801712345678`.
- **Delivery fee per area:** `AREAS[].fee`
- **Add a restaurant:** copy one object in `RESTAURANTS`, give it a new unique `id`, and list the areas it serves.
- **Add a dish:** copy one object in `FOODS`. Set `restaurant` to the restaurant `id` and `category` to a category `id`.
- **New photo:** put the file in `img/` and set `image: "img/your-file.jpg"`.
- **Brand colours:** the `:root` variables at the top of `css/style.css`.

> The restaurants and dishes included are fictional samples. Replace them with your real partner shops.

## Deploy
The site is hosted on Netlify as a static site (`publish = "."`). Push to the repo and it deploys.
