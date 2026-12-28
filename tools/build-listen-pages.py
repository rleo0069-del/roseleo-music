#!/usr/bin/env python3
"""Build the /listen/ landing pages (category pages, podcast, radio, all songs, index).
Reads data/songs.json (same slug rules as build-song-pages.py). No children's music:
only songs that belong to a catalog category are listed; books/ads/personal tracks are skipped.
Usage: python3 tools/build-listen-pages.py
"""
import html, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util
spec = importlib.util.spec_from_file_location('bsp', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build-song-pages.py'))
bsp = importlib.util.module_from_spec(spec); spec.loader.exec_module(bsp)

ROOT = bsp.ROOT; SITE = 'https://odysseyofmusic.com'; V = '20261214j'
RADIO = 'https://stream.casthost.net/listen/odyssey_of_music/radio.mp3'
EXCLUDE_TITLES = {'rose says hello', 'big happy adventure', 'cloud imagination song', 'teach children', 'mr crabs'}
CATS = [
 ('dance-edm-techno', 'Dance / EDM / Techno', 'dance-edm-techno', 'Pulsing dance, EDM and techno tracks by Rose Marie Leo: driving beats, synth builds and fast-moving energy.'),
 ('romantic', 'Romantic', 'romantic', 'Romantic songs by Rose Marie Leo: heartfelt ballads, love songs and tender melodies.'),
 ('space', 'Space', 'space', 'Space songs by Rose Marie Leo: rocket-fueled anthems about the cosmos, starships, physics and the stars.'),
 ('ai-si', 'AI / SI', 'ai-si', 'AI and SI songs by Rose Marie Leo: music about artificial and synthetic intelligence, robots and the future of mind and machine.'),
 ('holiday-music', 'Holiday Music', 'holiday-music', 'Holiday music by Rose Marie Leo: seasonal songs with a space-age twist.'),
 ('slop-hack', 'Slop / Hack', 'slop-hack', 'Slop core and hack songs by Rose Marie Leo: playful, quirky, code-and-simulation themed tracks.'),
 ('period-romance', 'Period Romance', 'period-romance', 'Period romance songs by Rose Marie Leo: love stories with a classical, historical feel.'),
]
e = html.escape
def norm(t): return re.sub(r'[^a-z0-9]', '', (t or '').lower())

songs = json.load(open(os.path.join(ROOT, 'data/songs.json')))
bsp.add_slugs(songs)
def is_music(s):
    """Same rule as the homepage catalog: music entries only (no books, no ads), no children's songs."""
    if s.get("section") in ("ads", "books") or s.get("genre") == "Free ads": return False
    if s['title'].strip().lower() in EXCLUDE_TITLES: return False
    return True
def ok(s):
    # category pages list only songs that belong to a catalog category
    return is_music(s) and bool(s.get('categories'))
live = [s for s in songs if ok(s)]
# All songs A-Z lists the whole current music catalog, like the homepage All Songs list
# (includes songs without a category and both Threads of Forever entries).
catalog = [s for s in songs if is_music(s)]

def exists(p): return bool(p) and not p.startswith('http') and os.path.exists(os.path.join(ROOT, p))
def cover(s):
    if exists(s.get('cover')): return '/' + s['cover']
    y = bsp.yt_id(s.get('youtube'))
    if y: return f'https://i.ytimg.com/vi/{y}/hqdefault.jpg'
    return f'/assets/share/{s["slug"]}.jpg'
def dedupe(lst):
    best = {}
    for s in lst:
        k = norm(s['title'])
        if k not in best or (exists(s.get('audio')) and not exists(best[k].get('audio'))): best[k] = s
    return sorted(best.values(), key=lambda s: s['title'].lower())

def head(title, desc, path, img='/assets/og-card-2026.jpg', typ='website'):
    url = f'{SITE}{path}'; t = e(title); d = e(desc); i = SITE + img
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t}</title>
<meta name="description" content="{d}">
<link rel="canonical" href="{url}">
<meta property="og:site_name" content="Odyssey of Music"><meta property="og:type" content="{typ}">
<meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{e(i)}"><meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{t}"><meta name="twitter:description" content="{d}"><meta name="twitter:image" content="{e(i)}">
<meta name="theme-color" content="#05040d"><link rel="icon" href="/assets/oom-logo.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css?v={V}"><link rel="stylesheet" href="/listen/listen.css?v={V}">
</head><body class="lp">
'''
NAV = f'''<nav class="lnav" aria-label="Listen"><a href="{SITE}/">← odysseyofmusic.com</a> · <a href="/listen/">Listen</a> · <a href="/listen/radio/">Radio</a> · <a href="/listen/podcast/">Podcast</a> · <a href="/listen/all-songs/">All songs</a> · <a href="/grokapedia/how-to-win-modeling-contracts.html">About Producer</a></nav>'''
FOOT = f'''<footer class="lfoot"><p>© Rose Marie Leo · <a href="{SITE}/">Odyssey of Music</a></p></footer></body></html>
'''
def hero(h, sub, kicker='Odyssey of Music'):
    return f'<header class="lhero"><p class="kick">{e(kicker)}</p><h1>{e(h)}</h1><p class="bio">{e(sub)}</p></header>'
def card(s):
    t = e(s['title']); sl = s['slug']; sub = s.get('subtitle') or ''
    au = f'<audio controls preload="none" src="/{e(s["audio"])}"></audio>' if exists(s.get('audio')) else ''
    more = f'<a class="btn" href="/song/{sl}/">{"Open song page" if au else "Listen"}</a>'
    return f'<article class="card sc"><a class="cover" href="/song/{sl}/"><img src="{e(cover(s))}" alt="{t} cover art" loading="lazy" width="320" height="320"></a><div class="body"><h3><a href="/song/{sl}/">{t}</a></h3>' + (f'<p class="sub">{e(sub)}</p>' if sub and sub.lower()!=s['title'].lower() else '') + f'<p class="meta">{e(s.get("duration") or "")}</p>{au}{more}</div></article>'
def write(path, content):
    p = os.path.join(ROOT, path.strip('/'), 'index.html'); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w').write(content); return path

pages = []
# category pages
cat_counts = {}
for cid, name, img, desc in CATS:
    lst = dedupe([s for s in live if cid in s['categories']]); cat_counts[cid] = len(lst)
    first = next((s for s in lst), None)
    title = f'{name} Songs by Rose Marie Leo · Odyssey of Music'
    d = f'{desc} {len(lst)} songs to play free on Odyssey of Music.'
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'MusicPlaylist', 'name': f'{name} · Odyssey of Music', 'url': f'{SITE}/listen/{cid}/', 'byArtist': {'@type': 'MusicGroup', 'name': 'Rose Marie Leo'}, 'numTracks': len(lst), 'track': [{'@type': 'MusicRecording', 'name': s['title'], 'url': f'{SITE}/song/{s["slug"]}/'} for s in lst]})
    h = head(title, d, f'/listen/{cid}/', f'/assets/catcovers/{img}.jpg') + f'<script type="application/ld+json">{ld}</script>\n' + NAV + hero(f'{name}', f'{desc} {len(lst)} songs.', 'Song category') + '<main class="lmain"><div class="grid lgrid">' + ''.join(card(s) for s in lst) + '</div><p class="back"><a class="btn" href="/listen/">← All Listen pages</a> <a class="btn" href="' + SITE + '/">Full catalog at odysseyofmusic.com</a></p></main>' + FOOT
    pages.append(write(f'/listen/{cid}/', h))
# all songs
allv = sorted(catalog, key=lambda s: (s['title'].lower(), s['slug']))
d = f'Every song in the Odyssey of Music catalog by Rose Marie Leo, A to Z: {len(allv)} original songs across dance, romantic, space, AI, holiday and more.'
h = head('All Songs A–Z · Rose Marie Leo · Odyssey of Music', d, '/listen/all-songs/') + NAV + hero('All Songs, A–Z', d, 'Catalog') + '<main class="lmain"><div class="grid lgrid">' + ''.join(card(s) for s in allv) + f'</div><p class="back"><a class="btn" href="{SITE}/">Full catalog at odysseyofmusic.com</a></p></main>' + FOOT
pages.append(write('/listen/all-songs/', h))
# radio
d = 'Listen live to Odyssey of Music Radio, the 24/7 stream of original songs by Rose Marie Leo. Press play and let the music run.'
h = head('Odyssey of Music Radio · Listen Live 24/7', d, '/listen/radio/') + NAV + hero('Odyssey of Music Radio', 'Original songs by Rose Marie Leo, streaming live 24 hours a day.', 'Listen live') + f'''<main class="lmain narrow"><section class="panelx"><p class="onair"><i></i> ON AIR 24/7</p><audio controls preload="none" src="{RADIO}"></audio><p><a class="btn big" href="{RADIO}" target="_blank" rel="noopener">Listen Live ↗</a></p><p class="mu">If the player does not start, press Listen Live to open the stream in a new tab.</p></section><p class="back"><a class="btn" href="/listen/podcast/">Podcast</a> <a class="btn" href="/listen/all-songs/">Browse all songs</a> <a class="btn" href="{SITE}/">odysseyofmusic.com</a></p></main>''' + FOOT
pages.append(write('/listen/radio/', h))
# podcast
EP = 'https://www.spreaker.com/episode/why-odyssey-of-music-an-interview-with-rose-marie-leo--77070410'
links = [('Spreaker (episode)', EP), ('Spotify', 'https://open.spotify.com/show/5md5Aa9BH9yxAGzP9MgUIH'), ('Podcast Addict', 'https://podcastaddict.com/podcast/odyssey-of-music/7444251'), ('Podchaser', 'https://www.podchaser.com/podcasts/odyssey-of-music-6710352'), ('Spreaker (show)', 'https://www.spreaker.com/podcast/odyssey-of-music--7702988')]
d = 'The Odyssey of Music podcast: meet the producer, Rose Marie Leo, in a short interview about music, AI and building a catalog of about a hundred songs. Listen on Spotify, Spreaker, Podcast Addict and Podchaser.'
ld = json.dumps({'@context': 'https://schema.org', '@type': 'PodcastSeries', 'name': 'Odyssey of Music', 'url': f'{SITE}/listen/podcast/', 'author': {'@type': 'Person', 'name': 'Rose Marie Leo'}, 'webFeed': 'https://www.spreaker.com/show/7702988/episodes/feed'})
h = head('Odyssey of Music Podcast · Interview with Rose Marie Leo', d, '/listen/podcast/') + f'<script type="application/ld+json">{ld}</script>\n' + NAV + hero('Odyssey of Music Podcast', 'Meet the producer behind Odyssey of Music.', 'Podcast') + f'''<main class="lmain narrow"><section class="panelx"><h2>Latest episode</h2><h3>Why Odyssey of Music? An Interview with Rose Marie Leo</h3><p>A short interview with the producer behind Odyssey of Music, Rose Marie Leo, on her career, how Grok AI became her door into making music, and about a hundred songs and counting.</p><iframe title="Why Odyssey of Music? An Interview with Rose Marie Leo" src="https://widget.spreaker.com/player?episode_id=77070410&theme=dark&playlist=false&chapters-image=true" width="100%" height="200" frameborder="0" loading="lazy"></iframe><p><a class="btn big" href="{EP}" target="_blank" rel="noopener">Listen on Spreaker ↗</a></p></section><section class="panelx"><h2>Find the podcast on</h2><ul class="plat">''' + ''.join(f'<li><a class="btn" href="{u}" target="_blank" rel="noopener">{e(n)} ↗</a></li>' for n, u in links) + f'''</ul></section><p class="back"><a class="btn" href="/listen/radio/">Listen Live radio</a> <a class="btn" href="{SITE}/">odysseyofmusic.com</a></p></main>''' + FOOT
pages.append(write('/listen/podcast/', h))
# index
tiles = ''.join(f'<a class="lt" href="/listen/{cid}/"><img src="/assets/catcovers/{img}.jpg" alt="" loading="lazy" width="200" height="200"><b>{e(name)}</b><span>{cat_counts[cid]} songs</span></a>' for cid, name, img, _ in CATS)
tiles += '<a class="lt" href="/listen/radio/"><span class="ico">📡</span><b>Radio · Listen Live</b><span>24/7 stream</span></a><a class="lt" href="/listen/podcast/"><span class="ico">🎙️</span><b>Podcast</b><span>Interview with the producer</span></a><a class="lt" href="/listen/all-songs/"><span class="ico">🎵</span><b>All songs A–Z</b><span>' + str(len(allv)) + ' songs</span></a>'
d = 'Listen to Odyssey of Music by Rose Marie Leo: songs by category, the 24/7 Listen Live radio, and the podcast.'
h = head('Listen · Odyssey of Music by Rose Marie Leo', d, '/listen/') + NAV + hero('Listen', d, 'Odyssey of Music') + f'<main class="lmain"><div class="ltiles">{tiles}</div></main>' + FOOT
pages.append(write('/listen/', h))

css = '''body.lp{padding-bottom:30px}
.lnav{text-align:center;padding:14px 12px;font-size:.9rem;color:var(--mu)}.lnav a{text-decoration:none;white-space:nowrap}
.lhero{text-align:center;padding:14px 18px 6px}.lhero h1{font-size:clamp(2.2rem,7vw,4rem)}.kick{font-family:ui-monospace,monospace;font-size:.75rem;letter-spacing:.16em;text-transform:uppercase;color:#FFD400;margin:0 0 6px}
.lmain{max-width:1100px;margin:0 auto;padding:10px 16px 24px}.lmain.narrow{max-width:760px}
.lgrid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px}
.sc .body{padding:10px 12px 12px}.sc h3{font-size:1rem;margin:0 0 4px}.sc h3 a{text-decoration:none;color:var(--tx)}.sc .sub{margin:0 0 4px;color:var(--mu);font-size:.8rem;font-style:italic}.sc .meta{margin:0 0 6px;color:var(--mu);font-size:.8rem}.sc audio{width:100%;height:34px;margin:2px 0 8px;display:block}
.btn{display:inline-block;background:#1d1840;color:var(--tx);border:1px solid #3a3366;border-radius:999px;padding:6px 14px;font-size:.85rem;text-decoration:none}.btn:hover{border-color:var(--acc)}.btn.big{padding:12px 22px;font-size:1.05rem;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#120d2a;border:0;font-weight:600}
.back{text-align:center;margin:26px 0}.panelx{background:var(--card);border:1px solid #2a2450;border-radius:16px;padding:20px;margin:14px 0;text-align:center}.panelx audio{width:100%}.panelx h2{margin:0 0 8px;font-family:'Cormorant Garamond',serif}.mu{color:var(--mu);font-size:.85rem}
.onair{font-family:ui-monospace,monospace;letter-spacing:.14em;color:#ff7eb6}.onair i{display:inline-block;width:10px;height:10px;border-radius:50%;background:#ff3b6b;margin-right:6px}
.plat{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.ltiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:16px}.lt{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;background:var(--card);border:1px solid #2a2450;border-radius:16px;padding:12px;text-decoration:none;color:var(--tx)}.lt:hover{border-color:var(--acc)}.lt img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px}.lt .ico{font-size:3.5rem;aspect-ratio:1;display:flex;align-items:center}.lt span{color:var(--mu);font-size:.8rem}
.lfoot{text-align:center;color:var(--mu);padding:10px;font-size:.85rem}
'''
open(os.path.join(ROOT, 'listen/listen.css'), 'w').write(css)
print(len(pages), 'pages'); [print(' ', p, ) for p in pages]; print(cat_counts)
