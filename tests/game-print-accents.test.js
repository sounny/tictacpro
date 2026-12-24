const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// The game-print fixes darkened the card, its body text, the auxiliary
// boards' light slate/grey/amber-100/200 utilities and the X/O marks. But a
// handful of brighter accent utilities used inside the card were missed:
// Siege's per-player wall status is text-red-400 / text-blue-400, Eclipse's
// rules bullets are text-amber-400 spans, and Tsunami's rules use
// text-sky-400 / text-cyan-400 / text-rose-400 (plus Siege's text-orange-500
// rules heading, which the h2 rule covers but is pinned here too). Those
// 400-level shades sit at roughly 3:1 or less on the white printed card, so
// every game page's print block must darken each accent utility to its
// 700-level shade, keeping the hues distinguishable.
const ACCENTS = [
    ['text-amber-400', '#b45309'],
    ['text-sky-400', '#0369a1'],
    ['text-rose-400', '#be123c'],
    ['text-red-400', '#b91c1c'],
    ['text-blue-400', '#1d4ed8'],
    ['text-cyan-400', '#0e7490'],
    ['text-orange-500', '#c2410c'],
];

function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

describe('Game page print stylesheet — accent text', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('print darkens every bright accent text utility on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            for (const [cls, hex] of ACCENTS) {
                const re = new RegExp('main \\.' + cls + '\\s*\\{\\s*color:\\s*' + hex + '\\s*!important');
                assert.ok(re.test(block), file + ': print must force .' + cls + ' to ' + hex);
            }
        }
    });

    it('the accent classes the print rules target really exist inside game cards', function() {
        const used = new Set();
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            for (const [cls] of ACCENTS) {
                if (html.includes(cls)) used.add(cls);
            }
        }
        // Siege (red/blue/orange), Eclipse (amber) and Tsunami (sky/cyan/rose)
        // between them use all seven accent utilities in card content.
        assert.strictEqual(used.size, ACCENTS.length,
            'expected all ' + ACCENTS.length + ' accent utilities in use, got ' + [...used].join(', '));
    });

    it('the two Siege player statuses keep distinguishable hues in print', function() {
        const html = fs.readFileSync(path.join(root, 'tic-tac-siege.html'), 'utf8');
        assert.ok(html.includes('id="playerXStatus" class="text-red-400"'), 'Siege X status must use text-red-400');
        assert.ok(html.includes('id="playerOStatus" class="text-blue-400"'), 'Siege O status must use text-blue-400');
        const block = printBlock('tic-tac-siege.html');
        assert.ok(/main \.text-red-400\s*\{\s*color:\s*#b91c1c/.test(block), 'X status must print dark red');
        assert.ok(/main \.text-blue-400\s*\{\s*color:\s*#1d4ed8/.test(block), 'O status must print dark blue');
    });
});
