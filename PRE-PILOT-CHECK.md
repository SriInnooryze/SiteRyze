# SiteRyze pre-pilot check

The brief asks for eight quality checks before the first pilot customers use SiteRyze. This is the result of running them on 18 December 2026, on the laptop setup (production build of the website, local API, PostgreSQL 19).

**Result: 7 of 8 pass. Page speed passes on what can be measured locally; its final numbers must be taken on the real hosting.** Problems found during the check were fixed the same day (see "Fixed during the check").

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Mobile layout correct on every section type | Pass | All 13 section types on one page, at phone (375 px), tablet (768 px) and desktop (1280 px): nothing runs off the screen, no sideways scrolling |
| 2 | Public pages load fast | Pass locally, re-measure when hosted | Server answers in about 40 ms; page HTML 8–12 KB; first screen about 470 KB in total |
| 3 | Accessibility basics | Pass (after fixes) | Contrast, headings, image descriptions, form labels, keyboard focus, page landmarks; published sites and the dashboard |
| 4 | Enquiry reaches the right business | Pass | Live test plus 9 automated tests |
| 5 | Two businesses cannot see each other's data | Pass | 8 live probes in both directions plus automated tests |
| 6 | Uploaded files handled safely | Pass | 6 live probes plus automated tests |
| 7 | Backup and restore tested once | Pass | Database and photos backed up, restored and compared |
| 8 | A draft never becomes public without approval | Pass | 4 live probes plus automated tests |

The automated test suite also passed in full: **130 of 130 tests**.

## How each check was run

A temporary test business ("Pre-pilot Check") was created with one published site holding all 13 section types, filled with long text and real photos. Live checks ran against it and the Apex Hydraulics demo account. The test business, its site and its photos were deleted afterwards.

### 1. Mobile layout
Hero, services, about, stats, gallery, testimonials, pricing, FAQ, team, steps, call to action, location and enquiry form, checked at three widths. No element extends past the screen edge and the page never scrolls sideways.

Minor note: the phone number, email and "Open in Google Maps" links in the location section are text links about 20 px tall. They meet the rules for links inside text, but larger tap areas would be friendlier on phones.

### 2. Page speed
Measured on the production build:

| Page | Server response | Page HTML |
| --- | --- | --- |
| Apex Hydraulics home | ~40 ms | 7.5 KB |
| Pulse Fitness home | ~45 ms | 8.0 KB |
| All 13 sections on one page | ~45 ms | 12 KB |

The rest of a page: JavaScript about 185 KB, styles 10 KB, fonts 74 KB, and the banner photo about 190 KB.

The biggest cost was photos. A page with a gallery downloaded about 1.9 MB of images, because every photo is served at its full 1600 px size even where it is shown at 350 px. **Fixed in part:** gallery and team photos now load only when the visitor scrolls to them, and the banner photo loads first. **Still to do:** make smaller copies of each photo when it is uploaded. This fits naturally with the move to Supabase storage, which can resize images.

The final speed target is for Suganth to set, and laptop numbers do not show what visitors on mobile networks will see. Measure again on the real hosting.

### 3. Accessibility basics
Checked on the test site and both demo sites:

- **Page language:** set (`en`).
- **Headings:** one main heading per page, with no skipped heading levels.
- **Image descriptions:** every image has a description (alt text).
- **Form labels:** every form field has a label, and required fields are announced to screen readers.
- **Keyboard:** every link and button shows a visible focus ring with the Tab key, and the hidden spam-trap field is skipped.
- **Landmarks:** navigation and main content are marked, so screen-reader users can jump between them.
- **Colour contrast:** 0 failures across about 240 pieces of text, down from 52 before the fixes.

**Dashboard:** white text on the main teal buttons had a contrast of 3.2:1, below the 4.5:1 rule. Agreed fix: buttons now use a deeper teal (5.2:1 and up), and small teal text and labels moved one shade deeper. The sign-in page, dashboard and websites pages now have no contrast failures. Large headings and the SiteRyze wordmark keep the brighter LeadRyze teal; logos and large text are allowed a lower ratio.

### 4. Enquiry delivery
- **Live test:** a visitor's enquiry on the test site was accepted, appeared in the test business's inbox, and did not appear in the Apex inbox.
- **Automated tests also cover:**
  - Refusing enquiries for unpublished sites, and for unknown forms.
  - Required fields, and storing custom answers.
  - The spam trap and the per-visitor limit.
  - Private inboxes per business, and marking enquiries read or deleted.
  - The alert email, including a failing mail server.

### 5. Customers kept apart
- **Live probes, each refused:**
  - The test business could not open, save over, list the versions of, or rename an Apex site.
  - Apex could not open the test business's site, or delete its photo.
- **Site lists and photo libraries:** each business's list showed only its own items.
- **Automated tests also cover:**
  - Tampered sign-in tokens.
  - A business id sent in the request being ignored.
  - Logos, site settings and version history.

### 6. Safe file uploads

| Upload attempt | Result |
| --- | --- |
| Real JPG photo | Accepted |
| HTML page renamed to `.png` | Refused (the file's real content is checked, not its name) |
| SVG containing a script | Refused (SVG is not accepted) |
| 6 MB file (limit 5 MB) | Refused |
| Upload without signing in | Refused |

- **How photos are served:** with their real image type and a header that stops browsers guessing other types.
- **How files are named on disk:** a random name inside the business's own folder, never the visitor's file name.

### 7. Backup and restore
- **Database:** backed up with `pg_dump` (50 KB) and restored with `pg_restore` in about 1 second. Row counts match exactly: 8 users, 8 businesses, 11 sites, 33 versions, 18 photos and 4 enquiries. A fingerprint of sites, enquiries and all page content also matches.
- **Photos:** the uploads folder was archived (7.8 MB) and restored. All 18 photo files listed in the database were present and byte-for-byte identical.

**For production:** turn on the hosting provider's automatic daily database backups, and back up photo storage (Supabase). Then repeat this restore test once on the real setup.

### 8. Drafts stay private
- A never-published site returns "not found" to visitors.
- Publishing without the owner's approval is refused.
- After publishing, a new edit that was saved but not approved (marked `DRAFT-ONLY-MARKER`) did not appear on the live site or in the public data.
- Automated tests also cover approval being cancelled when the draft changes after review.

## Fixed during the check

| Problem | Fix |
| --- | --- |
| Light brand colours (for example the fitness green) made white button text and coloured labels hard to read: 52 contrast failures | Sites now use a darker shade of the owner's colour wherever text sits on it or in it. The hue stays the same. Owners' chosen colours are unchanged in their settings |
| Grey labels (step numbers; address, phone and email labels) were too faint | Darker grey |
| Published sites had no "main content" landmark for screen readers | Added |
| Red required-field star was faint, and screen readers were not told the field is required | Darker red; fields now announce "required" |
| Every photo downloaded at once, even far down the page | Gallery and team photos load when scrolled to; banner photo first |
| Dashboard buttons and small teal text were too light (3.2:1) | Deeper teal for buttons, small text and icon tiles; faint "Edited" dates darkened |

## Still open before the pilot

1. **Speed on real hosting:** measure on the real hosting against Suganth's target.
2. **Photo resizing:** make smaller copies of photos at upload, ideally with the Supabase move.
3. **Production backups:** turn on automatic backups and repeat the restore test once on the real setup.
4. **Optional:** larger tap areas for the location section's phone, email and map links.
