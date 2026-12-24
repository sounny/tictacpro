const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// When a game is won, 29 variants highlight the winning cells in script by
// adding the Tailwind classes bg-yellow-400 and text-slate-800. The earlier
// game-print fixes force every board cell to a white fill with a 1px border,
// which silently erases that highlight on paper: a printed finished game
// would show the marks but not which line won. Every game page's print
// block must therefore give .bg-yellow-400 cells a pale-yellow fill kept
// by print-color-adjust, plus a heavy dark border that prints even when
// the browser drops backgrounds, so the winning line stays visible.
function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

describe('Game page print stylesheet — winning-cell highlight', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('print keeps the winning-cell highlight visible on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            assert.ok(/main \.bg-yellow-400\s*\{[^}]*background:\s*#fef08a\s*!important/.test(block),
                file + ': print must give winning cells a pale-yellow fill');
            assert.ok(/main \.bg-yellow-400\s*\{[^}]*border:\s*3px solid #0f172a\s*!important/.test(block),
                file + ': print must give winning cells a heavy dark border');
            assert.ok(/main \.bg-yellow-400\s*\{[^}]*print-color-adjust:\s*exact/.test(block),
                file + ': print must ask the browser to keep the winning fill');
        }
    });

    it('the winning rule comes after the generic cell rule so it wins the cascade', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            const cellRule = block.indexOf('main .cell,');
            const winRule = block.indexOf('main .bg-yellow-400');
            assert.ok(cellRule >= 0 && winRule > cellRule,
                file + ': .bg-yellow-400 print rule must follow the generic .cell print rule');
        }
    });

    it('the highlight classes the print rule targets really are used to mark wins', function() {
        let highlightPages = 0;
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            if (/classList\.add\('bg-yellow-400',\s*'text-slate-800'\)/.test(html)) highlightPages += 1;
        }
        assert.strictEqual(highlightPages, 29,
            'expected 29 pages highlighting winning cells with bg-yellow-400, got ' + highlightPages);
    });
});
