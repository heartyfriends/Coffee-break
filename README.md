# Coffee Break - Thought of the Day 心的朋友有感而发

A plain static website for Cloudflare Workers (Static Assets).
No Claude, no login, no database. Visitors can only read it.
Only people with write access to this GitHub repository can change it.

## Files
- `public/index.html`, `style.css`, `app.js`: the page (design unchanged)
- `public/posts.json`: ALL your posts. Edit this file to add, change or delete posts
- `public/images/`: logo and post photos
- `public/_headers`: security headers
- `wrangler.jsonc`: Cloudflare config (set `name` to your existing Worker name)

## Add a new post (GitHub website only)
1. Upload your photo into `public/images/` (e.g. `post-2.jpg`, under about 500 KB).
2. Open `public/posts.json`, click the pencil icon, and add a block at the top of the list:
   ```json
   {
     "id": "p2",
     "text": "Your thought of the day",
     "by": "Heartyfriends Studio 心的朋友",
     "img": "images/post-2.jpg",
     "date": "2026-12-20T09:00:00.000Z"
   }
   ```
   Put a comma between blocks. Use `"img": ""` for a post without a photo.
3. Click **Commit changes**. Cloudflare redeploys automatically if Git integration is on.

To edit a post, change its text in `posts.json`. To delete it, remove its block.

## Keep it owner-only
- Turn on two-factor login for your GitHub account.
- Only add collaborators you trust. Optional: Settings > Branches > protect `main`.
