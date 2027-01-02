// AquaVant site builder. No dependencies: `npm run build` (or `node build.mjs`).
// Reads page bodies from src/pages/{en,no}/*.html, wraps them in the shared
// layout (head, header, footer) and writes finished pages to public/.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const ROOT = dirname(fileURLToPath(import.meta.url));
// Cache busting: each asset link carries a short fingerprint of the file, so browsers
// fetch a fresh copy as soon as the file changes (assets are cached for a week).
const fingerprint = (rel) => createHash("sha1").update(readFileSync(join(ROOT, "public", rel))).digest("hex").slice(0, 8);
const V = { css: fingerprint("assets/css/styles.css"), js: fingerprint("assets/js/main.js"), lenis: fingerprint("assets/js/vendor/lenis.min.js") };
const OUT = join(ROOT, "public");
const SITE = "https://aquavant.no";
// Company details and all page text live in content/ (edited in Pages CMS, see .pages.yml).
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
const COMPANY = readJson("content/site.json");
const EMAIL = COMPANY.email.trim();
const EMAIL2 = COMPANY.email2.trim();
const ORG_NO = (COMPANY.orgno || "").trim() || "[000 000 000]";
// No LinkedIn page yet: the links are hidden until an address is filled in under Company details.
const LINKEDIN = (COMPANY.linkedin || "").trim();

const PAGES = ["index", "technology", "products", "services", "about", "contact", "privacy", "404"];

const L = {
  en: {
    htmlLang: "en", ogLocale: "en_GB", dir: "", name: "English",
    skip: "Skip to content", menuOpen: "Open menu", menuClose: "Close menu", navLabel: "Main", menuWord: "Menu",
    menuTagline: "Adjuvants for fish vaccines. Oslo, Norway.",
    nav: { technology: "Technology", products: "Products", services: "Services", about: "About", contact: "Contact" },
    products: {
      cat: { adjuvant: "MicroVant adjuvants", equipment: "Vaccination equipment" },
      status: { validation: "Final validation pending", planned: "Planned", available: "Available" },
      ask: "Ask about this product", view: "View product", others: "Other products", facts: "Product facts", about: "About this product", titleTail: "MicroVant adjuvant series | AquaVant", all: "All products", prev: "Previous products", next: "Next products", empty: "Our products will be listed here shortly.",
      type: "Type", one: { adjuvant: "Adjuvant", equipment: "Equipment" }, statusLabel: "Status", prevOne: "Previous product", nextOne: "Next product", choose: "Show category", allTab: "All products",
    },
    home: "Home", tab: "Talk to us",
    langLabel: "Language",
    footerLine: "Adjuvant technology for fish vaccines. Developed in Oslo for global aquaculture.",
    explore: "Explore", company: "Company", connect: "Connect",
    email: "Email", linkedin: "LinkedIn", privacy: "Privacy policy",
    orgNo: "Org. no.", city: "Oslo, Norway",
    mvLine: "MicroVant™ is a product series of AquaVant AS.",
    rights: "AquaVant AS. All rights reserved.",
    logoAlt: "AquaVant – home", mvAlt: "MicroVant",
  },
  no: {
    htmlLang: "nb", ogLocale: "nb_NO", dir: "no/", name: "Norsk",
    skip: "Gå til innholdet", menuOpen: "Åpne meny", menuClose: "Lukk meny", navLabel: "Hovedmeny", menuWord: "Meny",
    menuTagline: "Adjuvanser til fiskevaksiner. Oslo, Norge.",
    nav: { technology: "Teknologi", products: "Produkter", services: "Tjenester", about: "Om oss", contact: "Kontakt" },
    products: {
      cat: { adjuvant: "MicroVant-adjuvanser", equipment: "Vaksinasjonsutstyr" },
      status: { validation: "Endelig validering gjenstår", planned: "Planlagt", available: "Tilgjengelig" },
      ask: "Spør om dette produktet", view: "Se produktet", others: "Andre produkter", facts: "Produktfakta", about: "Om dette produktet", titleTail: "MicroVant-adjuvanser | AquaVant", all: "Alle produkter", prev: "Forrige produkter", next: "Neste produkter", empty: "Produktene våre kommer her om kort tid.",
      type: "Type", one: { adjuvant: "Adjuvans", equipment: "Utstyr" }, statusLabel: "Status", prevOne: "Forrige produkt", nextOne: "Neste produkt", choose: "Vis kategori", allTab: "Alle produkter",
    },
    home: "Hjem", tab: "Snakk med oss",
    langLabel: "Språk",
    footerLine: "Adjuvansteknologi for fiskevaksiner. Utviklet i Oslo for global havbruksnæring.",
    explore: "Utforsk", company: "Selskap", connect: "Kontakt",
    email: "E-post til", linkedin: "LinkedIn", privacy: "Personvern",
    orgNo: "Org.nr.", city: "Oslo, Norge",
    mvLine: "MicroVant™ er en produktserie fra AquaVant AS.",
    rights: "AquaVant AS. Alle rettigheter forbeholdt.",
    logoAlt: "AquaVant – forsiden", mvAlt: "MicroVant",
  },
};

const NAV_KEYS = ["technology", "products", "services", "about", "contact"];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
// Footer text is edited in Pages CMS ("Footer (all pages)"); an empty field keeps the default above.
const FOOTER = existsSync(join(ROOT, "content/footer.json")) ? readJson("content/footer.json") : {};
for (const lang of ["en", "no"]) {
  const pick = (field) => String(FOOTER[`${field}_${lang}`] || "").trim();
  for (const [field, key] of [["tagline", "footerLine"], ["city", "city"], ["microvant", "mvLine"], ["rights", "rights"]]) {
    if (pick(field)) L[lang][key] = esc(pick(field));
  }
}

const pageFile = (key) => (key === "index" ? "index.html" : `${key}.html`);
const pageUrl = (lang, key) => `${SITE}/${L[lang].dir}${key === "index" ? "" : `${key}.html`}`;

function parse(src) {
  const m = src.match(/^<!--([\s\S]*?)-->\s*/);
  const meta = {};
  if (m) for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m ? src.slice(m[0].length) : src };
}

function jsonLd(lang, key, meta) {
  const graph = [];
  if (key === "index") {
    graph.push({
      "@type": "Organization", "@id": `${SITE}/#org`, name: "AquaVant AS", url: `${SITE}/`,
      logo: `${SITE}/assets/logo/aquavant-stacked-fullcolor.svg`,
      contactPoint: [EMAIL, EMAIL2].map((e) => ({ "@type": "ContactPoint", contactType: "customer service", email: e, availableLanguage: ["English", "Norwegian"] })),
      address: { "@type": "PostalAddress", addressLocality: "Oslo", addressCountry: "NO" },
      brand: { "@type": "Brand", name: "MicroVant" },
      description: meta.description,
    });
    graph.push({ "@type": "WebSite", "@id": `${SITE}/#web`, url: `${SITE}/`, name: "AquaVant", inLanguage: ["en", "nb"], publisher: { "@id": `${SITE}/#org` } });
  } else if (NAV_KEYS.includes(key)) {
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: L[lang].home, item: pageUrl(lang, "index") },
        { "@type": "ListItem", position: 2, name: L[lang].nav[key], item: pageUrl(lang, key) },
      ],
    });
  }
  if (!graph.length) return "";
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph })}</script>`;
}

function layout(lang, key, meta, body) {
  const t = L[lang];
  // Relative paths so pages also open from disk. The 404 page can be served at
  // any depth, so it uses root-absolute paths instead.
  const is404 = key === "404";
  const r = is404 ? "/" : lang === "en" ? "" : "../";
  const link = (k) => (is404 ? "/" : "") + pageFile(k); // pages of one language share a folder
  const otherHref = is404 ? "/no/" : lang === "en" ? `no/${pageFile(key)}` : `../${pageFile(key)}`;
  const noindex = key === "privacy" || key === "404";
  const canonical = pageUrl(lang, key);
  const title = esc(meta.title);
  const desc = esc(meta.description);
  // Menu links: a hidden copy for screen readers, a visible copy split into letters by main.js.
  const menuItem = (href, label, current, i) =>
    `<li style="--i:${i}"><a href="${href}"${current ? ' aria-current="page"' : ""}><span class="visually-hidden">${label}</span><span class="menu-link-text" data-chars aria-hidden="true">${label}</span></a></li>`;
  const navItems = [menuItem(link("index"), t.home, key === "index", 0)]
    .concat(NAV_KEYS.map((k, i) => menuItem(link(k), t.nav[k], meta.nav === k, i + 1))).join("\n          ");

  return `<!doctype html>
<html lang="${t.htmlLang}" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${desc}">
  ${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en" href="${pageUrl("en", key)}">
  <link rel="alternate" hreflang="nb" href="${pageUrl("no", key)}">
  <link rel="alternate" hreflang="x-default" href="${pageUrl("en", key)}">`}
  <meta name="theme-color" content="#001A33">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="AquaVant">
  <meta property="og:locale" content="${t.ogLocale}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${SITE}/${IMG.share.src}">
  <meta property="og:image:width" content="${IMG.share.w}">
  <meta property="og:image:height" content="${IMG.share.h}">
  <meta property="og:image:alt" content="AquaVant">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${r}favicon.svg" type="image/svg+xml">
  <link rel="icon" href="${r}favicon-32.png" sizes="32x32" type="image/png">
  <link rel="apple-touch-icon" href="${r}apple-touch-icon.png">
  <link rel="manifest" href="${r}site.webmanifest">
  <link rel="preload" href="${r}assets/fonts/sora-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${r}assets/css/styles.css?v=${V.css}">
  <script>document.documentElement.classList.replace("no-js","js")</script>
  ${jsonLd(lang, key, meta)}
</head>
<body>
  <a class="skip-link" href="#main">${t.skip}</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="${link("index")}"><img src="${r}assets/logo/aquavant-horizontal-negative.svg" alt="${t.logoAlt}" width="168" height="58"></a>
      <div class="header-actions">
        <div class="lang" role="group" aria-label="${t.langLabel}">
          <a href="${lang === "en" ? link(key) : otherHref}" lang="en" hreflang="en"${lang === "en" ? ' aria-current="true"' : ""}><span aria-hidden="true">EN</span><span class="visually-hidden">English</span></a>
          <a href="${lang === "no" ? link(key) : otherHref}" lang="nb" hreflang="nb"${lang === "no" ? ' aria-current="true"' : ""}><span aria-hidden="true">NO</span><span class="visually-hidden">Norsk</span></a>
        </div>
        <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-menu" aria-haspopup="dialog" aria-label="${t.menuOpen}" data-label-open="${t.menuOpen}" data-label-close="${t.menuClose}">
          <span class="menu-toggle-bg" aria-hidden="true"></span>
          <span class="menu-toggle-text" data-chars aria-hidden="true">${t.menuWord}</span>
          <span class="menu-toggle-icon" aria-hidden="true"><i></i><i></i><i></i></span>
        </button>
      </div>
    </div>
  </header>

  <div class="menu" id="site-menu" role="dialog" aria-modal="true" aria-label="${t.navLabel}" hidden>
    <div class="menu-tile">
      <nav class="menu-nav" aria-label="${t.navLabel}">
        <ul class="menu-list">
          ${navItems}
        </ul>
      </nav>
      <div class="menu-foot">
        <p class="menu-tagline">${t.menuTagline}</p>
        <div class="menu-contact">
          <a href="mailto:${esc(EMAIL)}">${EMAIL}</a>
          <a href="mailto:${esc(EMAIL2)}">${EMAIL2}</a>
          ${LINKEDIN ? `<a href="${esc(LINKEDIN)}" rel="noopener">${t.linkedin}</a>` : ""}
        </div>
      </div>
    </div>
  </div>

  ${key === "contact" || key === "404" ? "" : `<a class="side-tab" href="${link("contact")}">${t.tab}</a>\n`}
  <main id="main" tabindex="-1">
${body.replace(/\{\{root\}\}/g, r).replace(/\{\{email\}\}/g, EMAIL).replace(/\{\{email2\}\}/g, EMAIL2).replace(/\{\{orgno\}\}/g, ORG_NO).trimEnd()}
  </main>

  <footer class="site-footer deep">
    <div class="container">
      <div class="footer-top">
        <div class="footer-brand">
          <img src="${r}assets/logo/aquavant-horizontal-negative.svg" alt="AquaVant" width="230" height="79" loading="lazy">
          <p>${t.footerLine}</p>
          <div class="footer-mv"><img src="${r}assets/logo/microvant-horizontal-negative.svg" alt="${t.mvAlt}" width="150" height="52" loading="lazy"></div>
        </div>
        <div class="footer-col">
          <h2>${t.explore}</h2>
          <ul>
            <li><a href="${link("index")}">${t.home}</a></li>
            ${NAV_KEYS.map((k) => `<li><a href="${link(k)}">${t.nav[k]}</a></li>`).join("\n            ")}
          </ul>
        </div>
        <div class="footer-col">
          <h2>${t.company}</h2>
          <ul>
            <li>AquaVant AS</li>
            <li${cmsAttr("site/orgno")}>${t.orgNo} ${ORG_NO}</li>
            <li>${t.city}</li>
          </ul>
        </div>
        <div class="footer-col">
          <h2>${t.connect}</h2>
          <ul>
            <li><a href="mailto:${esc(EMAIL)}">${t.email} Kjetil</a></li>
            <li><a href="mailto:${esc(EMAIL2)}">${t.email} Cheng</a></li>
            ${LINKEDIN ? `<li><a href="${esc(LINKEDIN)}" rel="noopener">${t.linkedin}</a></li>` : ""}
            <li><a href="${link("privacy")}">${t.privacy}</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© <span data-year>2026</span> ${t.rights}</span>
        <span>${t.mvLine}</span>
      </div>
    </div>
  </footer>

  <script src="${r}assets/js/vendor/lenis.min.js?v=${V.lenis}" defer></script>
  <script src="${r}assets/js/main.js?v=${V.js}" defer></script>
</body>
</html>
`;
}

// ---------- Images (content/images.json, editable in Pages CMS) ----------
// Photos already in assets/img are used as they are, with their -800 copy if there is one.
// Any other image (normally an upload in assets/img/uploads/) is resized and compressed into
// assets/img/cms/ on each build, so a large photo straight from a phone never reaches visitors.
// sharp is only needed for uploads. The images shipped with the site are measured from
// their JPEG headers, so the site still builds if sharp fails to install.
let sharp = null;
try { sharp = (await import("sharp")).default; }
catch { console.warn("sharp is not available: uploaded images cannot be processed (run `npm install`)."); }
const SHIPPED = /^assets\/img\/(fjord|production|lab|emulsion|vaccination|trials|og-image|team\/kjetil-fyrand|team\/cheng-xu)(-800)?\.jpg$/;
function jpegSize(file) {
  const b = readFileSync(file);
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error(`Could not read the size of ${file}`);
}
const IMAGES = readJson("content/images.json");
const CMS_DIR = join(OUT, "assets/img/cms");
const KIND = { kjetil: "portrait", cheng: "portrait", share: "share" };
const CROP = { portrait: [600, 750], share: [1200, 630] };
const made = new Set();

async function prepareImage(slot, kind, file0) {
  const rel = (file0 ?? IMAGES[slot]?.image ?? "").trim().replace(/^\/+/, "");
  if (!rel) {
    if (kind === "portrait") return null; // shows the initials instead
    throw new Error(`content/images.json: choose an image for "${slot}"`);
  }
  const file = join(OUT, rel);
  if (!existsSync(file)) throw new Error(`content/images.json: "${slot}" points to /${rel}, which does not exist`);
  const size = async (path) => jpegSize(join(OUT, path));
  if (SHIPPED.test(rel)) {
    const small = rel.replace(/\.jpg$/, "-800.jpg");
    const hasSmall = small !== rel && existsSync(join(OUT, small));
    const [w, h] = await size(rel);
    const [sw] = hasSmall ? await size(small) : [w];
    // Shipped photos keep their file names, so the address carries a fingerprint of the
    // content. Without it browsers keep showing the old photo for a week after a swap.
    const v = (path) => `${path}?v=${fingerprint(path)}`;
    return { src: v(rel), small: v(hasSmall ? small : rel), w, h, sw };
  }
  if (!sharp) throw new Error(`"${slot}" uses an uploaded image, but the image tool sharp is not installed. Run \`npm install\`.`);
  mkdirSync(CMS_DIR, { recursive: true });
  const hash = createHash("sha1").update(readFileSync(file)).digest("hex").slice(0, 8);
  const write = async (name, resize) => {
    made.add(name);
    const out = join(CMS_DIR, name);
    if (!existsSync(out)) await resize(sharp(file).rotate()).jpeg({ quality: 80, mozjpeg: true }).toFile(out);
    const [w, h] = await size(`assets/img/cms/${name}`);
    return { path: `assets/img/cms/${name}`, w, h };
  };
  if (kind === "photo") {
    const full = await write(`${slot}-${hash}.jpg`, (img) => img.resize({ width: 1600, withoutEnlargement: true }));
    const small = await write(`${slot}-${hash}-800.jpg`, (img) => img.resize({ width: 800, withoutEnlargement: true }));
    return { src: full.path, small: small.path, w: full.w, h: full.h, sw: small.w };
  }
  const [cw, ch] = CROP[kind];
  const one = await write(`${slot}-${hash}.jpg`, (img) => img.resize(cw, ch, { fit: "cover", position: "attention" }));
  return { src: one.path, small: one.path, w: one.w, h: one.h, sw: one.w };
}

const IMG = {};
for (const slot of Object.keys(IMAGES)) IMG[slot] = await prepareImage(slot, KIND[slot] || "photo");

// ---------- Products page ----------
// content/products.json is a list the client edits in Pages CMS: add, remove and reorder
// products there and the page follows. A product without a photo gets a designed tile.
const PRODUCTS = (readJson("content/products.json").products || []).filter((p) => p && (p.name || "").trim());
const PIMG = [];
for (const [i, p] of PRODUCTS.entries()) {
  PIMG[i] = null;
  if (!(p.image || "").trim()) continue;
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
  try { PIMG[i] = await prepareImage(`product-${i}-${slug}`, "photo", p.image); }
  catch (e) { console.warn(`Products: photo for "${p.name}" skipped (${e.message})`); }
}
if (existsSync(CMS_DIR)) for (const f of readdirSync(CMS_DIR)) if (!made.has(f)) rmSync(join(CMS_DIR, f));

const EQUIPMENT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 3 4 4M19 5l-4.5 4.5M11.5 6.5l6 6M13 8l-7.5 7.5a1.5 1.5 0 0 0 0 2.100l.9.900a1.500 1.500 0 0 0 2.100 0L16 11M5.500 18.500 3 21M9.500 11.500l1.500 1.500M7.500 13.500 9 15"/></svg>';
// Each product's short name for its page address. Two products with the same name get a number added.
const PRODUCT_IDS = [];
for (const [i, p] of PRODUCTS.entries()) {
  const base = p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `product-${i + 1}`;
  let id = base, n = 2;
  while (PRODUCT_IDS.includes(id)) id = `${base}-${n++}`;
  PRODUCT_IDS.push(id);
}
const productId = (p, i) => PRODUCT_IDS[i];
const productKey = (p, i) => `product-${productId(p, i)}`;
const productCard = (lang, p, i, n, cat, tag) => {
  const t = L[lang].products;
  const name = esc(p.name.trim());
  const text = esc(((lang === "no" ? p.text_no : p.text_en) || p.text_en || p.text_no || "").trim());
  const status = t.status[p.status];
  const img = PIMG[i];
  const media = img
    ? `<div class="product-media"><img src="{{root}}${img.small}" srcset="{{root}}${img.small} ${img.sw}w, {{root}}${img.src} ${img.w}w" sizes="(min-width: 760px) 33vw, 100vw" width="${img.w}" height="${img.h}" alt="${name}" loading="lazy" draggable="false"></div>`
    : `<div class="product-media product-media--tile product-media--${cat} v${n % 3}" aria-hidden="true">${cat === "equipment" ? EQUIPMENT_ICON : `<img src="{{root}}assets/logo/microvant-symbol-white.svg" alt="" width="60" height="68" loading="lazy" draggable="false">`}</div>`;
  return `            <article class="product" data-cms="${esc(`Products › ${p.name.trim()}`)}">
              ${media}
              <div class="product-body">
                <${tag}>${name}</${tag}>
                ${text ? `<p>${text}</p>` : ""}
                <div class="product-foot">
                  ${status ? `<span class="status status--light${p.status === "planned" ? " is-next" : ""}">${esc(status)}</span>` : "<span></span>"}
                  <a class="text-link product-link" href="${productKey(p, i)}.html">${esc(t.view)}</a>
                </div>
              </div>
            </article>`;
};
const productCat = (lang, p) => { const cats = Object.keys(L[lang].products.cat); return cats.includes(p.category) ? p.category : cats[0]; };
// One tall product card (Products page, and "other products" on a product's own page).
function plCard(lang, p, i) {
  const t = L[lang].products, no = lang === "no", cat = productCat(lang, p);
  const name = esc(p.name.trim());
  const text = esc(((no ? p.text_no : p.text_en) || p.text_en || p.text_no || "").trim());
  const status = t.status[p.status];
  const facts = [];
  for (const f of Array.isArray(p.facts) ? p.facts : []) {
    const label = ((no ? f.label_no : f.label_en) || f.label_en || f.label_no || "").trim();
    const value = ((no ? f.value_no : f.value_en) || f.value_en || f.value_no || "").trim();
    if (label && value) facts.push([label, value]);
  }
  // Every card has a picture area: the product photo, or the blue MicroVant tile without one.
  const img = PIMG[i];
  const media = img
    ? `<div class="pl-media"><img src="{{root}}${img.small}" srcset="{{root}}${img.small} ${img.sw}w, {{root}}${img.src} ${img.w}w" sizes="(min-width: 760px) 25vw, 100vw" width="${img.w}" height="${img.h}" alt="${name}" loading="lazy" draggable="false"></div>`
    : `<div class="pl-media product-media--tile product-media--${cat} v${i % 3}" aria-hidden="true">${cat === "equipment" ? EQUIPMENT_ICON : `<img src="{{root}}assets/logo/microvant-symbol-white.svg" alt="" width="60" height="68" loading="lazy" draggable="false">`}</div>`;
  return `<article class="pl-card" id="${productId(p, i)}" data-pl-cat="${cat}" data-cms="${esc(`Products › ${p.name.trim()}`)}">
            ${media}
            <span class="pl-tag${p.status === "planned" ? " is-next" : ""}">${esc(status || t.one[cat])}</span>
            <h3>${name}</h3>
            ${text ? `<p>${text}</p>` : ""}
            <div class="pl-foot">
              ${facts.length ? `<dl class="pl-facts">${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
              <a class="pl-link" href="${productKey(p, i)}.html">${esc(t.view)}</a>
            </div>
          </article>`;
}
// The Products page: category buttons on top (shown once two categories have products),
// then one tall card per product. A card turns dark blue when pointed at.
function productsHtml(lang) {
  const t = L[lang].products;
  if (!PRODUCTS.length) return `<p class="lead">${esc(t.empty)}</p>`;
  const no = lang === "no";
  const items = PRODUCTS.map((p, i) => ({ p, i, cat: productCat(lang, p) }));
  const cats = Object.keys(t.cat).filter((c) => items.some((x) => x.cat === c));
  const tabs = cats.length > 1
    ? `<div class="pl-tabs" role="group" aria-label="${esc(t.choose)}">
              <button class="pl-tab" type="button" data-pl-tab="" aria-pressed="true">${esc(t.allTab)}</button>
              ${cats.map((c) => `<button class="pl-tab" type="button" data-pl-tab="${c}" aria-pressed="false">${esc(t.cat[c])}</button>`).join("\n              ")}
            </div>`
    : "";
  const cards = items.map(({ p, i }) => plCard(lang, p, i)).join("\n            ");
  return `<div class="pl" data-pl>
            ${tabs}
            <div class="pl-grid">
            ${cards}
            </div>
          </div>`;
}
// A small product card: little picture, name and status. Used under "Other products".
function miniCard(lang, p, i) {
  const t = L[lang].products, cat = productCat(lang, p);
  const name = esc(p.name.trim());
  const status = t.status[p.status];
  const img = PIMG[i];
  const media = img
    ? `<span class="pm-media"><img src="{{root}}${img.small}" width="${img.sw}" height="${Math.round(img.h * img.sw / img.w)}" alt="" loading="lazy" draggable="false"></span>`
    : `<span class="pm-media product-media--tile product-media--${cat} v${i % 3}" aria-hidden="true">${cat === "equipment" ? EQUIPMENT_ICON : `<img src="{{root}}assets/logo/microvant-symbol-white.svg" alt="" width="60" height="68" loading="lazy" draggable="false">`}</span>`;
  return `<a class="pm-card" href="${productKey(p, i)}.html">
              ${media}
              <span class="pm-text"><strong>${name}</strong><span>${esc(status || t.one[cat])}</span></span>
            </a>`;
}
// A product's own page: picture and facts side by side, the longer text if there is one,
// then the other products.
function productPage(lang, p, i) {
  const t = L[lang].products, no = lang === "no", cat = productCat(lang, p);
  const name = esc(p.name.trim());
  const text = ((no ? p.text_no : p.text_en) || p.text_en || p.text_no || "").trim();
  const more = ((no ? p.more_no : p.more_en) || p.more_en || p.more_no || "").trim();
  const status = t.status[p.status];
  const facts = [[t.type, t.one[cat]]];
  if (status) facts.push([t.statusLabel, status]);
  for (const f of Array.isArray(p.facts) ? p.facts : []) {
    const label = ((no ? f.label_no : f.label_en) || f.label_en || f.label_no || "").trim();
    const value = ((no ? f.value_no : f.value_en) || f.value_en || f.value_no || "").trim();
    if (label && value) facts.push([label, value]);
  }
  const img = PIMG[i];
  const media = img
    ? `<div class="pd-media"><img src="{{root}}${img.src}" srcset="{{root}}${img.small} ${img.sw}w, {{root}}${img.src} ${img.w}w" sizes="(min-width: 900px) 45vw, 100vw" width="${img.w}" height="${img.h}" alt="${name}" draggable="false"></div>`
    : `<div class="pd-media product-media--tile product-media--${cat} v${i % 3}" aria-hidden="true">${cat === "equipment" ? EQUIPMENT_ICON : `<img src="{{root}}assets/logo/microvant-symbol-white.svg" alt="" width="60" height="68" draggable="false">`}</div>`;
  const others = PRODUCTS.map((q, k) => [q, k]).filter(([, k]) => k !== i);
  const cms = esc(`Products › ${p.name.trim()}`);
  const body = `<section class="pd-top" aria-labelledby="page-title">
      <div class="container pd-head">
        <nav class="breadcrumb" aria-label="Breadcrumb"><ol><li><a href="index.html">${esc(L[lang].home)}</a></li><li><a href="products.html">${esc(L[lang].nav.products)}</a></li><li aria-current="page">${name}</li></ol></nav>
        <h1 id="page-title">${name}</h1>
        ${text ? `<p class="lead">${esc(text)}</p>` : ""}
      </div>
    </section>

    <div class="flow">
      <section class="section" aria-labelledby="facts-title">
        <div class="container pd" data-cms="${cms}">
          ${media}
          <div class="pd-info">
            <span class="label">${esc(t.cat[cat])}</span>
            <h2 id="facts-title">${esc(t.facts)}</h2>
            <dl class="pd-facts">
              ${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("\n              ")}
            </dl>
            ${more ? `<h3 class="pd-more-title">${esc(t.about)}</h3>
            <div class="pd-more">${more.split(/\n\s*\n/).map((x) => `<p>${esc(x.trim())}</p>`).join("")}</div>` : ""}
            <div class="btn-row">
              <a class="btn btn--ocean" href="contact.html?product=${encodeURIComponent(p.name.trim())}">${esc(t.ask)}</a>
              <a class="text-link" href="technology.html">{{how}}</a>
            </div>
          </div>
        </div>
      </section>
${others.length ? `
      <section class="section section--tight" aria-labelledby="others-title">
        <div class="container">
          <div class="section-head">
            <div><h2 id="others-title">${esc(t.others)}</h2></div>
            <a class="text-link" href="products.html">${esc(t.all)}</a>
          </div>
          <div class="pm-grid">
            ${others.map(([q, k]) => miniCard(lang, q, k)).join("\n            ")}
          </div>
        </div>
      </section>` : ""}
    </div>`;
  const meta = { nav: "products", title: `${p.name.trim()}: ${t.titleTail}`, description: text || `${p.name.trim()}. ${t.titleTail}` };
  return { meta, body };
}
// The home page: every product in one row that scrolls sideways (swipe, drag or arrows).
function productsRail(lang) {
  const t = L[lang].products;
  if (!PRODUCTS.length) return `<p class="lead">${esc(t.empty)}</p>`;
  const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
  return `<div class="rail-wrap" data-rail>
          <div class="rail" tabindex="0" role="group" aria-label="${esc(L[lang].nav.products)}">
${PRODUCTS.map((p, i) => productCard(lang, p, i, i, productCat(lang, p), "h3")).join("\n")}
          </div>
          <div class="rail-foot">
            <div class="rail-btns">
              <button class="rail-btn" type="button" data-rail-prev aria-label="${esc(t.prev)}">${arrow("M19 12H5m6-6-6 6 6 6")}</button>
              <button class="rail-btn" type="button" data-rail-next aria-label="${esc(t.next)}">${arrow("M5 12h14m-6-6 6 6-6 6")}</button>
            </div>
            <a class="text-link" href="technology.html">{{t.mv.link1}}</a>
          </div>
        </div>`;
}


// {{img.slot.field}}: src, small, w, h, sw (width of the small copy) or alt.
const imgValue = (lang, slot, field) => {
  if (!IMG[slot]) throw new Error(`Template uses {{img.${slot}.${field}}}, but content/images.json has no image for it`);
  return field === "alt" ? esc(IMAGES[slot][`alt_${lang}`] || "") : String(IMG[slot][field]);
};
// {{portrait.slot.founder|about}}: the founder photo, or their initials when there is no photo.
const portrait = (lang, slot, variant) => {
  const p = IMG[slot], ini = esc(IMAGES[slot].initials || "");
  const img = p && `<img src="{{root}}${p.src}" alt="${esc(IMAGES[slot][`alt_${lang}`] || "")}" width="${p.w}" height="${p.h}" loading="lazy">`;
  const where = cmsAttr(`images/${slot}/image`).replace(/ › Image"$/, '"');
  if (variant === "founder") return p ? `<span class="founder-photo"${where}>${img}</span>` : `<span class="founder-photo founder-photo--initials" aria-hidden="true"${where}>${ini}</span>`;
  return p ? `<div class="portrait"${where}>${img}</div>` : `<div class="portrait" aria-hidden="true"${where}>${ini}</div>`;
};

// ---------- "Vis meg hvor" (?vis-felter) ----------
// Every editable text and image gets data-cms="where it is edited in Pages CMS", read
// from the labels in .pages.yml. main.js shows these when the page is opened with
// ?vis-felter. The attribute changes nothing else on the page.
function cmsLabels() {
  const map = {}, stack = [];
  for (const line of readFileSync(join(ROOT, ".pages.yml"), "utf8").split("\n")) {
    const indent = line.search(/\S/);
    const item = line.match(/^\s*- name: ([\w-]+)\s*$/);
    const inline = line.match(/^\s*- \{ name: ([\w-]+), label: "((?:[^"\\]|\\.)*)"/);
    if (item || inline) {
      while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
      if (item) { stack.push({ indent, name: item[1] }); continue; }
    }
    const label = line.match(/^\s*label: "((?:[^"\\]|\\.)*)"/);
    if (label && stack.length) stack[stack.length - 1].label = JSON.parse(`"${label[1]}"`);
    const path = line.match(/^\s*path: (content\/[\w/.-]+\.json)/);
    if (path && stack.length) stack[stack.length - 1].path = path[1];
    if (inline) {
      const at = stack.findIndex((f) => f.path);
      if (at < 0) continue;
      const file = stack[at], parts = stack.slice(0, at + 1).concat(stack.slice(at + 1)).map((f) => f.label || f.name);
      const key = file.path.replace(/^content\//, "").replace(/\.json$/, "") + "/" + stack.slice(at + 1).map((f) => f.name).concat(inline[1]).join("/");
      map[key] = parts.concat(JSON.parse(`"${inline[2]}"`)).join(" › ");
    }
  }
  return map;
}
const CMS = cmsLabels();
const cmsAttr = (key) => (CMS[key] ? ` data-cms="${esc(CMS[key])}"` : "");

// Adds data-cms to the element that holds each {{t.section.field}} (an <option>'s goes on
// its <select>), and to every image slot's <img>.
function markEditable(template, lang, key) {
  const tokens = template.match(/<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|\{\{t\.[\w-]+\.[\w-]+\}\}|[^<{]+|[<{]/g) || [];
  const stack = [], labels = new Map();
  const VOID = /^(img|br|input|source|meta|link|hr|wbr)$/;
  const add = (i, label) => { if (!label) return; const l = labels.get(i) || []; if (!l.includes(label)) l.push(label); labels.set(i, l); };
  tokens.forEach((tok, i) => {
    if (tok.startsWith("<!--")) return;
    if (tok.startsWith("</")) {
      const name = tok.slice(2, -1).trim().toLowerCase();
      while (stack.length) if (stack.pop().name === name) break;
      return;
    }
    if (tok[0] === "<" && tok.length > 1) {
      const name = tok.match(/^<([a-zA-Z0-9]+)/)[1].toLowerCase();
      const slot = tok.match(/\{\{img\.(\w+)\./);
      if (name === "img" && slot) add(i, CMS[`images/${slot[1]}/image`] && CMS[`images/${slot[1]}/image`].replace(/ › Image$/, ""));
      if (!VOID.test(name) && !tok.endsWith("/>")) stack.push({ name, i });
      return;
    }
    const t = tok.match(/^\{\{t\.([\w-]+)\.([\w-]+)\}\}$/);
    if (t && stack.length) {
      let host = stack[stack.length - 1];
      if (host.name === "option" && stack.length > 1) host = stack[stack.length - 2];
      add(host.i, CMS[`${lang}/${key}/${t[1]}/${t[2]}`]);
    }
  });
  // Several fields in one element: "Page › Section › field A, field B" when they share a section.
  const joinLabels = (l) => {
    const head = (x) => x.slice(0, x.lastIndexOf(" › "));
    return l.every((x) => head(x) === head(l[0])) ? `${head(l[0])} › ${l.map((x) => x.slice(head(x).length + 3)).join(", ")}` : l.join("  ·  ");
  };
  for (const [i, l] of labels) tokens[i] = tokens[i].replace(/\s*\/?>$/, (end) => ` data-cms="${esc(joinLabels(l))}"${end}`);
  return tokens.join("");
}

const sitemap = [];
for (const lang of ["en", "no"]) {
  const dir = join(ROOT, "src", "pages", lang);
  const files = readdirSync(dir).filter((f) => f.endsWith(".html"));
  for (const f of files) {
    const key = f.replace(/\.html$/, "");
    if (!PAGES.includes(key)) throw new Error(`Unknown page ${lang}/${f}`);
    const { meta, body: template } = parse(readFileSync(join(dir, f), "utf8"));
    const text = readJson(`content/${lang}/${key}.json`);
    Object.assign(meta, text.seo);
    if (!meta.title || !meta.description) throw new Error(`content/${lang}/${key}.json needs a page title and description`);
    // {{t.section.field}} in the page template is filled with that text from the content file.
    const body = markEditable(template, lang, key)
      .replace("{{products}}", () => productsHtml(lang))
      .replace("{{products-rail}}", () => productsRail(lang))
      .replace(/\{\{img\.(\w+)\.(\w+)\}\}/g, (_, slot, field) => imgValue(lang, slot, field))
      .replace(/\{\{portrait\.(\w+)\.(\w+)\}\}/g, (_, slot, variant) => portrait(lang, slot, variant))
      .replace(/\{\{t\.([\w-]+)\.([\w-]+)\}\}/g, (_, s, k) => {
      const v = text[s]?.[k];
      // A field emptied in Pages CMS is dropped from the file: show nothing there instead of failing the build.
      if (typeof v !== "string") { console.warn(`note: content/${lang}/${key}.json has no ${s}.${k}; left empty`); return ""; }
      return v.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }).replace(/\n?[ \t]*<p\b[^>]*>\s*<\/p>/g, ""); // drop paragraphs left empty
    const outDir = join(OUT, L[lang].dir);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, pageFile(key)), layout(lang, key, meta, body));
    if (key !== "privacy" && key !== "404") sitemap.push({ lang, key });
    console.log(`built ${L[lang].dir}${pageFile(key)}`);
  }
  // One page per product. Old ones are removed first, so a deleted product leaves no page behind.
  const outDir = join(OUT, L[lang].dir);
  for (const f of readdirSync(outDir)) if (/^product-.*\.html$/.test(f)) rmSync(join(outDir, f));
  const how = readJson(`content/${lang}/index.json`).mv.link1;
  for (const [i, p] of PRODUCTS.entries()) {
    const key = productKey(p, i);
    const { meta, body } = productPage(lang, p, i);
    const html = body.replace("{{how}}", () => esc(how)).replace(/\{\{img\.(\w+)\.(\w+)\}\}/g, (_, slot, field) => imgValue(lang, slot, field));
    writeFileSync(join(outDir, pageFile(key)), layout(lang, key, meta, html));
    sitemap.push({ lang, key });
  }
  console.log(`built ${PRODUCTS.length} product pages in ${L[lang].dir || "/"}`);
}

const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemap.map(({ lang, key }) => `  <url>
    <loc>${pageUrl(lang, key)}</loc>
    <lastmod>${today}</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${pageUrl("en", key)}"/>
    <xhtml:link rel="alternate" hreflang="nb" href="${pageUrl("no", key)}"/>
  </url>`).join("\n")}
</urlset>
`);
writeFileSync(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(join(OUT, "site.webmanifest"), JSON.stringify({
  name: "AquaVant", short_name: "AquaVant", start_url: "/", display: "browser",
  background_color: "#001A33", theme_color: "#001A33",
  icons: [{ src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
}, null, 2) + "\n");
console.log("built sitemap.xml, robots.txt, site.webmanifest");
