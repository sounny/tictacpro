const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set a base scroll-behavior (0/60 game pages, 0 in style.css):
// the only scroll-behavior anywhere was the reduced-motion override
// forcing it back to auto, so in-page anchor jumps (skip link, Return
// to Menu, catalog navigation) jumped instantly for everyone else.
// Every game page now carries scroll-behavior: smooth on its html
// rule, immediately after scrollbar-width, alongside the tap-highlight
// / text-size-adjust / overscroll / touch-callout / user-select /
// font-smoothing / text-rendering / scrollbar-gutter / font-kerning /
// font-optical-sizing / font-variant-numeric / accent-color /
// caret-color / scrollbar-color declarations, and style.css carries
// the same declaration for index.html/404.html. The existing
// prefers-reduced-motion blocks still force scroll-behavior back to
// auto, so motion-sensitive users keep instant jumps.
describe('Game page scroll-behavior stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one smooth scroll-behavior rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/scroll-behavior: smooth;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one smooth scroll-behavior rule, got ' + count);
        }
    });

    it('every game page sets smooth scrolling on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*scroll-behavior: smooth;[^}]*\}/);
            assert.ok(block, file + ': scroll behavior must sit on the html rule');
            assert.ok(block[0].includes('scrollbar-width: thin;'),
                file + ': html rule must keep the scrollbar-width declaration');
            assert.ok(block[0].includes('scrollbar-color: #38bdf8 #0f172a;'),
                file + ': html rule must keep the scrollbar-color declaration');
            assert.ok(block[0].includes('scrollbar-gutter: stable;'),
                file + ': html rule must keep the scrollbar-gutter declaration');
        }
    });

    it('every game page still forces instant scrolling under prefers-reduced-motion', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('scroll-behavior: auto !important;'),
                file + ': reduced-motion block must keep scroll-behavior: auto !important');
        }
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        assert.ok(css.includes('scroll-behavior: auto !important;'),
            'style.css: reduced-motion block must keep scroll-behavior: auto !important');
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/scroll-behavior: smooth;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one smooth scroll-behavior rule, got ' + count);
        const block = css.match(/html \{[^}]*scroll-behavior: smooth;[^}]*\}/);
        assert.ok(block, 'style.css: scroll behavior must sit on the html rule');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('scroll-behavior: smooth'),
                file + ': must inherit smooth scrolling from style.css, not duplicate it inline');
        }
    });
});
