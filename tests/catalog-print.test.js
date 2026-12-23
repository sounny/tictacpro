const fs = require('fs');
const path = require('path');
const assert = require('assert');

const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// The catalog cards are dark translucent panels with light text. Browsers
// drop backgrounds when printing by default, so the old print block (white
// body only) left light card text on white paper. The print block must
// force light cards with dark text, and keep hiding interactive chrome.
function printBlock() {
    const start = css.indexOf('@media print');
    assert.ok(start >= 0, '@media print block missing from style.css');
    const next = css.indexOf('@media', start + 1);
    return css.slice(start, next > start ? next : undefined);
}

describe('Index catalog print stylesheet in style.css', function() {
    it('the catalog markup the print rules target exists in index.html', function() {
        for (const marker of ['game-card', 'game-preview', 'hero', 'play-button', 'favorite-toggle', 'catalog-tools']) {
            assert.ok(html.includes(marker), marker + ' not found in index.html');
        }
    });

    it('print hides the interactive chrome', function() {
        const block = printBlock();
        for (const selector of ['.skip-link', '.play-button', '.favorite-toggle', '.catalog-tools', '.no-results', 'footer']) {
            assert.ok(block.includes(selector), selector + ' is not hidden in the print block');
        }
        assert.ok(block.includes('display: none !important'), 'print block must hide chrome with display:none');
    });

    it('print forces light cards with dark, readable text', function() {
        const block = printBlock();
        assert.ok(/\.game-card\s*\{[^}]*background:\s*#ffffff/.test(block), '.game-card must get a white background in print');
        assert.ok(/\.game-card\s*\{[^}]*color:\s*#0f172a/.test(block), '.game-card must get dark text in print');
        assert.ok(/\.game-card h2\s*\{[^}]*color:\s*#0f172a/.test(block), 'card headings must print dark');
        assert.ok(/\.game-card p\s*\{[^}]*color:\s*#334155/.test(block), 'card descriptions must print in a readable dark grey');
        assert.ok(block.includes('break-inside: avoid'), 'cards must not split across printed pages');
    });

    it('print makes the gradient hero heading readable', function() {
        const block = printBlock();
        assert.ok(/\.hero h1\s*\{[^}]*-webkit-text-fill-color:\s*#0f172a/.test(block),
            'hero h1 uses transparent gradient text on screen; print must fill it dark');
    });

    it('print darkens the category badge on every card', function() {
        // On screen the badge is sky-400 (#38bdf8) — near-invisible on the
        // white printed card — and the badge element is built in script
        // with the card-category class, so its own colour wins over the
        // card's inherited dark text unless print overrides it.
        assert.ok(html.includes('card-category'), 'card-category badge not found in index.html');
        assert.ok(/\.card-category\s*\{[^}]*color:\s*#38bdf8/.test(css),
            'on-screen badge colour changed; re-check the print contrast fix');
        const block = printBlock();
        assert.ok(/\.card-category\s*\{[^}]*color:\s*#0369a1/.test(block),
            '.card-category must print in a readable dark sky-700');
        assert.ok(/\.card-category\s*\{[^}]*border-color:\s*#334155/.test(block),
            '.card-category border must print dark enough to outline the badge');
    });

    it('print darkens the card preview icon', function() {
        // The preview icon inherits the neon-cyan primary accent (#00f2ff)
        // via currentColor — effectively invisible on white paper — so
        // print must give .game-preview a dark colour, not just a light
        // background and border.
        const block = printBlock();
        assert.ok(/\.game-preview\s*\{[^}]*color:\s*#334155/.test(block),
            '.game-preview must print its icon in a readable dark grey');
    });
});
