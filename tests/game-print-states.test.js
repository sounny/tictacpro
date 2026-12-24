const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

// Several variants mark special cell states with classes whose meaning is
// carried only by a dark background or a light colour chosen against the
// dark board: Ban's banned cells (dark red fill, light red glyph), Shrink's
// locked ring (near-black fill), Eclipse's shadowed corners (dark gradient),
// Stealth's hidden mark (violet on violet-950), Siege's walls (grey fill,
// light grey text) and Freeze's frozen cells (grey-400 snowflake). The
// generic print rules force every cell white, which erases those fills and
// leaves the light glyphs at roughly 3:1 contrast or less on white paper —
// a printed board would not show which cells are banned, locked, shadowed,
// walled or frozen. Each such page's print block must restyle its state
// class with a pale kept fill and/or dark text. The yellow hint/outline
// states (Knight legal moves, Loot guarded cells, Siege last move, Swap's
// swap selection) are likewise near-invisible on white and must darken.
const stateRules = [
    ['tic-tac-ban.html', '.cell.banned', /main \.cell\.banned\s*\{[^}]*color:\s*#b91c1c\s*!important/, /main \.cell\.banned\s*\{[^}]*background:\s*#fee2e2\s*!important/],
    ['tic-tac-freeze.html', '.cell.frozen', /main \.cell\.frozen\s*\{[^}]*color:\s*#475569\s*!important/, null],
    ['tic-tac-shrink.html', '.cell.locked', /main \.cell\.locked\s*\{[^}]*color:\s*#334155\s*!important/, /main \.cell\.locked\s*\{[^}]*background:\s*#e2e8f0\s*!important/],
    ['tic-tac-eclipse.html', '.cell.shadowed', /main \.cell\.shadowed\s*\{[^}]*border:\s*1px dashed #0f172a\s*!important/, /main \.cell\.shadowed\s*\{[^}]*background:\s*#e2e8f0\s*!important/],
    ['tic-tac-stealth.html', '.cell.stealth', /main \.cell\.stealth\s*\{[^}]*color:\s*#6d28d9\s*!important/, /main \.cell\.stealth\s*\{[^}]*background:\s*#ede9fe\s*!important/],
    ['tic-tac-siege.html', '.cell.wall', /main \.cell\.wall\s*\{[^}]*color:\s*#334155\s*!important/, /main \.cell\.wall\s*\{[^}]*background:\s*#e5e7eb\s*!important/],
];

const hintRules = [
    ['tic-tac-knight.html', '.cell.legal', /main \.cell\.legal\s*\{[^}]*box-shadow:\s*inset 0 0 0 3px #a16207\s*!important/],
    ['tic-tac-loot.html', '.cell.guarded', /main \.cell\.guarded\s*\{[^}]*box-shadow:\s*inset 0 0 0 3px #a16207\s*!important/],
    ['tic-tac-siege.html', '.cell.last-move', /main \.cell\.last-move\s*\{[^}]*outline:\s*2px solid #b45309\s*!important/],
    ['tic-tac-swap.html', '.cell.selected-for-swap', /main \.cell\.selected-for-swap\s*\{[^}]*outline:\s*3px solid #a16207\s*!important/],
];

function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

describe('Game page print stylesheet — special cell states', function() {
    it('print restyles every background/colour-carried cell state with dark text', function() {
        for (const [file, , colorRe] of stateRules) {
            assert.ok(colorRe.test(printBlock(file)), file + ': print must darken its cell-state text');
        }
    });

    it('print keeps a pale fill for the states distinguished by fill alone', function() {
        for (const [file, , , fillRe] of stateRules) {
            if (!fillRe) continue;
            assert.ok(fillRe.test(printBlock(file)), file + ': print must keep a pale fill for its cell state');
        }
    });

    it('the state rules come after the generic white-cell rule so they win the cascade', function() {
        for (const [file] of [...stateRules, ...hintRules]) {
            const block = printBlock(file);
            const generic = block.indexOf('main .cell,');
            assert.ok(generic >= 0, file + ': generic print cell rule missing');
            const stateIdx = block.search(/main \.cell\.(banned|frozen|locked|shadowed|stealth|wall|legal|guarded|last-move|selected-for-swap)/);
            assert.ok(stateIdx > generic, file + ': cell-state print rule must follow the generic cell rule');
        }
    });

    it('print darkens the yellow hint and outline states', function() {
        for (const [file, , re] of hintRules) {
            assert.ok(re.test(printBlock(file)), file + ': print must darken its yellow hint/outline state');
        }
    });

    it('the state classes the print rules target really exist on those pages', function() {
        for (const [file, cls] of [...stateRules, ...hintRules]) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes(cls + ' {') || html.includes(cls + '{') || html.includes(cls.slice(5)),
                file + ': expected the ' + cls + ' state class to exist');
        }
    });
});
