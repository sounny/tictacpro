const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// The game-print fixes darkened the card and its text, but the board cells
// themselves get their visible surface from a dark background (the .cell
// rule's #1e293b, or a Tailwind bg-* class applied when the board is built
// in script). Browsers drop backgrounds when printing by default, so a
// printed board would lose its grid entirely — only the X/O marks would
// show, floating on white with no cell boundaries. Every game page's print
// block must give the cells a white fill and a dark border instead.
function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

describe('Game page print stylesheet — board cells', function() {
    it('the catalog links 54 game pages', function() {
        assert.strictEqual(gameFiles.length, 54, 'expected 54 game pages, got ' + gameFiles.length);
    });

    it('print gives board cells a white fill and a dark border on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            assert.ok(/main \.cell,\s*main \[role="button"\]\s*\{[^}]*background:\s*#ffffff\s*!important/.test(block),
                file + ': print must force board cells to a white background');
            assert.ok(/main \.cell,\s*main \[role="button"\]\s*\{[^}]*border:\s*1px solid #334155\s*!important/.test(block),
                file + ': print must force a visible dark border around board cells');
        }
    });

    it('the cells the rule targets really exist on the DOM-cell pages', function() {
        let cellPages = 0;
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            if (html.includes('role="button"') || html.includes("role', 'button'") || html.includes('class="cell"')) cellPages += 1;
        }
        // 53 of 54 variants render DOM cells; only 3D Pro (WebGL) does not.
        assert.ok(cellPages >= 53, 'expected at least 53 pages with DOM board cells, got ' + cellPages);
    });
});
