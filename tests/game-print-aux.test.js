const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// The game-print fix darkened the card, its paragraphs and the status line,
// but the auxiliary info boards (score, dice row, poison status, ...) are
// <div class="... text-slate-200"> and the section subheadings are
// <h2 class="text-slate-300"> — neither is a <p> or the [role="status"]
// element, so both stayed near-white and would vanish on white paper.
// Every game page's print block must also darken subheadings and the
// light text utility classes used inside the card.
function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

const LIGHT_CLASSES = ['text-white', 'text-slate-100', 'text-slate-200', 'text-slate-300',
    'text-slate-400', 'text-gray-200', 'text-gray-400', 'text-amber-100', 'text-amber-200'];

describe('Game page print stylesheet — auxiliary text', function() {
    it('the catalog links 54 game pages', function() {
        assert.strictEqual(gameFiles.length, 54, 'expected 54 game pages, got ' + gameFiles.length);
    });

    it('print darkens subheadings on every game page', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            assert.ok(/main h2,\s*main h3\s*\{\s*color:\s*#0f172a\s*!important/.test(block),
                file + ': print must force h2/h3 subheadings dark');
        }
    });

    it('print darkens every light text utility used inside the card', function() {
        for (const file of gameFiles) {
            const block = printBlock(file);
            for (const cls of LIGHT_CLASSES) {
                assert.ok(block.includes('main .' + cls), file + ': print block does not target .' + cls);
            }
            assert.ok(/main \.text-slate-200[^{]*\{\s*color:\s*#334155\s*!important/.test(block),
                file + ': light utility text must print in readable dark grey');
        }
    });

    it('the auxiliary boards and subheadings the rule targets really exist', function() {
        let auxBoards = 0;
        let subheads = 0;
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
            if (/class="[^"]*text-slate-200/.test(main)) auxBoards += 1;
            if (/<h2[^>]*class="[^"]*text-slate-300/.test(main)) subheads += 1;
        }
        assert.ok(auxBoards >= 10, 'expected at least 10 pages with a text-slate-200 auxiliary board, got ' + auxBoards);
        assert.ok(subheads >= 20, 'expected at least 20 pages with a text-slate-300 subheading, got ' + subheads);
    });
});
