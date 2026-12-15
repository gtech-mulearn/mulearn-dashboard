---
"mulearn-dashboard": patch
---

**Clearer messages when the server is slow or down.** When a page can't load because the server took too long, it now says "This is taking too long. Please try again." instead of a raw error. When a save or other change takes too long, it says "This is taking longer than expected. It may still go through: check before trying again.", so you don't create something twice. When the server is down for a moment (a 502), a page says "The server is unavailable. Try again in a moment." and retries on its own as before; a change says it may still have gone through. Looking up states, districts, colleges and schools in forms counts as loading, so a slow lookup gets the "try again" message. Long calls such as reports and uploads keep their longer limit.
