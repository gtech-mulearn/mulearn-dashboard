# mulearn-dashboard

## 5.9.0

### Minor Changes

- [#675](https://github.com/gtech-mulearn/mulearn-dashboard/pull/675) [`e4ae7a4`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/e4ae7a4aac3e2de6c8f410558d216c1d047681db) Thanks [@awindsr](https://github.com/awindsr)! - **Mobile app versions** — Admins set the latest and minimum version and the store link for the Android and iOS apps under System → Features. People below the latest version see a dismissible "Update available"; people below the minimum must update before they can use the app.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Leaderboard search** — search students by name or MUID and colleges by name or code, and page through the full leaderboard beyond the top ranks. The top-three podium stays on the first page, while search results show as a simple ranked list. A clear message tells you when nothing matches your search.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Onboarding tour** — a new guided tour for students, interns, mentors, companies and campus, district and zonal leads, with page-by-page walkthroughs you can replay anytime using "Take a Tour" or "Tour this page". Each role sees only the features it has access to, from problem statements and collaboration invites to company tools and Weekly Twitches. It also works on mobile and waits for slower pages to load before pointing things out.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Problem statements** — admins can post a statement as µLearn, a verified company or a community, and credit the person who curated and supported it, who gets notified. Skills are now picked from a searchable list when writing a statement. A company that a statement is posted for gets notified and can edit and publish it, while community statements appear under the community's name. Admins can also add new skills if the one they need isn't listed.

- [#547](https://github.com/gtech-mulearn/mulearn-dashboard/pull/547) [`d7ae2d9`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d7ae2d9f5dd362fb7e131f28451c7ca4f1f1aa91) Thanks [@awindsr](https://github.com/awindsr)! - **Team notifications** — the Notifications management page opens to Admins and to anyone they grant the Push Notifications capability. It covers announcements, mobile push campaigns with searchable audience pickers, an activity log, push copy versions per rule, and an Access tab to grant or revoke the capability. Deleting, sending and cancelling now ask first.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Intern dashboard** — revamped with intern teams and a My Team page, monthly reviews in place of weekly reviews and meeting minutes, timesheets with missing-report tracking, a karma-based leaderboard and karma history, task hashtags, a new profile header and limits on leave requests. The new header shows your level, team, joining date and status, and karma history lists what you earned from tasks, timesheets and monthly reviews. Admins can manage intern teams and reassign interns between them, and leave requests are capped at 30 days, ending within the next 90.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Management search** — find any management module or page from one search box (press `/` to focus, Enter to open the top result), with the sidebar now grouped into collapsible workspaces. The closest matches show first, and the workspace you're in opens automatically. Mentors awaiting approval now see mentor tools as locked until they're approved.

### Patch Changes

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Mentor application** — you can pick up to 5 Interest Groups, and the form now starts from your saved details instead of restoring old browser drafts. When editing or reapplying, outdated entries from an earlier session no longer overwrite your current information.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Profile sharing** — your profile QR code is now created right in your browser, with no external service involved, so it appears instantly. It has the µLearn logo in the centre and can be downloaded as a PNG, logo included, ready to print or share.

- [#722](https://github.com/gtech-mulearn/mulearn-dashboard/pull/722) [`e44db31`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/e44db31949f13bd511ab5c0930bbf1e6e40cc98a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - Interest group learning circles — the circle preview and full list now stay available when your session refreshes, circles move to the right filter as soon as you ask to join, and changing filters always starts from the first page.

- [#654](https://github.com/gtech-mulearn/mulearn-dashboard/pull/654) [`d1cb21f`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d1cb21f782efe67a7d54140369e724252ac3049b) Thanks [@awindsr](https://github.com/awindsr)! - **Campus events type filter** — Campus Management → Events now lists the backend's own event types, and picking one returns that type's events. Before, every type returned nothing, and "Other" could never match.

- [#716](https://github.com/gtech-mulearn/mulearn-dashboard/pull/716) [`d1a42d5`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d1a42d5a358f1743e620a681e8c5c803adcaae6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Mentor Interest Groups** — saved Interest Groups that are no longer active now show in the mentor application and Edit profile as "Inactive IG" or "Unavailable IG", and you can remove them. Before, they were hidden but still counted, so picking 4 could fail with "You can select at most 5 Interest Groups". If the list of Interest Groups can't load, you now see an error with a Retry button instead of an empty dropdown.

- [#720](https://github.com/gtech-mulearn/mulearn-dashboard/pull/720) [`2d067c4`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/2d067c47ca2ee183b58b7df79f1ec30001f8210f) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - Forgot password — improved account privacy by using a neutral confirmation message that does not indicate whether an account exists, with added input validation and clearer guidance on reset link delivery and expiry.

- [#704](https://github.com/gtech-mulearn/mulearn-dashboard/pull/704) [`96b370b`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/96b370bf829ff55f2ecdc7e8c4b89b5820028fcf) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Intern teams activate/deactivate** — Manage Interns → Teams now has a labelled "Deactivate" or "Activate" button in the top-right of each team card, in place of the small Power icon that was easy to miss. Each card also shows a green "Active" or red "Inactive" badge next to the team code. Clicking Deactivate on a team that still has members shows "Reassign the N members before deactivating the team." Before, the deactivate request always failed with an error. Activating and deactivating both ask for confirmation first; activating used to happen straight away. Changing one team no longer locks every other card's button, and inactive cards stay greyed out while their button stays readable.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Tables** — mentor sessions, requests, mentees, opportunities and verification, along with company admins, collaborations and feedback, now share the same table design as the rest of the dashboard. Lists now look and behave the same wherever you are, making them easier to scan.

- [#704](https://github.com/gtech-mulearn/mulearn-dashboard/pull/704) [`96b370b`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/96b370bf829ff55f2ecdc7e8c4b89b5820028fcf) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Intern task karma review fixes** — Manage Interns → Tasks → Review now saves the chosen status and remark before "Verify & Award Karma". Before, only the karma was sent, so a task could end up verified with its old status. Saving the review again later then silently took the karma back. Changing the status of a verified task now asks for confirmation first, since that removes the awarded karma. Verified tasks show their awarded karma read-only instead of an editable field and a Verify button that always failed. Karma must be a whole number of 0 or more.

- [#687](https://github.com/gtech-mulearn/mulearn-dashboard/pull/687) [`6751d10`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/6751d104da52a9586687d8c6918cb46343bb1a6a) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - **Learning circles** — circle cards now show members' profile photos and names instead of placeholder letters. Members without a photo show their initial, and hovering over one shows their full name.

## 5.8.1

### Patch Changes

- [#681](https://github.com/gtech-mulearn/mulearn-dashboard/pull/681) [`cbe1a05`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/cbe1a05829591b701a2d69d351d04b6cf4711479) Thanks [@awindsr](https://github.com/awindsr)! - **Round profile photos** — The profile photo on your profile and mentor profile headers, and in Edit profile, is now a circle, matching the mobile app. The photo cropper shows a round guide, so you can see exactly what will show.

## 5.8.0

### Minor Changes

- [#675](https://github.com/gtech-mulearn/mulearn-dashboard/pull/675) [`e4ae7a4`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/e4ae7a4aac3e2de6c8f410558d216c1d047681db) Thanks [@awindsr](https://github.com/awindsr)! - **Mobile app versions** — Admins set the latest and minimum version and the store link for the Android and iOS apps under System → Features. People below the latest version see a dismissible "Update available"; people below the minimum must update before they can use the app.

## 5.7.1

### Patch Changes

- [#667](https://github.com/gtech-mulearn/mulearn-dashboard/pull/667) [`400df36`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/400df36c081b2924581033b5886f011346014b17) Thanks [@awindsr](https://github.com/awindsr)! - **Notifications page, redone** — announcements, push campaigns, delivery, the activity log, settings and access each have their own tab, so nothing hides below a long list. Announcements open on the live ones, with search, a source filter and paging. Every announcement and push campaign opens to its details, with Edit, Delete, Send now and Cancel at hand.

## 5.7.0

### Minor Changes

- [#547](https://github.com/gtech-mulearn/mulearn-dashboard/pull/547) [`d7ae2d9`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d7ae2d9f5dd362fb7e131f28451c7ca4f1f1aa91) Thanks [@awindsr](https://github.com/awindsr)! - **Team notifications** — the Notifications management page opens to Admins and to anyone they grant the Push Notifications capability. It covers announcements, mobile push campaigns with searchable audience pickers, an activity log, push copy versions per rule, and an Access tab to grant or revoke the capability. Deleting, sending and cancelling now ask first.

## 5.6.1

### Patch Changes

- [#654](https://github.com/gtech-mulearn/mulearn-dashboard/pull/654) [`d1cb21f`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d1cb21f782efe67a7d54140369e724252ac3049b) Thanks [@awindsr](https://github.com/awindsr)! - **Campus events type filter** — Campus Management → Events now lists the backend's own event types, and picking one returns that type's events. Before, every type returned nothing, and "Other" could never match.

## 5.6.0

### Minor Changes

- [#651](https://github.com/gtech-mulearn/mulearn-dashboard/pull/651) [`d1c2c01`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d1c2c018b6d6af9a25d7ef79240a28425de3580d) Thanks [@alvin-dennis](https://github.com/alvin-dennis)! - The interest group limit now depends on learner level: learners below level 5 may select up to three interest groups, and learners at level 5 or above may select up to six.

## 5.5.0

### Minor Changes

- [#529](https://github.com/gtech-mulearn/mulearn-dashboard/pull/529) [`d83c2af`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/d83c2af697824c78e19a4339f9b79a4df7788713) Thanks [@erzer12](https://github.com/erzer12)! - **Achievement bulk issue** — redesigned as clear steps: look up achievement IDs, download and upload the template, then submit. Rows that fail are listed, and files that are too large are rejected with a message.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@Devika123098](https://github.com/Devika123098), [@awindsr](https://github.com/awindsr)! - **Campus tools** — campus leads review the organization links their students submit and can search for, or create, a role while assigning it. Chapter cards show co-leads.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Company management** — admins deactivate and reactivate companies, and open a company's verification document before approving it.

- [#447](https://github.com/gtech-mulearn/mulearn-dashboard/pull/447) [`1820e7e`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/1820e7e6f38f0d5904ca1fe75bd3351e1778f7cb) Thanks [@vedhavk](https://github.com/vedhavk), [@Devika123098](https://github.com/Devika123098)! - **Company analytics** — campus engagement, engagement trends and task analytics.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Company co-administrators** — owners invite teammates by their muLearn ID, up to five seats including pending invites. Invitees accept from their own company page, and co-admins and company mentors see the company pages their role allows.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Collaborations** — companies post a collaboration for any campus or interest group, or invite a specific one, and follow its status. Campus and interest group leads answer invitations or claim open posts from Collaboration Invites.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Impact and feedback** — companies see their reach, ratings and hiring outcomes, read learner feedback and choose whether their public profile shows the impact summary. Learners can rate a company after a job outcome or a company session.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Job approvals** — jobs posted by company mentors wait for an owner or co-admin, who can approve them, request changes with a note, or reject them with a reason. Jobs can also have an application deadline.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Company profile** — public profiles show when a company was verified and its partnerships, owners see how complete their profile is while it is under review, and withdrawn applications get their own tab.

- [#486](https://github.com/gtech-mulearn/mulearn-dashboard/pull/486) [`04c8c6c`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/04c8c6cdbb7c779fe3a4ebe5877cad4c8229876c) Thanks [@vedhavk](https://github.com/vedhavk)! - **Talent pool** — companies keep a shortlist of learners and see talent pool insights they can export.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@vedhavk](https://github.com/vedhavk), [@awindsr](https://github.com/awindsr)! - **Templates** — a redesigned task template editor, and event templates you can start a new event from.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@erzer12](https://github.com/erzer12), [@awindsr](https://github.com/awindsr)! - **Events** — descriptions support formatting and links, with a Read more toggle. Events list their co-owners, organisers see engagement numbers, and events created by company mentors are approved by their company first.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@Devika123098](https://github.com/Devika123098), [@awindsr](https://github.com/awindsr)! - **Interest group sponsorship** — companies ask to sponsor an interest group and admins review the requests. Sponsored groups show their sponsor and impact projects.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - **Job requirements** — a job can require a skill, and learners who miss a requirement see why before they apply.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@awindsr](https://github.com/awindsr), [@Akshayvs-Tech](https://github.com/Akshayvs-Tech)! - **Mentor applications** — apply as a Campus Mentor, choose your weekly availability, edit a pending application, and request a change of interest groups or company for review. An approved mentor stays approved while a newer request is under review.

- [#481](https://github.com/gtech-mulearn/mulearn-dashboard/pull/481) [`7ad5400`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/7ad540011cf193da3e64f50801d18c6b8732da99) Thanks [@Akshayvs-Tech](https://github.com/Akshayvs-Tech), [@awindsr](https://github.com/awindsr)! - **Mentor home** — a profile completion checklist, personal analytics, hours mentored counted from logged sessions, and a switcher in the top bar to move between your learner view and each mentor role.

- [#481](https://github.com/gtech-mulearn/mulearn-dashboard/pull/481) [`7ad5400`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/7ad540011cf193da3e64f50801d18c6b8732da99) Thanks [@Akshayvs-Tech](https://github.com/Akshayvs-Tech), [@awindsr](https://github.com/awindsr)! - **Mentor management** — a mentor roster for admins, and a Deactivated tab to reactivate mentors. Deactivated mentors are told their mentor account is deactivated.

- [#524](https://github.com/gtech-mulearn/mulearn-dashboard/pull/524) [`ce2c4bc`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/ce2c4bc2cc9256e8e2e6580e77bced2193795a6b) Thanks [@Arya3077](https://github.com/Arya3077)! - **Opportunities** — mentors create, publish and close opportunities for learners.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@Arya3077](https://github.com/Arya3077), [@awindsr](https://github.com/awindsr)! - **Mentor sessions** — create a session for an interest group, a campus or a company. Repeating series stop at 50 sessions. Mentees rate sessions from 1 to 5 stars, and a mentor's average shows on their profile and public card.

- [#523](https://github.com/gtech-mulearn/mulearn-dashboard/pull/523) [`bb1ad35`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/bb1ad35aee3318a840eb86c856cff8e78543c0cf) Thanks [@Yadhuthhiyyakat](https://github.com/Yadhuthhiyyakat)! - **Notification center** — a rebuilt bell with an unread count. Mark one, several or all notifications as read, or delete them. Admins can send announcements to everyone from the Notifications page.

- [#528](https://github.com/gtech-mulearn/mulearn-dashboard/pull/528) [`acfc24d`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/acfc24d22e835e8cc086a43047933b5ddab775cf) Thanks [@erzer12](https://github.com/erzer12)! - **Problem statements** — browse real-world challenges, open one for the details, join it and submit your solution. Open challenges are listed first.

- [#527](https://github.com/gtech-mulearn/mulearn-dashboard/pull/527) [`50c7052`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/50c70520dc950f2cb76bb37aaa29d6f89ca03b6c) Thanks [@awindsr](https://github.com/awindsr)! - **Role Verification** — mentor, enabler, college and company verification in one tabbed page for admins. The old verification pages open the matching tab.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@awindsr](https://github.com/awindsr), [@alvin-dennis](https://github.com/alvin-dennis)! - **Task review** — admins request changes on a submitted task and track those tasks in a Changes requested tab. Task lists filter by active and inactive status on the server.

### Patch Changes

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - Company registration saves perks, workplace photos and the verification document correctly.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - Labels for event history, session types and opportunity types, including Hackathon and Job, display correctly.

- [#534](https://github.com/gtech-mulearn/mulearn-dashboard/pull/534) [`a80d0e6`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/a80d0e6c1c96c54335d8f624036d278d91602f9e) Thanks [@awindsr](https://github.com/awindsr), [@erzer12](https://github.com/erzer12)! - Publishing an event reports what actually happened and points out invalid links. Event descriptions no longer load images from other sites, and venue links accept web addresses only.

- [#530](https://github.com/gtech-mulearn/mulearn-dashboard/pull/530) [`5a40b34`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/5a40b34f81fde73de9370e4c18308c92d83367d2) Thanks [@awindsr](https://github.com/awindsr)! - Notifications open the page where you can act on them, and links in older notifications take you to the right place.

- [#538](https://github.com/gtech-mulearn/mulearn-dashboard/pull/538) [`dd15165`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/dd15165da56b616d20c4ecfd58217d04d7a95535) Thanks [@awindsr](https://github.com/awindsr)! - Visitors on public pages are no longer sent to the login page by the notification bell. The company task dialog no longer resets or crashes while task types load, a rejected learning circle request stops showing as Requested, and community partner changes report failures with a way to retry. Searchable dropdowns keep showing the name you picked, and campus search filters work from the keyboard and from shared links.

- [#527](https://github.com/gtech-mulearn/mulearn-dashboard/pull/527) [`50c7052`](https://github.com/gtech-mulearn/mulearn-dashboard/commit/50c70520dc950f2cb76bb37aaa29d6f89ca03b6c) Thanks [@awindsr](https://github.com/awindsr)! - Verification pages are available to admins only.

## 5.4.1

### Patch Changes

- The Issue VC dialog lays out long achievement descriptions properly.
- Event cards and the featured events carousel show the venue correctly, including for hybrid events.
- Tasks can be saved without a channel.

## 5.4.0

### Minor Changes

- **Career Labs** — manage Career Labs hiring listings from Homepage management.
- **Campus search** — filter and sort campuses.
- **Public events** — event listings and event pages open without signing in.
- **Karma vouchers** — create and edit vouchers, now with a hashtag.
- **Grit** — your grit score appears in your profile stats.
- **Learning circles** — leave a circle, remove members, and take back an RSVP.
- **Weekly Twitches** — sort content and clear filters in one click.
- **Account menu** — a dropdown in the top bar, with a confirmation before you log out.
- **Achievement images** — enlarge images in the Issue VC dialog.
- **Management access** — management tools open to the roles that use them, not only admins.
- **Organization verification** — the list pages and sorts on the server.
- **Bulk role assignment** — long lists of users load as you scroll.

### Patch Changes

- Editing a location shows its country and state for context, and saving confirms it worked.
- Karma voucher bulk import explains what went wrong.
- Event images crop with better proportions and quality, and event categories have new styles.
- Event descriptions show more text before collapsing.
- Organization verification no longer ends up on an empty page after the last request on it is handled.
- Logging out still works when the server can't be reached.
- Learning circle meetings show the right status and permissions, and a quick second RSVP click no longer causes errors.
- Issued VCs reference the right achievement.
- Fixed layout overflow and date handling on the dashboard, school results in campus search, the fallback image, and venue text and spacing on events.

## 5.3.2

### Patch Changes

- QSeverse achievement templates are back, and issuing VCs works again.

## 5.3.1

### Patch Changes

- Country, state and district load correctly in forms.

## 5.3.0

### Minor Changes

- **Grab Your Superpowers** — a new Weekly Twitches content type.
- **Weekly Twitches** for zonal and district leads.
- **Add project** — a button to add a project from the Projects page.
- **Grit meter** — available behind a feature flag.

### Patch Changes

- Task details open in a side panel that shows who published the task and when.
- μJourney uses the new task list, and interest groups are no longer edited from μJourney.
- The μJourney task list no longer reloads over and over, and μJourney refreshes after you change your interest groups.
- QSeverse QR codes load.
- Fixed the learning circles sidebar layout.

## 5.2.2

### Patch Changes

- Refreshing your session keeps you on the same site after you sign in with Google.

## 5.2.1

### Patch Changes

- Google sign-in works reliably: sign-in cookies use the SameSite=Lax setting, and return paths are checked.

## 5.2.0

### Minor Changes

- **Image cropping** when you upload images.
- **Event management** — a detailed event card and review panel.
- **Connect Discord** — link your Discord account from the dashboard.
- **Sorting** for job and event lists.
- **Custom campus roles** — campus leads can create custom execom roles.
- **Think Tank** — interest groups can list their think tank members.
- **College and department search** during onboarding.
- **Active and Inactive tabs** in task management.
- **Step navigation** — jump straight to any step in the job form and the company signup.
- **Job listings** open the job's details when clicked.

### Patch Changes

- Image uploads accept files up to 5 MB.
- Mentors nominated directly by a company no longer need a second approval.
- Campus and mentor search results show more detail.
- μJourney tabs list tasks by their hashtags.
- Event tags are limited to 30 characters.
- Interest group request dialogs and other forms fit smaller screens better, and the karma chart legend scrolls.
- Company names and task hashtags made of spaces only are rejected.
- Company Tasks tab counts and the active job count on the home page are correct.
- Applicant status tabs, advanced job options and the form stepper work as expected.
- The intern leaderboard handles a podium with missing places, and profile and event pages keep the right order on mobile.
- The Discord channel link opens the right channel.

## 5.1.4

### Patch Changes

- Task titles and hashtags no longer have arbitrary length limits.
- Student levels show correctly on the Top Students card.

## 5.1.3

### Patch Changes

- Your sign-in renews reliably in the background, so you're no longer signed out unexpectedly.
- Profile links point to the right pages, and the μLearn name and logo are used everywhere.

## 5.1.2

### Patch Changes

- Campus pages show the execom section and campus level only when they apply.

## 5.1.1

### Patch Changes

- Error messages show once instead of twice across the dashboard.
- Learning circles: the full list pages properly, and the Join button is hidden for circles you created or already joined.

## 5.1.0

### Minor Changes

- **Activity heatmap** on profiles.
- **Meetings** — export the attendee list as CSV, and the meeting link opens when you join.
- **Learning circle invites** — an Invites button in the header, with status filters.
- **Projects** — add members from outside μLearn.
- **Date and time picker** — a Today button, a confirmation step and minimum dates.
- **Mentor verification** — pages of applications, and reasons when an application is rejected.
- **Achievement IDs** — easier to look up when preparing a bulk issue.

### Patch Changes

- You can pick up to three interest groups.
- Clearer karma validation messages, and activity and session items link to their pages.
- The review step is back before you submit an interest group request.
- You can't change your password to the one you already use.
- Learning circle invite statuses are correct.

## 5.0.1

### Patch Changes

- Company accounts can no longer open pages meant for other roles.

## 5.0.0

The μLearn Dashboard has been rebuilt from the ground up. This is a full rewrite faster, more secure, and significantly broader in scope than before. It keeps everything the community already relies on (authentication, profiles, μJourney, interest groups, learning circles, leaderboards) while adding role-aware home pages, a dedicated Company portal, a complete Mentor portal, an Intern workspace, rebuilt task management, new analytics, and hardened security and performance under the hood.

## Highlights

- **Role-aware home pages** — the dashboard now adapts to who you are, with a role selector to switch between the views available to you.
- **Company portal (new)** — a full workspace for companies: job posting, applicant tracking, task and mentor nomination, IG requests, and analytics.
- **Mentor portal (new)** — sessions, task requests, mentee management, and a verification workflow.
- **Intern workspace (new)** — a dedicated space for interns and intern leads.
- **Google Sign-In** — a new authentication option alongside email/MuID and OTP.
- **Rebuilt task management, new analytics, Talent Pool, Projects, Weekly Twitches, and Event reporting.**
- **Security & performance overhaul** — cookie-based auth, edge-level route protection, server rendering, and image optimization.
- **Dark mode** and an **in-app changelog**.

---

# New Features

## Google Sign-In

You can now sign in with Google OAuth, in addition to the existing email/MuID password login and OTP login.

### A home page that knows who you are

Your dashboard home now adapts to your role, with a dedicated role selector to switch between the views available to you , no more one size fits all landing page.

- **Learners** — karma streak, quick-action shortcuts, upcoming learning circle meetings, followed interest groups, and a live karma feed.
- **Enablers** — a dedicated view with campus relevant highlights.
- **Mentors** — upcoming sessions, IG roles, a mentee overview, and your mentor application status (pending or verified).
- **Companies** — talent pool, open job counts, and quick company stats.
- **Campus Leads / Enablers** — campus circle health, member funnel analytics, and recent campus activity, with a selector to switch between Student and Campus Lead views.

## Company Branch — a portal built for companies

Companies now have their own dedicated section of the dashboard:

- **Job Management** — post openings with a step by step form, set eligibility rules, and track applicants through each hiring stage.
- **Task Management** — create community tasks with karma points, submitted for admin approval.
- **Mentor Management** — nominate mentors from the community for admin review.
- **IG Requests** — submit interest group requests directly.
- **Analytics & Performance** — a dedicated view of your company's engagement.

**For learners:** browse open roles from all verified companies, apply with a resume and cover letter, and track every application from **My Applications** — with search, filtering, and detailed job descriptions.

**For admins:** a new company management page to review, verify, or reject company registrations, with a full company profile view.

## Mentor Portal

Mentors now have a complete, role specific experience:

- **Sessions** — create and manage mentoring sessions, add participants, copy session IDs, and delete sessions. Learners can browse, request, join, and track sessions, including joining online meetings.
- **Task Requests** — create community tasks (pending admin approval), then edit or delete them at any time.
- **Mentees** — see everyone who has joined your sessions, submit feedback for completed sessions, and manage your mentee list.
- **Status banner** — your mentor application status (pending review / verified) appears right on your home page.
- **All scopes active at once** — every scope a mentor holds (Company, Campus, and Interest Group) is live simultaneously, with per-scope grants managed by admins — no view-switching required.

**For learners:** a dedicated Sessions page to browse and join mentor sessions using a session ID.

**For admins:** a Mentor Verification portal to search applications, review applicant profiles, and approve qualified mentors.

## Intern Dashboard

A brand new section for interns and intern leads, a dedicated space with tasks, timesheets, minutes, leave requests, a quest log, weekly reviews, and an intern leaderboard, plus a management counterpart for reviews and reporting.

## Task Management — fully rebuilt

The admin task-management experience has been completely overhauled:

- Create, edit, and delete tasks using clean dialog based forms with proper validation.
- Verify tasks submitted by mentors and companies, with improved filtering and workflow.
- Manage task types from a dedicated dialog.
- Bulk-import tasks in one go with the new batch import tool.

## Talent Pool

Mentors and companies can now browse the Talent Pool, a curated view of learners across the community — completing a new recruitment loop with the jobs board.

## Projects

- **Project Showcase** — publish projects, browse community submissions, vote, comment, and discover new work.

## Weekly Twitches Hub

A centralized space for recurring programs, Office Hours, Salt Mango Tree, and Inspiration Station Radio with browsing, search, and filtering across completed and upcoming sessions.

## Zonal & District Dashboards

- **Zonal Dashboard** — Zonal Administrators can monitor regional rankings, total members, and activity levels, and compare campuses within a zone.
- **District Dashboard** — District Coordinators can monitor district rankings, member statistics, and participation metrics, and support campus activity across the district.

## Event Management (Admin)

- Administrators and organizers can create, publish, draft, and manage the full event lifecycle including invitations, pending approvals, search, filtering, and schedules.
- The **Events Hub** (formerly Special Events) now supports event registration and participation tracking for users, in addition to browsing and viewing schedules.

## μVerse (coming soon)

A dedicated space for an upcoming immersive dimension of μLearn; learning, collaboration, networking, and community engagement. Stay tuned.

## Quality-of-life additions

- **Dark mode** — follows your system preference automatically, or toggle it manually.
- **In-app changelog** — every future release will appear at `/dashboard/changelog`, so you never have to hunt for what's new.
- **Learning Streak** — learner analytics now track an active learning streak alongside karma totals and rank.
- **Member Funnel Analysis** — Campus Leads and Enablers can visualize the learner journey from registered users through onboarded, active, and Level 2+ learners to circle leads.

---

# Improvements

## μJourney (redesigned Learning Paths)

The Learning Paths module has been reimagined as **μJourney**; a cleaner, faster experience for tracking learning progress and discovering new paths.

## Global search & filter

Global search now covers **Projects** and **Events**, alongside the existing Interest Groups, Learning Circles, Learners, Mentors, and Campuses.

## Campus management

Campus Leads gain direct management actions managing Campus Leads and Enablers and downloading campus reports — on top of existing performance and karma insights. Campus-level analytics are reorganized under **Campus Lead Analytics**, now with an **Active Learning Circles** metric alongside Active Members, Campus Karma, and Campus Rank.

## Consolidated Learning Circles

The two parallel Learning Circle implementations have been merged into a single, coherent module — fewer routes, consistent navigation, and properly nested meeting pages, with unit-tested meeting link and meeting time validation.

## Unified data layer & UI

- **Faster, smarter data handling** — data is now cached, deduplicated, refreshed in the background, and updated optimistically for a snappier feel.
- **Consistent tables and forms** — sorting, filtering, pagination, and validation now behave the same way across every admin screen.
- **Accessible components** — dialogs, dropdowns, tabs, and selects ship with keyboard navigation, focus management, and ARIA semantics by default.

---

## Security

Security has been substantially hardened in this release:

- **Auth moved off `localStorage` to cookies** with `SameSite=Strict`, closing a class of cross-site request forgery vectors. The **refresh token is `HttpOnly`** and never exposed to page scripts.
- **Edge-level route protection** — every page load is authorized at the edge before any application code reaches your browser, so unauthorized users no longer download or briefly render protected pages.
- **Security headers on every request** — Content Security Policy, HSTS, `X-Frame-Options: DENY`, and related protections are now set platform-wide.
- **Sanitized rich text** — Markdown rendering runs through a sanitizer, closing an XSS vector.
- **Validated environment configuration** — required configuration is schema-validated at build time, so a misconfiguration fails the build instead of surfacing as a runtime error.
- **Public vs. protected routes** — a small set of routes (interest group pages, public profiles, and other public surfaces) remain accessible without login; everything else requires authentication and role verification.

---

## Performance

- **Server rendering** — pages that don't need interactivity are rendered on the server, so content appears faster with less JavaScript to download.
- **Route-level code splitting** — each route loads only the code it needs.
- **Image optimization** — images are automatically served as AVIF/WebP for significantly smaller files at the same quality.
- **Smart caching** — data loads faster on repeat visits and refreshes automatically in the background.
- **Lighter dependency footprint** — several large legacy dependencies were removed from the client bundle.

> Performance baselines (Lighthouse / Core Web Vitals / bundle size) are being captured against production and will be published in a follow-up.

---

## Reliability

The application now ships with error boundaries and illustrated empty/error states throughout, so a single failing component no longer takes down the page users see a clear, recoverable state instead of a blank screen.

Every deployment is also tagged to its exact commit (surfaced in the in-app version badge), so a reported issue can be traced back to the precise build that shipped it.

---
