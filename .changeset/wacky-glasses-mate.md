---
"mulearn-dashboard": patch
---

**Intern task karma review fixes** — Manage Interns → Tasks → Review now saves the chosen status and remark before "Verify & Award Karma". Before, only the karma was sent, so a task could end up verified with its old status. Saving the review again later then silently took the karma back. Changing the status of a verified task now asks for confirmation first, since that removes the awarded karma. Verified tasks show their awarded karma read-only instead of an editable field and a Verify button that always failed. Karma must be a whole number of 0 or more.
