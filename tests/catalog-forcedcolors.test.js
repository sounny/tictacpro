const fs = require('fs');
const path = require('path');
const assert = require('assert');

const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');
const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// In forced-colors mode (Windows High Contrast) the browser overrides the
// sky-blue palette, so the normal :focus-visible outline colour cannot be
// trusted to stay visible. Every game page already forces a system
// Highlight outline for its buttons and links in that mode; style.css
// only did so for card Play links and footer links, leaving every
// catalog control (and the skip link) without the forced outline.
const controls = [
    { label: 'search input', selector: '.catalog-tools input:focus-visible', marker: 'id="gameSearch"' },
    { label: 'category select', selector: '.catalog-tools select:focus-visible', marker: 'id="gameCategory"' },
    { label: 'sort select', selector: '.catalog-tools select:focus-visible', marker: 'id="gameSort"' },
    { label: 'random game button', selector: '.random-game:focus-visible', marker: 'id="randomGame"' },
    { label: 'play first button', selector: '.play-first:focus-visible', marker: 'id="playFirst"' },
    { label: 'clear filters button', selector: '.clear-filters:focus-visible', marker: 'id="clearFilters"' },
    { label: 'favorites only toggle', selector: '.favorites-only:focus-visible', marker: 'id="favoritesOnly"' },
    { label: 'view toggle', selector: '.view-toggle:focus-visible', marker: 'id="viewToggle"' },
    { label: 'per-card favorite toggle', selector: '.favorite-toggle:focus-visible', marker: 'favorite-toggle' },
    { label: 'no-results clear button', selector: '.no-results button:focus-visible', marker: 'id="clearSearch"' },
    { label: 'card play link', selector: '.play-button:focus-visible', marker: 'play-button' },
    { label: 'skip link', selector: '.skip-link:focus', marker: 'skip-link' }
];

describe('Index catalog forced-colors focus coverage in style.css', function() {
    it('every catalog control exists in index.html', function() {
        for (const control of controls) {
            assert.ok(html.includes(control.marker), control.label + ' not found in index.html (' + control.marker + ')');
        }
    });

    it('style.css carries a forced-colors block', function() {
        assert.ok(css.includes('@media (forced-colors: active)'), 'forced-colors block missing from style.css');
    });

    it('every catalog control carries the Highlight outline inside the forced-colors block', function() {
        const start = css.indexOf('@media (forced-colors: active)');
        const block = css.slice(start, css.indexOf('}', css.indexOf('outline: 3px solid Highlight', start)) + 1);
        for (const control of controls) {
            assert.ok(block.includes(control.selector), control.label + ' (' + control.selector + ') has no forced-colors outline');
        }
        assert.ok(block.includes('outline: 3px solid Highlight !important'), 'forced-colors block must use the system Highlight outline');
    });
});
