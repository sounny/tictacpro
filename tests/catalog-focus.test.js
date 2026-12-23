const fs = require('fs');
const path = require('path');
const assert = require('assert');

const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// Every interactive catalog control on index.html must be reachable by
// keyboard, and keyboard users must be able to SEE where focus is: each
// control's class (or the .catalog-tools input/select it lives in) must
// carry the shared sky-blue :focus-visible outline in style.css. The
// view toggle was the one control missing from that rule until this
// suite locked the whole set.
const controls = [
    { label: 'search input', selector: '.catalog-tools input', marker: 'id="gameSearch"' },
    { label: 'category select', selector: '.catalog-tools select', marker: 'id="gameCategory"' },
    { label: 'sort select', selector: '.catalog-tools select', marker: 'id="gameSort"' },
    { label: 'random game button', selector: '.random-game', marker: 'id="randomGame"' },
    { label: 'play first button', selector: '.play-first', marker: 'id="playFirst"' },
    { label: 'clear filters button', selector: '.clear-filters', marker: 'id="clearFilters"' },
    { label: 'favorites only toggle', selector: '.favorites-only', marker: 'id="favoritesOnly"' },
    { label: 'view toggle', selector: '.view-toggle', marker: 'id="viewToggle"' },
    { label: 'per-card favorite toggle', selector: '.favorite-toggle', marker: 'favorite-toggle' },
    { label: 'no-results clear button', selector: '.no-results button', marker: 'id="clearSearch"' },
    { label: 'card play link', selector: '.play-button', marker: 'play-button' }
];

describe('Index catalog focus-visible coverage in style.css', function() {
    it('every catalog control exists in index.html', function() {
        for (const control of controls) {
            assert.ok(html.includes(control.marker), control.label + ' not found in index.html (' + control.marker + ')');
        }
    });

    it('every catalog control carries a :focus-visible rule in style.css', function() {
        for (const control of controls) {
            assert.ok(css.includes(control.selector + ':focus-visible'), control.label + ' (' + control.selector + ') has no :focus-visible rule');
        }
    });

    it('the shared catalog outline is the sky-blue 3px outline from the style guide', function() {
        const block = css.match(/\.catalog-tools input:focus-visible[\s\S]*?\{([^}]*)\}/);
        assert.ok(block, 'shared catalog :focus-visible block not found');
        assert.ok(block[1].includes('outline: 3px solid #38bdf8'), 'shared block must use the sky-400 outline, got: ' + block[1]);
        assert.ok(block[0].includes('.view-toggle:focus-visible'), 'view toggle must share the catalog outline block');
    });
});
