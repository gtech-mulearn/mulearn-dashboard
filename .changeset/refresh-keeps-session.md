---
"mulearn-dashboard": patch
---

Stay signed in when renewing the session fails for a temporary reason (no connection, a timeout, or the server briefly unavailable). The page tries once more, then shows an error with a retry, instead of signing you out of every tab. This holds when a page first loads too: you see a "can't reach sign-in" page with a link to try again. A slow renewal in one tab no longer signs out the other tabs either.
