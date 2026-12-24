const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// 48 of the 54 game pages render their <h1> as gradient-clipped text
// (Tailwind's bg-clip-text + text-transparent + bg-gradient-to-r): the glyphs
// are filled by a background gradient showing through transparent text. In
// forced-colors mode (Windows High Contrast) background images/gradients are
// removed and colours are replaced by system colours, so the gradient fill
// disappears and the heading can vanish against the page. The print
// stylesheet already un-gradients these headings for paper; each affected
// page's forced-colors block must do the same with the system CanvasText
// colour. The 6 flat-layout pages (Hex, Quantum, Trio, Trivia, Ultimate,
// Twin) use plain-coloured headings and need no rule.
function h1Class(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const m = html.match(/<h1[^>]*class="([^"]*)"/);
    return m ? m[1] : '';
}

function forcedColorsBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return html.slice(start, end);
}

const gradientPages = gameFiles.filter((f) => h1Class(f).includes('bg-clip-text'));
const plainPages = gameFiles.filter((f) => !h1Class(f).includes('bg-clip-text'));
const headingRule = /h1\s*\{\s*background:\s*none\s*!important;\s*-webkit-text-fill-color:\s*CanvasText;\s*color:\s*CanvasText\s*!important;\s*\}/;

describe('Game page forced-colors stylesheet — gradient headings', function() {
    it('the catalog links 54 game pages', function() {
        assert.strictEqual(gameFiles.length, 54, 'expected 54 game pages, got ' + gameFiles.length);
    });

    it('48 game pages use a gradient-clipped heading and 6 use a plain one', function() {
        assert.strictEqual(gradientPages.length, 48, 'expected 48 gradient headings, got ' + gradientPages.length);
        assert.strictEqual(plainPages.length, 6, 'expected 6 plain headings, got ' + plainPages.length);
        for (const file of gradientPages) {
            assert.ok(h1Class(file).includes('text-transparent'),
                file + ': gradient heading must also carry text-transparent (the vanishing mechanism)');
        }
    });

    it('forced-colors un-gradients every gradient heading with CanvasText', function() {
        for (const file of gradientPages) {
            assert.ok(headingRule.test(forcedColorsBlock(file)),
                file + ': forced-colors block must give h1 a CanvasText fill');
        }
    });

    it('the plain-heading pages carry no un-gradient rule (nothing to fix)', function() {
        for (const file of plainPages) {
            assert.ok(!headingRule.test(forcedColorsBlock(file)),
                file + ': plain heading should not carry the h1 un-gradient rule');
        }
    });
});
