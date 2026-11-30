# AGENTS.md — khabuli

Static, no-build food delivery site (HTML/CSS/vanilla JS). The user explicitly asked for plain
HTML/CSS/JS that is easy to edit, so don't introduce frameworks, bundlers or TypeScript.

## Architecture
- `index.html`: the single page. Static text uses `data-i18n` (textContent), `data-i18n-html`
  (innerHTML) and `data-i18n-ph` (placeholder) attributes, which hold keys into `I18N`.
- `js/data.js`: the only file non-developers edit. It defines the globals `CONFIG`, `AREAS`,
  `CATEGORIES`, `RESTAURANTS`, `FOODS` and `I18N` (`en`/`bn`). Every user-facing string is
  `{ en, bn }`. Keep the `I18N.en` and `I18N.bn` keys in sync.
- `js/app.js`: an IIFE with a `state` object (lang, area, category, restaurant, query, cart, step)
  and render functions that rebuild sections with template strings. Quantity buttons use
  event delegation through `data-action="inc|dec"` and `data-id`.
- `css/style.css`: mobile-first. Breakpoints are 560 / 768 / 1024px. The cart is a bottom sheet
  on mobile and a right side panel from 768px up.

## Non-obvious decisions
- Images go through `img(path, w)`. It uses `/.netlify/images?...&fm=webp` when the site is
  deployed and the raw file path on localhost or file:// (VS Code Live Server). Netlify Image
  CDN doesn't exist locally.
- Orders aren't stored anywhere. They're sent through a `https://wa.me/<CONFIG.whatsappNumber>?text=`
  link. The message uses both English and Bengali names, whatever UI language the customer picked.
- Delivery is free only when every cart item comes from a restaurant with `freeDelivery: true`.
- The cart, language, area and last customer details are kept in localStorage with the `khabuli:` prefix.
- Phone validation accepts Bengali digits and a +88/88 prefix, then checks `^01[3-9]\d{8}$`.
- Restaurant and food data are fictional samples for Natore.
