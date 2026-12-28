const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const BASE = 'https://sounny.github.io/tictacpro/';
const SEARCH_LINK = `<link rel="search" type="application/opensearchdescription+xml" title="Tic Tac Pro" href="${BASE}opensearch.xml">`;

// The catalog search on index.html reads ?q= from the URL, but no
// OpenSearch description existed, so browsers could not offer the
// collection as a searchable site. opensearch.xml now describes that
// search (template = the catalog root with ?q={searchTerms}), and
// every page (index + 58 games + 404) discovers it with exactly one
// <link rel="search"> pointing at the canonical absolute URL.
function read(file) {
    return fs.readFileSync(path.join(root, file), 'utf8');
}

const htmlFiles = fs.readdirSync(root).filter(f => f.endsWith('.html')).sort();
const xml = read('opensearch.xml');

describe('OpenSearch — the catalog search declared for browsers', function() {
    it('covers index, all 58 game pages and 404.html', function() {
        assert.strictEqual(htmlFiles.length, 60);
    });

    it('opensearch.xml is well-formed XML with the required elements', function() {
        assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
        assert.ok(xml.includes('<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">'));
        assert.ok(xml.trimEnd().endsWith('</OpenSearchDescription>'));
        assert.ok(xml.includes('<ShortName>Tic Tac Pro</ShortName>'));
        assert.ok(xml.includes('<InputEncoding>UTF-8</InputEncoding>'));
        // Balanced tags for every element used.
        for (const tag of ['OpenSearchDescription', 'ShortName', 'Description', 'InputEncoding', 'Image', 'Url']) {
            const open = (xml.match(new RegExp(`<${tag}[ >]`, 'g')) || []).length;
            const close = (xml.match(new RegExp(`</${tag}>`, 'g')) || []).length;
            const selfClosed = (xml.match(new RegExp(`<${tag}[^>]*/>`, 'g')) || []).length;
            assert.strictEqual(open - selfClosed, close, tag + ' tags must balance');
        }
    });

    it('the description names the live variant count', function() {
        const count = htmlFiles.length - 2; // minus index and 404
        assert.ok(xml.includes(`collection of ${count} tic tac toe variants`),
            'opensearch description must state the current variant count');
    });

    it('the search template targets the catalog root with ?q={searchTerms}', function() {
        assert.ok(xml.includes(`<Url type="text/html" template="${BASE}?q={searchTerms}"/>`));
        // The target really consumes that parameter.
        assert.ok(read('index.html').includes("params.get('q')"),
            'index.html must read the q parameter the template fills');
    });

    it('the icon in the description is the site favicon.ico and exists', function() {
        assert.ok(xml.includes(`<Image width="16" height="16" type="image/x-icon">${BASE}favicon.ico</Image>`));
        assert.ok(fs.existsSync(path.join(root, 'favicon.ico')), 'favicon.ico must exist');
    });

    it('the description declares both icon sizes embedded in favicon.ico (16 and 32)', function() {
        // favicon.ico embeds two PNG entries (16x16 and 32x32, verified
        // from its directory below); the description previously declared
        // only the 16x16 size, so browsers could not pick the sharper
        // 32x32 entry for high-density displays.
        assert.ok(xml.includes(`<Image width="32" height="32" type="image/x-icon">${BASE}favicon.ico</Image>`),
            'opensearch.xml must declare the 32x32 icon size too');
        const ico = fs.readFileSync(path.join(root, 'favicon.ico'));
        assert.strictEqual(ico.readUInt16LE(2), 1, 'favicon.ico must be an ICO file');
        const count = ico.readUInt16LE(4);
        const sizes = [];
        for (let i = 0; i < count; i++) {
            const entry = 6 + i * 16;
            sizes.push([ico[entry] || 256, ico[entry + 1] || 256]);
        }
        assert.deepStrictEqual(sizes, [[16, 16], [32, 32]],
            'favicon.ico must embed exactly the 16x16 and 32x32 entries the description declares');
        // Every declared Image size must be one of the embedded entries.
        for (const m of xml.matchAll(/<Image width="(\d+)" height="(\d+)"/g)) {
            assert.ok(sizes.some(([w, h]) => w === Number(m[1]) && h === Number(m[2])),
                `declared icon size ${m[1]}x${m[2]} must be embedded in favicon.ico`);
        }
    });

    it('every page carries exactly one rel="search" link with the exact markup', function() {
        for (const file of htmlFiles) {
            const html = read(file);
            const links = [...html.matchAll(/<link\b[^>]*\brel="search"[^>]*>/g)].map(m => m[0]);
            assert.strictEqual(links.length, 1, file + ': exactly one <link rel="search"> required');
            assert.strictEqual(links[0], SEARCH_LINK, file + ': search link markup must match the shared form');
        }
    });

    it('the search link sits in the head, after the sitemap link', function() {
        for (const file of htmlFiles) {
            const html = read(file);
            const sitemapAt = html.indexOf('rel="sitemap"');
            const searchAt = html.indexOf('rel="search"');
            const headEnd = html.indexOf('</head>');
            assert.ok(sitemapAt !== -1 && searchAt > sitemapAt && searchAt < headEnd,
                file + ': search link must follow the sitemap link inside <head>');
        }
    });
});
