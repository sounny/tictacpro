const fs = require('fs');
const path = require('path');
const assert = require('assert');

const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// The catalog's four toggle buttons mark their pressed (on) state only
// by colour in plain CSS: .favorites-only[aria-pressed="true"] and
// .view-toggle[aria-pressed="true"] swap background/border/text to
// sky-500/white, .favorite-toggle[aria-pressed="true"] turns text and
// border amber-400, and .upvote-toggle[aria-pressed="true"] turns them
// sky-400. In forced-colors mode (Windows High Contrast) the
// browser overrides background, border and text colours with system
// colours, so every one of those pressed markers vanishes — worst for
// Favorites only, whose label never changes when pressed (only the saved
// count in it moves), so colour was its only visual on/off marker.
// style.css's forced-colors block must restate the pressed state as a
// system Highlight outline, which forced-colors mode always honours (the
// pattern the game pages' winning-cell and Ultimate active-board runs
// established). The print stylesheet hides the catalog tools and the
// favorite toggles outright, so paper needs no counterpart.
function forcedColorsBlock() {
    const start = css.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, 'forced-colors block missing from style.css');
    const end = css.indexOf('\n}', start);
    assert.ok(end > start, 'forced-colors block not closed as expected');
    return css.slice(start, end);
}

const pressedRule = /\.favorites-only\[aria-pressed="true"\], \.view-toggle\[aria-pressed="true"\], \.favorite-toggle\[aria-pressed="true"\], \.upvote-toggle\[aria-pressed="true"\]\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*2px;\s*\}/;

describe('Index forced-colors stylesheet — pressed toggles', function() {
    it('index.html has the four toggle buttons the rule targets', function() {
        assert.ok(html.includes('id="favoritesOnly" class="favorites-only" aria-pressed="false"'), 'Favorites only toggle missing');
        assert.ok(html.includes('id="viewToggle" class="view-toggle" aria-pressed="false"'), 'view toggle missing');
        assert.ok(html.includes("button.className = 'favorite-toggle'"), 'script must build the per-card favorite toggles');
        assert.ok(html.includes("setAttribute('aria-pressed', entry.favorite ? 'true' : 'false')"), 'favorite toggles must carry aria-pressed');
        assert.ok(html.includes("button.className = 'upvote-toggle'"), 'script must build the per-card upvote toggles');
        assert.ok(html.includes("setAttribute('aria-pressed', entry.upvoted ? 'true' : 'false')"), 'upvote toggles must carry aria-pressed');
    });

    it('the base pressed rules really are colour only', function() {
        for (const sel of ['.favorites-only[aria-pressed="true"]', '.view-toggle[aria-pressed="true"]', '.favorite-toggle[aria-pressed="true"]', '.upvote-toggle[aria-pressed="true"]']) {
            const start = css.indexOf(sel + ' {');
            assert.ok(start >= 0, sel + ' base rule missing');
            const rule = css.slice(start, css.indexOf('}', start));
            assert.ok(/background-color:|color:|border-color:/.test(rule), sel + ' must mark pressed by colour');
            assert.ok(!/outline:/.test(rule), sel + ' must not already carry an outline (the vanishing mechanism)');
        }
    });

    it('forced-colors keeps every pressed toggle visible with a Highlight outline', function() {
        assert.ok(pressedRule.test(forcedColorsBlock()),
            'forced-colors block must give all four [aria-pressed="true"] toggles a Highlight outline');
    });

    it('the Favorites only label never changes when pressed (colour was its only marker)', function() {
        const assignments = [...html.matchAll(/favoritesOnly\.textContent\s*=\s*'([^']*)'/g)].map((m) => m[1]);
        assert.deepStrictEqual(assignments, ['Favorites only ('],
            'the only Favorites only label assignment must be the count form (no pressed-label swap)');
    });
});
