# "Find Odyssey of Music on" box

The homepage box (under the Meet the Producer video) is rendered by platforms.js
from data/platforms.json.

## Add a platform
1. Open data/platforms.json and add one object to "platforms":

       {"name": "Apple Podcasts", "category": "Podcast", "url": "https://podcasts.apple.com/...", "status": "live", "date_verified": "2026-12-20"}

   - "category" is "Podcast" or "Radio" (a new category name creates a new group).
   - Only entries with "status": "live" and a non-empty "url" are shown.
     Use "pending" or "unverified" to record a listing that is not confirmed yet.
   - Check the URL first: it must load and show Odyssey of Music or OdysseyofMusic.com Radio.
2. To move a pending entry live, change its "status" to "live" and fill in "url" and "date_verified".
3. Bump the cache value on data/platforms.json?v=... inside platforms.js
   (and on platforms.js?v=... in index.html if platforms.js changed), then commit and push to main.
