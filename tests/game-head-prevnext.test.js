const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const BASE = 'https://sounny.github.io/tictacpro/';

// Every game page already carried Previous / Next anchors in its footer
// nav, following the index catalog order as a ring (first wraps to last).
// Nothing declared that relationship in the <head>, where crawlers,
// reader modes and link-preload tools look for it. Each game page now
// carries <link rel="prev"> and <link rel="next"> pointing at the
// canonical absolute URLs of the same neighbours its footer nav names.
// Index and 404 are not part of the ring and carry neither link.
// The ring's ends are declared too: every game page also carries
// <link rel="first"> (the first catalog game, Classic) and
// <link rel="last"> (the last catalog game, Bishop), so a reader or
// crawler arriving mid-ring can jump straight to either end.
// The hierarchy is declared too: every game page carries
// <link rel="up"> pointing at the collection root (index.html's
// canonical URL), so a reader or crawler arriving on any variant
// can jump straight up to the catalog that contains it. Index is
// the top of that hierarchy and 404 is outside it; neither carries up.
// The table of contents is declared too: every game page carries
// <link rel="contents"> pointing at the same collection root —
// index.html is the catalog listing all 61 variants, i.e. the
// contents page for every variant document. Index is that contents
// page itself and 404 is outside the collection; neither carries it.
// The document index is declared too: every game page carries
// <link rel="index"> pointing at the same collection root —
// index.html is the index of the collection each variant belongs
// to. Index is that index itself and 404 is outside the
// collection; neither carries it.
// The home page is declared too: every game page carries
// <link rel="home"> pointing at the same collection root —
// index.html is the home page of the site each variant belongs
// to. Index is that home page itself and 404 is outside the
// collection; neither carries it.
// Help is declared too, and unlike the ring links it is
// site-wide: every page (index + 61 games + 404) carries exactly
// one <link rel="help"> pointing at the repo's GitHub Issues
// page — the contact both humans.txt and security.txt declare
// for this site, i.e. where a visitor goes for help or to
// report a problem with any page, the catalog and the 404
// page included.
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const order = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map(m => m[1]))];

function read(file) {
    return fs.readFileSync(path.join(root, file), 'utf8');
}

function headLinks(html, rel) {
    return [...html.matchAll(new RegExp(`<link\\b[^>]*\\brel="${rel}"[^>]*>`, 'g'))].map(m => m[0]);
}

describe('Game head prev/next links — the catalog ring declared in <head>', function() {
    it('the collection still has 61 variants in catalog order', function() {
        assert.strictEqual(order.length, 61);
    });

    it('every game page declares exactly one head prev and one head next link', function() {
        for (const file of order) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'prev').length, 1, file + ': exactly one <link rel="prev"> required');
            assert.strictEqual(headLinks(html, 'next').length, 1, file + ': exactly one <link rel="next"> required');
        }
    });

    it('head prev/next point at the canonical URLs of the footer-nav neighbours, wrapping at both ends', function() {
        order.forEach((file, i) => {
            const html = read(file);
            const prevFile = order[(i - 1 + order.length) % order.length];
            const nextFile = order[(i + 1) % order.length];
            assert.ok(headLinks(html, 'prev')[0].includes(`href="${BASE}${prevFile}"`),
                file + ': head prev must be ' + prevFile);
            assert.ok(headLinks(html, 'next')[0].includes(`href="${BASE}${nextFile}"`),
                file + ': head next must be ' + nextFile);
            // The head links must agree with the visible footer anchors.
            assert.ok(html.includes(`<a rel="prev" href="${prevFile}"`), file + ': footer prev anchor must match head prev');
            assert.ok(html.includes(`<a rel="next" href="${nextFile}"`), file + ': footer next anchor must match head next');
        });
    });

    it('the ring is symmetric: each page is the next of its prev and the prev of its next', function() {
        order.forEach((file, i) => {
            const prevFile = order[(i - 1 + order.length) % order.length];
            const nextFile = order[(i + 1) % order.length];
            assert.ok(headLinks(read(prevFile), 'next')[0].includes(`href="${BASE}${file}"`),
                prevFile + ': its head next must point back to ' + file);
            assert.ok(headLinks(read(nextFile), 'prev')[0].includes(`href="${BASE}${file}"`),
                nextFile + ': its head prev must point back to ' + file);
        });
    });

    it('index.html and 404.html carry no head prev/next links', function() {
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'prev').length, 0, file + ': must not declare prev');
            assert.strictEqual(headLinks(html, 'next').length, 0, file + ': must not declare next');
        }
    });

    it('every game page declares exactly one head first and one head last link, at the catalog ends', function() {
        const firstFile = order[0];
        const lastFile = order[order.length - 1];
        assert.strictEqual(firstFile, 'tic-tac-classic.html', 'first catalog game must be Classic');
        assert.strictEqual(lastFile, 'tic-tac-bishop.html', 'last catalog game must be Bishop');
        for (const file of order) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'first').length, 1, file + ': exactly one <link rel="first"> required');
            assert.strictEqual(headLinks(html, 'last').length, 1, file + ': exactly one <link rel="last"> required');
            assert.ok(headLinks(html, 'first')[0].includes(`href="${BASE}${firstFile}"`),
                file + ': head first must be ' + firstFile);
            assert.ok(headLinks(html, 'last')[0].includes(`href="${BASE}${lastFile}"`),
                file + ': head last must be ' + lastFile);
        }
        // The ends agree with the ring: Classic's prev is the last game
        // and Chain's next is the first game.
        assert.ok(headLinks(read(firstFile), 'prev')[0].includes(`href="${BASE}${lastFile}"`),
            'Classic head prev must wrap to Bishop, the last game');
        assert.ok(headLinks(read(lastFile), 'next')[0].includes(`href="${BASE}${firstFile}"`),
            'Chain head next must wrap to Classic, the first game');
    });

    it('index.html and 404.html carry no head first/last links', function() {
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'first').length, 0, file + ': must not declare first');
            assert.strictEqual(headLinks(html, 'last').length, 0, file + ': must not declare last');
        }
    });

    it('every game page declares exactly one head up link, pointing at the collection root', function() {
        for (const file of order) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'up').length, 1, file + ': exactly one <link rel="up"> required');
            assert.ok(headLinks(html, 'up')[0].includes(`href="${BASE}"`),
                file + ': head up must be the collection root ' + BASE);
            // Up must agree with the page's visible Return to Menu link.
            assert.ok(html.includes('<a href="index.html"'), file + ': return-to-menu anchor must exist alongside head up');
        }
        // The up target is index.html, whose canonical is the root URL.
        assert.ok(read('index.html').includes(`<link rel="canonical" href="${BASE}">`),
            'index canonical must be the collection root the up links point at');
    });

    it('index.html and 404.html carry no head up link', function() {
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'up').length, 0, file + ': must not declare up');
        }
    });

    it('every game page declares exactly one head contents link, pointing at the collection root', function() {
        for (const file of order) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'contents').length, 1, file + ': exactly one <link rel="contents"> required');
            assert.ok(headLinks(html, 'contents')[0].includes(`href="${BASE}"`),
                file + ': head contents must be the collection root ' + BASE);
        }
    });

    it('index.html and 404.html carry no head contents link', function() {
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'contents').length, 0, file + ': must not declare contents');
        }
    });

    it('every game page declares exactly one head index link, pointing at the collection root', function() {
        for (const file of order) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'index').length, 1, file + ': exactly one <link rel="index"> required');
            assert.ok(headLinks(html, 'index')[0].includes(`href="${BASE}"`),
                file + ': head index must be the collection root ' + BASE);
        }
        // The index target is index.html, whose canonical is the root URL.
        assert.ok(read('index.html').includes(`<link rel="canonical" href="${BASE}">`),
            'index canonical must be the collection root the index links point at');
    });

    it('index.html and 404.html carry no head index link', function() {
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'index').length, 0, file + ': must not declare index');
        }
    });

    it('every game page declares exactly one head home link, pointing at the collection root', function() {
        for (const file of order) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'home').length, 1, file + ': exactly one <link rel="home"> required');
            assert.ok(headLinks(html, 'home')[0].includes(`href="${BASE}"`),
                file + ': head home must be the collection root ' + BASE);
            // Home must agree with the page's visible Return to Menu link.
            assert.ok(html.includes('<a href="index.html"'), file + ': return-to-menu anchor must exist alongside head home');
        }
        // The home target is index.html, whose canonical is the root URL.
        assert.ok(read('index.html').includes(`<link rel="canonical" href="${BASE}">`),
            'index canonical must be the collection root the home links point at');
    });

    it('index.html and 404.html carry no head home link', function() {
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'home').length, 0, file + ': must not declare home');
        }
    });

    it('every page declares exactly one head help link, pointing at the repo issues page', function() {
        const HELP = 'https://github.com/sounny/tictacpro/issues';
        const allFiles = ['index.html', ...order, '404.html'];
        assert.strictEqual(allFiles.length, 63);
        for (const file of allFiles) {
            const html = read(file);
            assert.strictEqual(headLinks(html, 'help').length, 1, file + ': exactly one <link rel="help"> required');
            assert.ok(headLinks(html, 'help')[0].includes(`href="${HELP}"`),
                file + ': head help must be the repo issues page ' + HELP);
        }
        // The help target must be the contact the site already declares.
        assert.ok(read('humans.txt').includes('Contact: ' + HELP),
            'humans.txt Contact must be the help target');
        assert.ok(read('security.txt').includes('Contact: ' + HELP),
            'security.txt Contact must be the help target');
    });

    it('the head help link sits in the head, after the license link', function() {
        const allFiles = ['index.html', ...order, '404.html'];
        for (const file of allFiles) {
            const html = read(file);
            const licenseAt = html.indexOf('rel="license"');
            const helpAt = html.indexOf('rel="help"');
            const headEnd = html.indexOf('</head>');
            assert.ok(licenseAt !== -1 && helpAt > licenseAt && helpAt < headEnd,
                file + ': help link must follow the license link inside <head>');
        }
    });
});
