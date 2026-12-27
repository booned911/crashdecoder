// DecodeMyCrash static site builder — no dependencies.
// Usage: node build.js   → outputs the site into ./dist
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const cfg = { reviewPrice: "$10", reviewTime: "48 hours", ...JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8")) };

// ---------- load fixes ----------
const fixes = [];
for (const file of fs.readdirSync(path.join(ROOT, "fixes")).filter(f => f.endsWith(".json"))) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "fixes", file), "utf8"));
  for (const fix of Array.isArray(data) ? data : [data]) {
    for (const key of ["slug", "title", "summary", "steps"]) {
      if (!fix[key]) throw new Error(`${file}: fix "${fix.slug || "?"}" is missing "${key}"`);
    }
    if (fixes.some(f => f.slug === fix.slug)) throw new Error(`Duplicate slug: ${fix.slug}`);
    fixes.push({ games: [], errorCodes: [], patterns: [], related: [], side: "client", ...fix });
  }
}
fixes.sort((a, b) => a.title.localeCompare(b.title));
const bySlug = Object.fromEntries(fixes.map(f => [f.slug, f]));

// Version tag added to script, style and data links (app.js?v=...). It changes
// whenever those files change, so browsers fetch the new copy instead of using
// one cached from an earlier visit.
const VER = require("crypto").createHash("sha1")
  .update(["styles.css", "extra.css", "design.css", "app.js", "codes.json"].map(f => fs.readFileSync(path.join(ROOT, "src", f), "utf8")).join("\n"))
  .update(JSON.stringify(fixes))
  .digest("hex").slice(0, 10);

// ---------- helpers ----------
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sideBadge = side => side === "server"
  ? `<span class="badge badge-server">Server-side — not your PC</span>`
  : `<span class="badge badge-client">Fixable on your PC</span>`;

function layout({ title, description, canonical, body, jsonld = "", depth = 0, root = "", noindex = false }) {
  // root: "/" makes every link start from the site root. The 404 page needs this
  // because it can be shown at any address depth (for example /a/b/c/).
  const up = root || (depth ? "../".repeat(depth) : "./");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? `<meta name="robots" content="noindex">` : `<link rel="canonical" href="${esc(canonical)}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(cfg.name)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(cfg.url)}/og-image.png?v=${VER}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#070a11">
<link rel="icon" href="${up}icon.svg?v=${VER}" type="image/svg+xml">
<link rel="icon" href="${up}favicon.ico?v=${VER}" sizes="any">
<link rel="icon" href="${up}icon-192.png?v=${VER}" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${up}apple-touch-icon.png?v=${VER}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}styles.css?v=${VER}">
<link rel="stylesheet" href="${up}extra.css?v=${VER}">
<link rel="stylesheet" href="${up}design.css?v=${VER}">
${jsonld}
</head>
<body>
<header class="site-header">
  <div class="header-inner">
    <a class="logo" href="${up}" aria-label="${esc(cfg.name)} home">
      <img src="${up}logo-mark.png" alt="" width="36" height="36">
      <span class="logo-word">Decode<span>My</span>Crash</span>
    </a>
    <nav aria-label="Primary">
      <a href="${up}fixes/">All fixes</a>
      <a href="${up}#get-review" class="nav-cta">Get help</a>
    </nav>
  </div>
</header>
<main>${body}</main>
<footer class="site-footer">
  <div class="footer-inner">
    <div class="maker">
      <img src="${up}boone-mark.png" alt="Boone Development logo" width="44" height="44" loading="lazy">
      <div>
        <p class="maker-title">${esc(cfg.name)} <span>by <a href="https://boonedev.com" rel="noopener">Boone Development</a></span></p>
        <p class="maker-desc">${esc(cfg.authorBlurb)}</p>
      </div>
    </div>
    <p class="fine"><a href="${up}disclaimer/">Disclaimer &amp; terms</a> · <a href="${up}privacy/">Privacy &amp; refund policy</a> · © 2026 Boone Development. Use these fixes at your own risk. Not affiliated with Microsoft, NVIDIA, AMD, or Intel. AI suggestions are automated and not tested. Fixes marked "Standard fix" follow published steps and were not reproduced on our own PC. Some links are affiliate links; they cost you nothing extra. As an Amazon Associate, I earn from qualifying purchases.</p>
  </div>
</footer>
</body>
</html>`;
}

// The "Get a personal review" form, written straight into the home page so
// the "Get help" and "Skip ahead" links always land on a visible form, even
// before app.js loads. Keep this markup the same as reviewForm("", true) in
// src/app.js; app.js handles sending and payment exactly as before.
function directReviewForm() {
  if (!cfg.web3formsKey || !cfg.reviewUrl) return "";
  return `<div class="nomatch-send direct-review" id="review-panel">
      <h4>Get a personal review</h4>
      <p>For ${esc(cfg.reviewPrice)}, Boone Development will research your error and email you a fix within ${esc(cfg.reviewTime)}. If I can't find one, you get a full refund.</p>
      <p class="send-privacy">Only what's in the box below and your email are sent. Personal details we could spot are already removed; check for anything else you'd rather not share.</p>
      <form id="send-error" class="decoder nomatch-form" autocomplete="off">
        <label for="send-text" class="sr-only">Error to send</label>
        <textarea id="send-text" rows="6" maxlength="5000" placeholder="Paste your error message, blue screen code or crash log here. Add a line about what you were doing when it happened."></textarea>
        <label for="send-email" class="sr-only">Your email</label>
        <input id="send-email" type="email" placeholder="Your email (where I'll send the fix)" maxlength="200" required autocomplete="email">
        <input type="checkbox" id="send-botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="decoder-actions">
          <button class="btn" type="submit" id="send-btn">Get a personal review · ${esc(cfg.reviewPrice)}</button>
        </div>
        <p class="send-status" id="send-status" role="status"></p>
        <div id="pay-step"></div>
      </form>
    </div>`;
}

function reviewCard(id = "", depth = 0) {
  const up = depth ? "../".repeat(depth) : "./";
  return `<section class="book-card"${id ? ` id="${id}"` : ""}>
  <div class="book-copy">
    <p class="eyebrow">Personal Review</p>
    <h2>Still stuck?</h2>
    <p>Paste your error in the box at the top and click <strong>Decode my crash</strong>. If no fix comes up, try <strong>AI suggestions</strong>. If that doesn't solve it either, get a ${esc(cfg.reviewPrice)} personal review from Boone Development, answered by email within ${esc(cfg.reviewTime)}. No fix, full refund.</p>
  </div>
  <div class="book-actions">
    <a class="btn" href="${up}#decoder">Decode my crash</a>
    <a class="skip-link" href="${up}#get-review">Skip ahead: get a personal review now</a>
  </div>
</section>${depth === 0 ? `\n<div id="get-review">${directReviewForm()}</div>` : ""}`;
}

// Group each fix under its Windows/PC troubleshooting category.
const CAT_KEYS = {
  "blue screens": "bsod",
  "drivers & gpu": "drivers",
  "windows & updates": "windows",
  "network & audio": "network"
};
const catKeys = f => [...new Set(f.games.map(g => CAT_KEYS[g.toLowerCase()]).filter(Boolean))];
const CAT_TILES = [
  { key: "bsod", name: "Blue Screens" },
  { key: "drivers", name: "Drivers & GPU" },
  { key: "windows", name: "Windows & Updates" },
  { key: "network", name: "Network & Audio" }
];
const countFor = key => fixes.filter(f => catKeys(f).includes(key)).length;

const fixCard = (f, depth) => `<a class="fix-card" data-games="${catKeys(f).join(" ")}" href="${"../".repeat(depth)}fix/${f.slug}/">
  <span class="fix-games">${esc(f.games.join(" · "))}</span>
  <h3>${esc(f.title)}</h3>
  <p>${esc(f.summary)}</p>
  <div class="fix-card-foot">${sideBadge(f.side)}<span class="fix-arrow" aria-hidden="true">→</span></div>
</a>`;

function write(rel, content) {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}

// ---------- build ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ["styles.css", "extra.css", "design.css", "app.js", "codes.json", "logo.svg", "icon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "logo-mark.png", "og-image.png", "boone-mark.png"]) {
  fs.copyFileSync(path.join(ROOT, "src", f), path.join(OUT, f));
}

fs.mkdirSync(path.join(OUT, "fonts"), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, "src", "fonts"))) {
  fs.copyFileSync(path.join(ROOT, "src", "fonts", f), path.join(OUT, "fonts", f));
}

// search index used by the paste-box matcher
write("fixes.json", JSON.stringify(fixes.map(f => ({
  slug: f.slug, title: f.title, games: f.games, errorCodes: f.errorCodes,
  patterns: f.patterns, summary: f.summary, side: f.side
}))));

// home
write("index.html", layout({
  title: `${cfg.name} — ${cfg.tagline}`,
  description: "Free fixes for Windows, app, and PC hardware crashes. Paste a blue screen code, error message or crash log and get plain-English steps to fix it.",
  canonical: cfg.url + "/",
  body: `
<section class="hero">
  <p class="hero-pill"><span class="pill-dot" aria-hidden="true"></span>Free diagnostic tool · ${fixes.length} tested fixes</p>
  <h1><span>Paste the crash.</span> <span class="h1-accent">Get a plain-English fix.</span></h1>
  <p class="lede">Instant fixes for Windows, app, and PC hardware issues — blue screens, missing DLLs, display driver resets, failed updates, Wi-Fi drops, and audio problems. Nothing to download.</p>
  <div class="trace" aria-hidden="true">
    <svg viewBox="0 0 960 76" preserveAspectRatio="none">
      <path class="t-crash" pathLength="1" d="M0 46 H300 L318 46 L334 14 L356 66 L376 8 L398 58 L414 34 L430 46 H470"/>
      <path class="t-glow" pathLength="1" d="M470 46 L498 62 L560 18 H960"/>
      <path class="t-fixed" pathLength="1" d="M470 46 L498 62 L560 18 H960"/>
      <path class="t-core" pathLength="1" d="M470 46 L498 62 L560 18 H960"/>
      <path class="t-spark" pathLength="1" d="M0 46 H300 L318 46 L334 14 L356 66 L376 8 L398 58 L414 34 L430 46 H470 L498 62 L560 18 H960"/>
    </svg>
  </div>
  <form id="decoder" class="decoder" autocomplete="off">
    <div class="decoder-bar">
      <span class="bar-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="bar-title">crash-decoder · local matcher</span>
      <span class="bar-badge">Runs in your browser</span>
    </div>
    <label for="log" class="sr-only">Crash log or error message</label>
    <textarea id="log" rows="7" placeholder="Paste your error message, blue screen code or crash log here…&#10;&#10;Examples: 0x0000007E · VCRUNTIME140.dll was not found · 0xc0000005 · VIDEO_TDR_FAILURE"></textarea>
    <div class="decoder-actions">
      <button class="btn" type="submit">Decode my crash</button>
      <button class="btn btn-ghost" type="button" id="clear">Clear</button>
    </div>
  </form>
  <div id="results" aria-live="polite"></div>
  <ul class="facts">
    <li><span class="fact-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span><span><strong>${fixes.length} fixes, tested on a real PC.</strong> No guessing, no copy-paste from forums.</span></li>
    <li><span class="fact-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg></span><span><strong>Your log stays in your browser</strong> unless you choose to send it.</span></li>
    <li><span class="fact-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 018-8 8 8 0 017.3 4.7M20 12a8 8 0 01-8 8 8 8 0 01-7.3-4.7"/><path d="M19.5 4v4.5H15M4.5 20v-4.5H9"/></svg></span><span><strong>Can't find it? Personal review for ${esc(cfg.reviewPrice)}.</strong> Full refund if no fix is found.</span></li>
  </ul>
</section>
<section class="section" id="categories">
  <div class="section-head">
    <div>
      <p class="eyebrow">Categories</p>
      <h2>Browse by category</h2>
    </div>
  </div>
  <div class="games">${CAT_TILES.map(g => `<a class="game-tile t-${g.key}" href="fixes/#${g.key}"><strong>${esc(g.name)}</strong><span>${countFor(g.key)} fixes</span></a>`).join("")}</div>
</section>
<section class="section">
  <div class="section-head">
    <div>
      <p class="eyebrow">Library</p>
      <h2>Common fixes</h2>
    </div>
    <a class="section-link" href="fixes/">Browse all ${fixes.length} fixes →</a>
  </div>
  <div class="grid">${fixes.slice(0, 6).map(f => fixCard(f, 0)).join("")}</div>
</section>
${reviewCard("review")}
<script>window.FORM_KEY=${JSON.stringify(cfg.web3formsKey || "")};window.REVIEW_URL=${JSON.stringify(cfg.reviewUrl || "")};window.REVIEW_PRICE=${JSON.stringify(cfg.reviewPrice || "")};window.REVIEW_TIME=${JSON.stringify(cfg.reviewTime || "")};window.ASSET_V=${JSON.stringify(VER)};</script>
<script src="app.js?v=${VER}"></script>`
}));

// all fixes
write("fixes/index.html", layout({
  title: `All crash fixes — ${cfg.name}`,
  description: `Every crash fix on ${cfg.name}, grouped by category.`,
  canonical: cfg.url + "/fixes/",
  depth: 1,
  body: `<section class="section">
  <p class="eyebrow">Fix Library</p>
  <h1 class="page-title">All crash fixes</h1>
  <nav class="filters" aria-label="Filter fixes by category">
    <a class="chip" href="#all" data-filter="all">All ${fixes.length}</a>${CAT_TILES.map(g => `<a class="chip" href="#${g.key}" data-filter="${g.key}">${esc(g.name)} ${countFor(g.key)}</a>`).join("")}
  </nav>
  <div class="grid" id="fix-grid">${fixes.map(f => fixCard(f, 1)).join("")}</div></section>${reviewCard("", 1)}
<script>
(function () {
  var chips = document.querySelectorAll(".chip"), cards = document.querySelectorAll("#fix-grid .fix-card");
  function apply() {
    var key = (location.hash || "#all").slice(1);
    if (!document.querySelector('.chip[data-filter="' + key + '"]')) key = "all";
    chips.forEach(function (c) { c.setAttribute("aria-current", c.dataset.filter === key ? "true" : "false"); });
    cards.forEach(function (c) { c.hidden = key !== "all" && (" " + c.dataset.games + " ").indexOf(" " + key + " ") === -1; });
  }
  window.addEventListener("hashchange", apply);
  apply();
})();
</script>`
}));

// one page per fix
for (const f of fixes) {
  const related = f.related.map(s => bySlug[s]).filter(Boolean);
  const jsonld = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org", "@type": "HowTo", name: f.title, description: f.summary,
    step: f.steps.map((t, i) => ({ "@type": "HowToStep", position: i + 1, text: t }))
  }).replace(/</g, "\\u003c")}</script>`;

  write(`fix/${f.slug}/index.html`, layout({
    title: `${f.title} — Fix | ${cfg.name}`,
    description: f.summary,
    canonical: `${cfg.url}/fix/${f.slug}/`,
    depth: 2,
    jsonld,
    body: `
<article class="fix">
  <p class="crumbs"><a href="../../fixes/">All fixes</a> / ${esc(f.games.join(", "))}</p>
  <h1>${esc(f.title)}</h1>
  ${sideBadge(f.side)}
  ${f.errorCodes.length ? `<p class="codes">${f.errorCodes.map(c => `<code>${esc(c)}</code>`).join(" ")}</p>` : ""}
  <p class="lede">${esc(f.summary)}</p>
  ${f.cause ? `<h2>Why it happens</h2><p>${esc(f.cause)}</p>` : ""}
  <h2>How to fix it</h2>
  ${f.basis === "standard" ? `<p class="note"><strong>Standard fix.</strong> These are the commonly published steps for this problem, checked against the sources listed on this page. We haven't reproduced this exact error on our own PC.</p>` : ""}
  <ol class="steps">${f.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
  <p class="note risk">Back up anything important before you start. You follow these steps at your own risk. <a href="../../disclaimer/">Read the disclaimer</a>.</p>
  ${Array.isArray(f.links) && f.links.length ? `<h2>Tools and downloads</h2><ul class="tool-links">${f.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.text)}</a>${l.note ? `<span>${esc(l.note)}</span>` : ""}</li>`).join("")}</ul>` : ""}
  ${f.ifStillBroken ? `<h2>Still broken?</h2><p>${esc(f.ifStillBroken)}</p>` : ""}
  ${f.affiliate ? `<aside class="affiliate"><p>${esc(f.affiliate.text)}</p><a href="${esc(f.affiliate.url)}" target="_blank" rel="sponsored noopener">See options on Amazon →</a><p class="aff-note">Affiliate link: I may earn a small commission at no extra cost to you.</p></aside>` : ""}
  ${related.length ? `<h2>Related fixes</h2><div class="grid">${related.map(r => fixCard(r, 2)).join("")}</div>` : ""}
</article>
${reviewCard("", 2)}`
  }));
}

write("disclaimer/index.html", layout({
  title: `Disclaimer and terms of use | ${cfg.name}`,
  description: "Terms of use and disclaimer for DecodeMyCrash: how to use the fixes safely, and what we can and can't promise.",
  canonical: `${cfg.url}/disclaimer/`,
  depth: 1,
  body: `
<article class="fix">
  <p class="eyebrow">Legal</p>
  <h1>Disclaimer and terms of use</h1>
  <p class="lede">The short version: the fixes here are general help, not a guarantee. Back up your files and use them at your own risk.</p>
  <p class="note"><em>Last updated: December 2026.</em> This site, ${esc(cfg.name)}, is run by Doug Boone of Boone Development ("Boone Development", "we", "us"). By using the site you agree to these terms. If you don't agree, please don't use the site.</p>

  <h2>1. General information only</h2>
  <p>The fixes, explanations and error decoder on this site are published in good faith for general information. They are not professional IT, engineering, legal or financial advice, and they are not a substitute for a qualified technician who can look at your PC in person. Every computer, Windows build, driver setup and hardware configuration is different, so a step that works for one person may not work for you.</p>

  <h2>2. You use the fixes at your own risk</h2>
  <p>Many fixes ask you to change settings, run system commands, install or remove drivers, edit configuration files, change BIOS settings or reinstall software. Doing these things carries risk, including loss of data, loss of files or settings, account problems, voided warranties, and a PC or application that won't start. You are responsible for deciding whether a step is right for you.</p>
  <p>Before you start, back up anything you can't afford to lose. Stop if a step doesn't match what you see on screen. If you aren't comfortable with a step, ask a qualified technician. Do not follow a fix if you believe it could damage your hardware.</p>

  <h2>3. "Standard fix" labels and tested fixes</h2>
  <p>Fixes marked "Standard fix" follow commonly published steps and the sources listed on the page. We have not reproduced that exact error on our own PC. Other fixes were tested on a real PC, but that doesn't mean they will work on yours. We don't promise that any fix will resolve your problem.</p>

  <h2>4. AI suggestions</h2>
  <p>The AI helper produces automated suggestions. They have not been tested or reviewed by a person, and they can be wrong. Treat them as ideas to check, not instructions to follow blindly.</p>

  <h2>5. No warranty</h2>
  <p>To the fullest extent permitted by law, this site and everything on it are provided "as is" and "as available", without warranties of any kind, express or implied, including any warranty of accuracy, completeness, reliability, availability, fitness for a particular purpose or non-infringement. Software, operating systems and websites change often, and information here may be out of date.</p>

  <h2>6. Limit of liability</h2>
  <p>To the fullest extent permitted by law, Boone Development and its owner, contributors and affiliates will not be liable for any loss or damage of any kind that comes from using, or being unable to use, this site or its fixes. That includes direct, indirect, incidental, consequential or special loss, loss of data, files, profits or account access, and damage to any computer, device or software, even if we were told it was possible. Where the law doesn't allow a particular exclusion, our liability is limited to the smallest amount the law allows, and for paid reviews it will not exceed the amount you paid for that review. Nothing in these terms limits any right you have that the law doesn't allow to be limited.</p>

  <h2>7. Paid reviews</h2>
  <p>A paid review is a personal look at the details you send. We will answer by email within the time shown on the site and, as stated on the site, refund you if we can't find a fix. A review is the same kind of general help as the rest of the site. It does not guarantee a result and the limits above still apply. Payments are handled by Stripe, and we don't see or store your card details. Refund details are in our <a href="../privacy/#refunds">Privacy and refund policy</a>.</p>

  <h2>8. What you send us</h2>
  <p>The paste-box decoder compares your error text to our fixes in your browser. If you use AI suggestions, the text you pasted is sent to our AI service to produce a reply. If you request a review, what you enter is sent to us through a form service. Please don't paste passwords, payment details, personal data or anything private into the site. We use Cloudflare's analytics to count visits. We use what you send only to answer your request and to improve the site, and we don't sell it. By sending us information you confirm you're allowed to share it. The full details are in our <a href="../privacy/">Privacy and refund policy</a>.</p>

  <h2>9. Other companies, links and affiliate disclosure</h2>
  <p>${esc(cfg.name)} is an independent site. We are not affiliated with, endorsed by or sponsored by Microsoft, NVIDIA, AMD, Intel, or any other company named here. All product names and trademarks belong to their owners and are used only to say what a fix is about.</p>
  <p>Links to other sites and downloads are for convenience. We don't control them and can't promise they are accurate or safe, so use your own judgment and download software only from the official source. Some links are affiliate links. If you buy through one we may earn a commission at no extra cost to you. As an Amazon Associate we earn from qualifying purchases.</p>

  <h2>10. Our content</h2>
  <p>The text, design and code on this site belong to Boone Development unless stated otherwise. You may link to us and share short excerpts with a link back. Please don't copy whole pages or the fix library without asking.</p>

  <h2>11. Changes</h2>
  <p>We may change the site, the fixes and these terms at any time. The date at the top shows the last update, and continuing to use the site means you accept the current version.</p>

  <h2>12. Contact</h2>
  <p>Questions about these terms? Email <a href="mailto:doug@boonedev.com">doug@boonedev.com</a>.</p>
</article>`
}));

write("privacy/index.html", layout({
  title: `Privacy and refund policy | ${cfg.name}`,
  description: "What DecodeMyCrash collects, where it goes, how long it's kept, and how the $10 review refund works.",
  canonical: `${cfg.url}/privacy/`,
  depth: 1,
  body: `
<article class="fix">
  <p class="eyebrow">Legal</p>
  <h1>Privacy and refund policy</h1>
  <p class="lede">The short version: you can use the fixes and the decoder without giving us anything. If you send us an error or pay for a review, we use it to help you, and we don't sell it.</p>
  <p class="note"><em>Last updated: December 2026.</em> ${esc(cfg.name)} is run by Doug Boone of Boone Development ("Boone Development", "we", "us"). This page covers privacy and refunds. Our <a href="../disclaimer/">disclaimer and terms of use</a> cover everything else.</p>

  <h2>1. If you only browse and paste</h2>
  <p>Reading fix pages and using the paste-box decoder needs no account and no personal details. The decoder matches your pasted text against our fixes inside your own browser, so that text stays on your device unless you choose to use AI suggestions or request a review. Before text leaves your browser, we remove common personal details such as your Windows username in file paths, email addresses, IP addresses and PC names. This cleanup is automatic and isn't perfect, so please check what you paste.</p>
  <p>We don't ask you to sign up, and we don't run ads or advertising trackers on this site.</p>

  <h2>2. Visit counts</h2>
  <p>We use Cloudflare Web Analytics, which counts visits, pages viewed, countries and where visitors came from. It is built to count visits without tracking you across websites, and it doesn't use advertising cookies. The site is hosted on Cloudflare, which also keeps ordinary server logs to run and protect the service. Google Search Console shows us how the site appears in Google search; it doesn't put anything on your device from this site.</p>

  <h2>3. AI suggestions</h2>
  <p>If you press the AI suggestions button, your pasted text (after the cleanup above, and cut to a maximum length) is sent to our server function, which asks Cloudflare's Workers AI service to write a reply. We don't save what you pasted. To keep repeat questions fast and cheap, the AI's reply is cached for up to 7 days under a scrambled code made from the question, and then it expires. AI replies are automated and untested, as explained in the disclaimer.</p>

  <h2>4. Sending us an error or requesting a review</h2>
  <p>If you use the personal review form, we collect what you enter: the error text, your email address, what the decoder found, which page you were on, and a reference code. The form is delivered to us by Web3Forms, which emails it to our inbox. We use this only to answer you, handle payment and refunds, and improve the site (for example, by writing a new fix for an error many people hit). If we publish a fix based on an error you sent, we won't use your name or email.</p>
  <p>We keep review emails for as long as we need to answer you, deal with any refund and keep basic records. You can ask us to delete your request at any time (see section 8).</p>
  <p>Please don't paste passwords, payment details or other private information into the site.</p>

  <h2>5. Payments</h2>
  <p>Paid reviews are paid through Stripe. You enter your card details on Stripe's page, and we never see or store them. Stripe tells us the amount, your email and the reference code so we can match your payment to your request. Stripe's own privacy policy explains how it handles your data.</p>

  <h2 id="refunds">6. Refunds for paid reviews</h2>
  <p>A paid review costs ${esc(cfg.reviewPrice || "$10")}. Here is how it works:</p>
  <ul>
    <li>We reply by email within ${esc(cfg.reviewTime || "48 hours")} of your payment arriving.</li>
    <li>We only review requests that have been paid. If you send the form but don't pay, we won't review it, and you won't be charged.</li>
    <li>If we can't find a fix for your problem, you get a full refund. You don't have to argue your case.</li>
    <li>We send the refund to the card you paid with, through Stripe. How long it takes to show up depends on your bank, and is commonly 5 to 10 business days.</li>
    <li>A review gives you our best advice, but we can't promise a particular result. If we send you a fix and it doesn't work on your PC, reply to our email and we'll look at it.</li>
  </ul>
  <p>To ask about a refund, email <a href="mailto:doug@boonedev.com">doug@boonedev.com</a> and include your reference code (it looks like DMC-XXXX) or the email you paid with.</p>

  <h2>7. Who we share data with</h2>
  <p>We don't sell your information and we don't share it for advertising. It passes through the companies that run the site: Cloudflare (hosting, analytics and AI), Web3Forms (the contact and review form) and Stripe (payments). We may also disclose information if the law requires it.</p>

  <h2>8. Your choices</h2>
  <p>You can ask us what we hold about you, ask us to correct it, or ask us to delete it by emailing <a href="mailto:doug@boonedev.com">doug@boonedev.com</a> from the address you used. We'll answer within a reasonable time. Stripe may need to keep payment records longer than we do for its own legal reasons.</p>

  <h2>9. Children</h2>
  <p>This site is for general audiences, but it isn't aimed at children under 13, and we don't knowingly collect their information. If you think a child has sent us personal details, email <a href="mailto:doug@boonedev.com">doug@boonedev.com</a> and we'll delete them.</p>

  <h2>10. Changes</h2>
  <p>We may update this page as the site changes. The date at the top shows the last update.</p>

  <h2>11. Contact</h2>
  <p>Questions about privacy or refunds? Email <a href="mailto:doug@boonedev.com">doug@boonedev.com</a>.</p>
</article>`
}));

// 404 page. Cloudflare Pages serves dist/404.html with a real 404 status for any
// address that doesn't exist. Without this file, Pages treats the site as a
// single-page app and shows the home page with a 200 status instead.
write("404.html", layout({
  title: `Page not found | ${cfg.name}`,
  description: "This page doesn't exist. Paste your error into the decoder or browse all crash fixes.",
  canonical: `${cfg.url}/`,
  root: "/",
  noindex: true,
  body: `
<article class="fix">
  <p class="eyebrow">404</p>
  <h1>Page not found</h1>
  <p class="lede">Sorry, there's no page at this address. It may have moved, or the link may have a typo.</p>
  <p>Here's where to go next:</p>
  <p class="decoder-actions"><a class="btn" href="/#decoder">Decode my crash</a> <a class="btn btn-ghost" href="/fixes/">Browse all fixes</a></p>
  <p>The decoder on the home page lets you paste your error or crash log and get a plain-English fix. All fixes lists every tested fix, grouped by category.</p>
</article>`
}));

// SEO files
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["/", "/fixes/", "/disclaimer/", "/privacy/", ...fixes.map(f => `/fix/${f.slug}/`)].map(u => `  <url><loc>${cfg.url}${u}</loc></url>`).join("\n")}
</urlset>`);
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${cfg.url}/sitemap.xml\n`);

console.log(`Built ${fixes.length} fixes into ${path.relative(ROOT, OUT)}/`);
