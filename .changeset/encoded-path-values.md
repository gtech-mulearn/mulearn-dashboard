---
"mulearn-dashboard": patch
---

**Safer page addresses.** An address whose path holds an encoded `/`, `?`, `#` or `\` (`%2F`, `%3F`, `%23`, `%5C`) now shows "This address isn't valid." instead of opening the page. Ids and slugs never hold these. A muid can, when the full name it was made from holds one: such a person's profile and μJourney pages now show that message too (the profile page didn't open before either). A location search is now encoded, so one that holds `&`, `+` or `#` reaches the server whole: before, `&` cut it, `+` became a space and `#` stopped it being sent.
