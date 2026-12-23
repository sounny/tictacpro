const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Every game page sits on a dark slate card (bg-slate-800) with light text,
// and several headings fill their text transparently through a clipped
// gradient. Browsers drop backgrounds when printing by default, so the old
// print block (white body only, chrome hidden) left light card text on
// white paper — the same failure the catalog print fix addressed for
// index.html. Each game page's print block must force a light card with
// dark, readable text.
function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

describe('Game page print stylesheet', function() {
    it('the catalog links 54 game pages', function() {
        assert.strictEqual(gameFiles.length, 54, 'expected 54 game pages, got ' + gameFiles.length);
    });

    it('print still hides the interactive chrome on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            for (const selector of ['.skip-link', 'button', 'footer', '.modal']) {
                assert.ok(block.includes(selector), file + ': ' + selector + ' is not hidden in the print block');
            }
            assert.ok(block.includes('display: none !important'), file + ': print block must hide chrome with display:none');
            assert.ok(/body\s*\{\s*background:\s*#ffffff/.test(block), file + ': print body must be white');
        }
    });

    it('print forces a light main card with dark text on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            assert.ok(/main\s*\{[^}]*background:\s*#ffffff\s*!important/.test(block), file + ': main must get a white background in print');
            assert.ok(/main\s*\{[^}]*color:\s*#0f172a\s*!important/.test(block), file + ': main must get dark text in print');
            assert.ok(/main\s*\{[^}]*box-shadow:\s*none/.test(block), file + ': main shadow must be removed in print');
            assert.ok(/main\s*\{[^}]*border:\s*1px solid #94a3b8/.test(block), file + ': main must get a visible border in print');
        }
    });

    it('print makes gradient headings readable on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            assert.ok(/main h1\s*\{[^}]*-webkit-text-fill-color:\s*#0f172a/.test(block),
                file + ': h1 uses transparent gradient text on some pages; print must fill it dark');
            assert.ok(/main h1\s*\{[^}]*color:\s*#0f172a\s*!important/.test(block), file + ': h1 must print dark');
        }
    });

    it('print forces readable paragraph and status text on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            assert.ok(/main p,\s*main \[role="status"\]\s*\{\s*color:\s*#334155\s*!important/.test(block),
                file + ': paragraphs and the live status line must print in a readable dark grey');
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('role="status"'), file + ': page has no status element for the print rule to target');
        }
    });
});
