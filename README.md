# InstaTime blog (Stage 1)

Express + EJS + SQLite. Blog pages, SEO files, AdSense-ready layout, and the Telegram verification API.

## Run locally / on the VPS
    cp .env.example .env        # then edit it
    npm install
    npm run seed                # 4 categories + 10 SAMPLE posts (replace them!)
    npm start                   # listens on 127.0.0.1:3000

Generate the bot key:  `openssl rand -hex 32`  and put the SAME value in the bot's `BLOG_API_KEY`.

## Check the API (replace KEY)
    curl -X POST http://127.0.0.1:3000/api/tokens -H "X-API-Key: KEY" -H "Content-Type: application/json" -d '{"telegram_user_id":"123456789"}'
    curl "http://127.0.0.1:3000/api/tokens/<token>?telegram_user_id=123456789" -H "X-API-Key: KEY"
Open `http://127.0.0.1:3000/verify/<token>` in a browser to walk through the steps.

## Verification rules (enforced on the server)
- Token is bound to one Telegram user, expires after TOKEN_TTL_MINUTES, 3 steps in order.
- Each step needs ~15 s on the page; the whole run needs at least VERIFY_MIN_SECONDS.
- Verify pages have no ads and no ad-click requirement.
- Max MAX_TOKENS_PER_USER_HOUR tokens per user per hour. Tokens are deleted after 7 days.

## Files
src/tokens.js holds all verification rules. src/routes/api.js is the bot API. src/routes/verify.js is the user pages.
nginx/instatime.conf and ecosystem.config.js are for the VPS (full guide comes in Stage 2).

## Not built yet (Stage 2)
Admin panel (posts, images, AdSense settings), full VPS deployment guide, AdSense checklist.
