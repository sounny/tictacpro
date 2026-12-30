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
// every page (index + 60 games + 404) discovers it with exactly one
// <link rel="search"> pointing at the canonical absolute URL. The
// description also carries the optional LongName (the descriptive
// form of ShortName, capped at 48 characters by the spec) and Tags,
// both tied to the live variant count / subject below. It also
// declares the search's Language (en), matching every page's
// lang="en", the manifest's lang and humans.txt's Language line,
// so engines do not have to guess the results' language. It also
// declares the search's OutputEncoding (UTF-8), matching its
// InputEncoding and every page's charset meta, so engines know
// the encoding of the results they receive back. It also declares
// the search's Developer (Sounny), matching every page's author
// meta and humans.txt's Creator line, so engines can credit the
// person who built the catalog search. It also declares AdultContent
// false: every variant is an all-ages tic tac toe game, so engines
// can safely surface the catalog search without an adult filter.
// It also declares SyndicationRight open: the collection is openly
// licensed (ISC, LICENSE in the repo root, linked from every page
// with rel="license") and robots.txt allows all crawling, so search
// providers may syndicate the catalog search results freely.
// It also declares an Attribution crediting the copyright holder
// named in that same LICENSE, so engines that display the results
// can credit Tic Tac Pro and Sounny as the spec intends. Its Image
// entries also come in PNG form: the repo ships dedicated
// icon-16.png / icon-32.png files (the same PNG icons every page
// links), so engines that prefer PNG over ICO get a real PNG at
// each declared size instead of only the ICO container. It also
// carries a self-referencing Url (rel="self", type
// application/opensearchdescription+xml) pointing at its own
// canonical URL, so engines that fetched the description from a
// mirror or an old address can find and refresh the current one.
// It also carries an example Query (role="example",
// searchTerms="classic"), so engines can show a sample search that
// is guaranteed to match a real game in the catalog.
function read(file) {
    return fs.readFileSync(path.join(root, file), 'utf8');
}

const htmlFiles = fs.readdirSync(root).filter(f => f.endsWith('.html')).sort();
const xml = read('opensearch.xml');

describe('OpenSearch — the catalog search declared for browsers', function() {
    it('covers index, all 60 game pages and 404.html', function() {
        assert.strictEqual(htmlFiles.length, 62);
    });

    it('opensearch.xml is well-formed XML with the required elements', function() {
        assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
        assert.ok(xml.includes('<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">'));
        assert.ok(xml.trimEnd().endsWith('</OpenSearchDescription>'));
        assert.ok(xml.includes('<ShortName>Tic Tac Pro</ShortName>'));
        assert.ok(xml.includes('<InputEncoding>UTF-8</InputEncoding>'));
        // Balanced tags for every element used.
        for (const tag of ['OpenSearchDescription', 'ShortName', 'LongName', 'Description', 'Tags', 'InputEncoding', 'OutputEncoding', 'Language', 'Developer', 'AdultContent', 'SyndicationRight', 'Attribution', 'Image', 'Url', 'Query']) {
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

    it('the LongName expands the ShortName, stays within 48 characters and names the live variant count', function() {
        // OpenSearch LongName is the descriptive form of ShortName shown
        // where space allows; the spec caps it at 48 characters. It was
        // missing, so engines only ever had the 11-character ShortName.
        const m = xml.match(/<LongName>([^<]+)<\/LongName>/);
        assert.ok(m, 'opensearch.xml must carry a LongName');
        assert.ok(m[1].startsWith('Tic Tac Pro'), 'LongName must expand the ShortName');
        assert.ok(m[1].length > 'Tic Tac Pro'.length, 'LongName must say more than the ShortName');
        assert.ok(m[1].length <= 48, 'LongName must fit the 48-character OpenSearch limit');
        const count = htmlFiles.length - 2; // minus index and 404
        assert.ok(m[1].includes(`${count} Tic Tac Toe Variants`),
            'LongName must state the current variant count');
    });

    it('the Tags are unique space-separated single words naming the game', function() {
        const m = xml.match(/<Tags>([^<]+)<\/Tags>/);
        assert.ok(m, 'opensearch.xml must carry Tags');
        const tags = m[1].split(' ');
        assert.ok(tags.length >= 3, 'Tags must carry at least three words');
        assert.deepStrictEqual([...new Set(tags)], tags, 'Tags must not repeat a word');
        for (const tag of tags) {
            assert.ok(/^[a-z]+$/.test(tag), `tag "${tag}" must be one lowercase word`);
        }
        assert.ok(tags.includes('toe') && tags.includes('variants'),
            'Tags must name the game and the variant collection');
    });

    it('the Language is en, matching every page, the manifest and humans.txt', function() {
        const m = xml.match(/<Language>([^<]+)<\/Language>/g);
        assert.ok(m, 'opensearch.xml must carry a Language element');
        assert.strictEqual(m.length, 1, 'opensearch.xml must carry exactly one Language element');
        assert.strictEqual(m[0], '<Language>en</Language>');
        // The declared language must be the site's language everywhere else.
        for (const file of htmlFiles) {
            assert.ok(read(file).includes('<html lang="en"'),
                file + ': page language must match the OpenSearch Language');
        }
        const manifest = JSON.parse(read('manifest.webmanifest'));
        assert.strictEqual(manifest.lang, 'en', 'manifest lang must match the OpenSearch Language');
        assert.ok(read('humans.txt').includes('Language: English'),
            'humans.txt Language must match the OpenSearch Language');
        assert.ok(read('security.txt').includes('Preferred-Languages: en'),
            'security.txt Preferred-Languages must match the OpenSearch Language');
    });

    it('the OutputEncoding is UTF-8, matching the InputEncoding and every page charset', function() {
        const m = xml.match(/<OutputEncoding>([^<]+)<\/OutputEncoding>/g);
        assert.ok(m, 'opensearch.xml must carry an OutputEncoding element');
        assert.strictEqual(m.length, 1, 'opensearch.xml must carry exactly one OutputEncoding element');
        assert.strictEqual(m[0], '<OutputEncoding>UTF-8</OutputEncoding>');
        assert.ok(xml.includes('<InputEncoding>UTF-8</InputEncoding>'),
            'OutputEncoding must match the declared InputEncoding');
        for (const file of htmlFiles) {
            assert.ok(read(file).includes('<meta charset="UTF-8">'),
                file + ': page charset must match the OpenSearch OutputEncoding');
        }
    });

    it('the Developer is Sounny, matching every page author meta and humans.txt', function() {
        const m = xml.match(/<Developer>([^<]+)<\/Developer>/g);
        assert.ok(m, 'opensearch.xml must carry a Developer element');
        assert.strictEqual(m.length, 1, 'opensearch.xml must carry exactly one Developer element');
        assert.strictEqual(m[0], '<Developer>Sounny</Developer>');
        // The declared developer must be the author credited everywhere else.
        for (const file of htmlFiles) {
            assert.ok(read(file).includes('<meta name="author" content="Sounny">'),
                file + ': page author must match the OpenSearch Developer');
        }
        assert.ok(read('humans.txt').includes('Creator: Sounny'),
            'humans.txt Creator must match the OpenSearch Developer');
    });

    it('the AdultContent is false, since every variant is an all-ages game', function() {
        const m = xml.match(/<AdultContent>([^<]+)<\/AdultContent>/g);
        assert.ok(m, 'opensearch.xml must carry an AdultContent element');
        assert.strictEqual(m.length, 1, 'opensearch.xml must carry exactly one AdultContent element');
        assert.strictEqual(m[0], '<AdultContent>false</AdultContent>');
        // The collection really is all-ages: the manifest files it
        // under games/entertainment and no page carries an adult rating.
        const manifest = JSON.parse(read('manifest.webmanifest'));
        assert.deepStrictEqual(manifest.categories, ['games', 'entertainment'],
            'manifest categories must stay all-ages games/entertainment');
        for (const file of htmlFiles) {
            assert.ok(!/rating[^>]*adult/i.test(read(file)),
                file + ': no page may carry an adult rating while AdultContent is false');
        }
    });

    it('the SyndicationRight is open, since the collection is openly licensed and crawlable', function() {
        const m = xml.match(/<SyndicationRight>([^<]+)<\/SyndicationRight>/g);
        assert.ok(m, 'opensearch.xml must carry a SyndicationRight element');
        assert.strictEqual(m.length, 1, 'opensearch.xml must carry exactly one SyndicationRight element');
        assert.strictEqual(m[0], '<SyndicationRight>open</SyndicationRight>');
        // The collection really is open: the repo ships an ISC LICENSE
        // that every page links with rel="license", and robots.txt
        // allows all agents to crawl everything.
        const license = read('LICENSE');
        assert.ok(license.startsWith('ISC License'), 'LICENSE must be the ISC license');
        for (const file of htmlFiles) {
            assert.ok(read(file).includes('<link rel="license" href="LICENSE">'),
                file + ': page license link must back the open syndication right');
        }
        assert.ok(read('robots.txt').includes('Allow: /'),
            'robots.txt must allow crawling while SyndicationRight is open');
    });

    it('the Attribution credits Sounny under the ISC License named in LICENSE', function() {
        const m = xml.match(/<Attribution>([^<]+)<\/Attribution>/g);
        assert.ok(m, 'opensearch.xml must carry an Attribution element');
        assert.strictEqual(m.length, 1, 'opensearch.xml must carry exactly one Attribution element');
        assert.strictEqual(m[0], '<Attribution>Search results from Tic Tac Pro, © 2025-2026 Sounny, ISC License</Attribution>');
        // The credit must match the copyright holder and license in
        // the repo's own LICENSE file.
        const license = read('LICENSE');
        assert.ok(license.includes('Copyright (c) 2025-2026 Sounny'),
            'LICENSE copyright line must back the OpenSearch Attribution');
        assert.ok(license.startsWith('ISC License'),
            'LICENSE must be the ISC license the Attribution names');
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

    it('the description also offers PNG icons at both sizes, backed by real PNG files', function() {
        assert.ok(xml.includes(`<Image width="16" height="16" type="image/png">${BASE}icon-16.png</Image>`),
            'opensearch.xml must declare the 16x16 PNG icon');
        assert.ok(xml.includes(`<Image width="32" height="32" type="image/png">${BASE}icon-32.png</Image>`),
            'opensearch.xml must declare the 32x32 PNG icon');
        // Each declared PNG must exist and really be a PNG of that size
        // (signature + IHDR width/height, big-endian at bytes 16/20).
        for (const [file, size] of [['icon-16.png', 16], ['icon-32.png', 32]]) {
            const png = fs.readFileSync(path.join(root, file));
            assert.deepStrictEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10],
                file + ' must carry the PNG signature');
            assert.strictEqual(png.readUInt32BE(16), size, file + ' IHDR width must match its declared size');
            assert.strictEqual(png.readUInt32BE(20), size, file + ' IHDR height must match its declared size');
        }
        // The declared PNGs are the same icons every page links.
        for (const file of htmlFiles) {
            const html = read(file);
            assert.ok(html.includes('href="icon-16.png"'), file + ': page must link icon-16.png');
            assert.ok(html.includes('href="icon-32.png"'), file + ': page must link icon-32.png');
        }
    });

    it('the description carries a self-referencing Url at its own canonical URL', function() {
        const self = `<Url type="application/opensearchdescription+xml" rel="self" template="${BASE}opensearch.xml"/>`;
        assert.ok(xml.includes(self), 'opensearch.xml must carry the rel="self" Url');
        assert.strictEqual((xml.match(/rel="self"/g) || []).length, 1,
            'opensearch.xml must carry exactly one rel="self" Url');
        // The self template is the same URL every page's rel="search"
        // link points at, and the file it names really exists.
        assert.ok(SEARCH_LINK.includes(`href="${BASE}opensearch.xml"`),
            'page search links must point at the self Url template');
        assert.ok(fs.existsSync(path.join(root, 'opensearch.xml')), 'opensearch.xml must exist');
        // The results Url stays first and distinct from the self Url.
        assert.ok(xml.indexOf('type="text/html"') < xml.indexOf('rel="self"'),
            'the text/html results Url must precede the self Url');
    });

    it('the description carries exactly one example Query that matches a real game', function() {
        const queries = [...xml.matchAll(/<Query\b[^>]*\/>/g)].map(m => m[0]);
        assert.strictEqual(queries.length, 1, 'opensearch.xml must carry exactly one Query element');
        assert.strictEqual(queries[0], '<Query role="example" searchTerms="classic"/>');
        // The example term must actually find a game through the catalog
        // search: a card heading on index.html contains it (case-insensitive).
        const index = read('index.html').toLowerCase();
        assert.ok(index.includes('tic tac classic'),
            'the example search term must match the Tic Tac Classic card');
        // The example Query follows both Url elements.
        assert.ok(xml.indexOf('<Query') > xml.indexOf('rel="self"'),
            'the example Query must follow the Url elements');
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
