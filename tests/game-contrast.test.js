const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Users can ask their operating system for more contrast
// (prefers-contrast: more). Forced-colors mode already had a block on
// every page, but nothing answered a plain higher-contrast request:
// translucent card borders and the sky-blue focus ring stayed as they
// were. Every game page now carries a prefers-contrast block that gives
// board cells a solid currentColor outline (currentColor follows each
// cell's own mark colour, so X and O stay distinguishable), strengthens
// the keyboard-focus ring to 3px currentColor, and outlines the
// winning highlight the same way the forced-colors block does. The
// shared style.css carries the matching block for index.html/404.html.
function contrastBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media (prefers-contrast: more)');
    assert.ok(start >= 0, file + ': @media (prefers-contrast: more) block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': prefers-contrast block not closed as expected');
    return html.slice(start, end);
}

describe('Game page prefers-contrast stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one prefers-contrast block', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/@media \(prefers-contrast: more\)/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one prefers-contrast block, got ' + count);
        }
    });

    it('every block outlines board cells in currentColor', function() {
        for (const file of gameFiles) {
            assert.ok(contrastBlock(file).includes('.cell, [role="button"] { outline: 2px solid currentColor; outline-offset: -2px; }'),
                file + ': prefers-contrast block must outline cells in currentColor');
        }
    });

    it('every block strengthens the keyboard-focus ring to 3px currentColor', function() {
        for (const file of gameFiles) {
            assert.ok(contrastBlock(file).includes('outline: 3px solid currentColor !important; outline-offset: 2px;'),
                file + ': prefers-contrast block must strengthen the focus ring');
        }
    });

    it('every block outlines the winning highlight and recolours the last-move marker', function() {
        for (const file of gameFiles) {
            const block = contrastBlock(file);
            assert.ok(block.includes('.bg-yellow-400 { outline: 3px solid currentColor !important; outline-offset: -3px; }'),
                file + ': prefers-contrast block must outline the winning highlight');
            assert.ok(block.includes('.cell.last-move { outline-color: currentColor !important; }'),
                file + ': prefers-contrast block must recolour the last-move outline');
        }
    });

    it('style.css carries the matching block for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/@media \(prefers-contrast: more\)/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one prefers-contrast block, got ' + count);
        assert.ok(css.includes('.game-card { outline: 2px solid currentColor; outline-offset: -2px; }'),
            'style.css: prefers-contrast block must outline game cards');
        assert.ok(css.includes('outline: 3px solid currentColor !important; outline-offset: 2px;'),
            'style.css: prefers-contrast block must strengthen the focus ring');
    });
});
