const fs = require('fs');
const path = require('path');
const assert = require('assert');

const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// The index hero heading is gradient-clipped text in plain CSS
// (.hero h1 { background: var(--hero-gradient); -webkit-background-clip: text;
// -webkit-text-fill-color: transparent; }): the glyphs are filled by a
// background gradient showing through transparent text. In forced-colors
// mode (Windows High Contrast) background gradients are removed and colours
// are replaced by system colours, so the gradient fill disappears and the
// site title can vanish — the same mechanism the game pages' forced-colors
// heading rule fixes. The print stylesheet already un-gradients .hero h1
// for paper; style.css's forced-colors block must do the same with the
// system CanvasText colour.
function blockAfter(marker) {
    const start = css.indexOf(marker);
    assert.ok(start >= 0, marker + ' block missing from style.css');
    const end = css.indexOf('\n}', start);
    assert.ok(end > start, marker + ' block not closed as expected');
    return css.slice(start, end);
}

const heroRule = /\.hero h1\s*\{\s*background:\s*none\s*!important;\s*-webkit-text-fill-color:\s*CanvasText;\s*color:\s*CanvasText\s*!important;\s*filter:\s*none\s*!important;\s*\}/;

describe('Index forced-colors stylesheet — hero heading', function() {
    it('index.html has the hero heading the rule targets', function() {
        assert.ok(html.includes('<header class="hero">'), 'hero header missing from index.html');
        assert.ok(/<h1>Tic Tac Pro<\/h1>/.test(html), 'hero h1 missing from index.html');
    });

    it('the base .hero h1 rule really is gradient-clipped transparent text', function() {
        const base = css.slice(css.indexOf('.hero h1 {'), css.indexOf('}', css.indexOf('.hero h1 {')));
        assert.ok(base.includes('background: var(--hero-gradient)'), 'hero h1 must fill from the hero gradient');
        assert.ok(base.includes('-webkit-background-clip: text'), 'hero h1 must clip its background to the text');
        assert.ok(base.includes('-webkit-text-fill-color: transparent'), 'hero h1 text fill must be transparent (the vanishing mechanism)');
    });

    it('forced-colors un-gradients the hero heading with CanvasText', function() {
        assert.ok(heroRule.test(blockAfter('@media (forced-colors: active)')),
            'forced-colors block must give .hero h1 a CanvasText fill');
    });

    it('the print rule for the hero heading is still present (paper counterpart)', function() {
        assert.ok(blockAfter('@media print').includes('.hero h1 { background: none;'),
            'print block must keep its .hero h1 un-gradient rule');
    });
});
