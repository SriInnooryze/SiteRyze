# SiteRyze demo script

Two businesses, about 12–15 minutes in total (rough guide from the rehearsal, not timed with
an audience). Everything runs on this laptop. The businesses and people are fictional.

## Before the demo

The day before (with internet):

1. `npm run demo:start -- --reset` and wait for **Ready for the demo**. Press Ctrl+C.
2. Open `apps/api/.demo-login.txt` and keep it where you can see it (it has both logins).

30 minutes before:

1. Close any other SiteRyze windows. Only **one** `npm run demo:start` may run at a time
   (a second one now refuses to start and says where the first one is).
2. `npm run demo:start -- --reset` in one PowerShell window. Keep it open and visible: the
   enquiry alert emails appear there.
3. Wait for **Ready for the demo** and no ✗ lines.
4. Browser: **maximised**, at least 1280 px wide (in a narrow window the mobile preview is
   cut off). Zoom 100%. Close other tabs. Sign out if you are signed in.
5. Open these tabs in advance: http://localhost:3000/login,
   http://apex-hydraulics.localhost:3000, http://pulse-fitness.localhost:3000

If anything goes wrong on the day: Ctrl+C in that window, run the same command again.

## A. Apex Hydraulics, industrial supplier (B2B), ~6 minutes

| Step | Do | Say |
| --- | --- | --- |
| 1 | Sign in as the Apex owner | "Arun runs a hydraulics supplier in Chennai. He has no website." |
| 2 | **New website**. Address: type `apex-live`. Layout is already *Industrial supplier* | "SiteRyze picks a layout for his industry. Everything can be changed later." |
| 3 | **Create and start editing**. The first-draft form opens with his answers | "He answers a few questions about his business. That is all the AI is allowed to use." |
| 4 | **Write my draft** | "Every headline, description and Google text is written from his answers. The yellow bar says Practice mode: the AI provider is waiting for approval, so today the text is assembled from his own words." |
| 5 | Click **Banner**. Change the headline to *Hydraulic seals, pumps and cylinder repair*. Image → **Choose** → the factory photo | "He edits like a form; the preview updates as he types. His photos are in his library." |
| 6 | **Style** → **Ocean**. Then **Mobile** | "Colours, fonts and banner style in one click. And this is how it looks on a phone." |
| 7 | **Publish** → read the list → tick both boxes → **Approve & publish** | "Nothing goes live until the owner has read it and confirms it is true. We record who approved it and when." |
| 8 | Open http://apex-live.localhost:3000. Fill the quote form and send | "This is the live site. A customer asks for a quote…" |
| 9 | Show the PowerShell window, then **Enquiries** in SiteRyze | "…Arun gets an email straight away, and every enquiry is kept here." |
| 10 | Back in the editor, change the Capabilities intro → Publish again → **History** | "Changes are just as easy, and every published version is kept and can be restored." |

## B. Pulse Fitness Studio, local studio (B2C), ~5 minutes

Sign out first (top right).

| Step | Do | Say |
| --- | --- | --- |
| 1 | Sign in as the Pulse owner. Show the ready-made site at http://pulse-fitness.localhost:3000 (gallery, coaches) | "A very different business: a fitness studio. This is what a finished site looks like." |
| 2 | **New website**, address `pulse-live`, layout is already *Fitness studio* → create → **Write my draft** | "Same few questions, different layout: classes and a membership form." |
| 3 | Click **Inside the studio** (marked *needs info*) → **Add image** → **Choose** → a photo, caption | "Sections without real content stay hidden on the live site until the owner fills them in. We never show placeholder text to visitors." |
| 4 | **Publish**. Point at *1 hidden until you add your info (Team)* | "The review tells her exactly what is hidden and why." |
| 5 | Open http://pulse-live.localhost:3000, send a membership enquiry, show it under **Enquiries** | "Same enquiry flow for every business." |

## If asked

- **Is the AI real?** Not yet. The writer is built for Claude and switched off until the
  provider and costs are approved. The checks that stop invented facts already run today.
- **Can the AI make things up?** It only gets the owner's answers, and the system removes
  any text that adds prices, quotes, numbers or awards. The owner also approves every page.
- **Where is it hosted?** Today on this laptop. Hosting is a later step.
- **Edit by chatting?** Built: click a section, then *Ask AI to change this section*. In
  practice mode only *Make it shorter* works; show it on the Apex banner text (step 5) if
  there is time. Facts like hours, prices and reviews are never sent to the AI.

## If something goes wrong

- A page is slow or blank: refresh once. Still wrong: show the ready-made sites
  (apex-hydraulics / pulse-fitness), which are already published.
- "Already taken" on `apex-live` / `pulse-live`: the reset was not run. Use any other address,
  e.g. `apex-demo`.
- *Write my draft* says the writer is offline: skip the draft and show the ready-made site;
  the editor works the same.

After the demo: Ctrl+C in the PowerShell window.
