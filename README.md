# Marianne & Anders – RSVP page

A static wedding page with two versions:

| Version | Link (after setup) | Shows |
|---|---|---|
| Single | `https://<username>.github.io/<repo>/?invitasjon=enkel` | "Kjære deg", one guest in the form |
| Couple | `https://<username>.github.io/<repo>/?invitasjon=par` | "Kjære dere", two guests in the form |

Answers go into a private Google Sheet, one row per guest.

## Files

| File | What it is |
|---|---|
| `index.html` | All the text on the page (program, dress code, wish list text) |
| `mode.js` | Picks the single or couple version from the link |
| `style.css` | Colours, fonts, layout |
| `app.js` | Form logic (you shouldn't need to touch this) |
| `config.js` | **The only file you need to edit:** Google Sheet address and wish list link |
| `google-apps-script.gs` | Code that goes into the Google Sheet (step 1) |

---

## Step 1 – Google Sheet (receives the answers)

1. Go to [sheets.new](https://sheets.new) and create a new sheet, e.g. "Bryllup – svar".
2. Open the menu **Extensions → Apps Script**.
3. Delete everything in the editor, paste in all of `google-apps-script.gs`, and save (💾).
4. Click **Deploy → New deployment**.
   - Click the gear ⚙ next to "Select type" and choose **Web app**.
   - *Execute as:* **Me**
   - *Who has access:* **Anyone** (this lets guests send answers without logging in. They still can't *see* the sheet.)
   - Click **Deploy**.
5. Google asks you to authorise. Choose your account → "Advanced" → "Go to … (unsafe)" → Allow.
   (It says "unsafe" because the script is yours and not reviewed by Google. That's normal.)
6. Copy the **Web app URL** (ends in `/exec`).
7. Paste it into `config.js`:
   ```js
   scriptUrl: 'https://script.google.com/macros/s/XXXX/exec',
   ```

**Check:** open the URL in a browser. You should see `{"ok":true,"melding":"RSVP-tjenesten kjører"}`.

> If you change the script later: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.
> The URL stays the same.

## Step 2 – Put the page on GitHub Pages

1. Create a free account at [github.com](https://github.com) if you don't have one.
2. Click **+ → New repository**. Name it e.g. `bryllup`, choose **Public**, then create.
3. Click **uploading an existing file** and drag in `index.html`, `mode.js`, `style.css`, `app.js`, `config.js`
   (and the rest if you want). Click **Commit changes**.
4. Go to **Settings → Pages**. Under "Branch" choose **main** and **/ (root)**, then **Save**.
5. After a minute or two the page is live at `https://<username>.github.io/bryllup/`.

**About privacy:** the repository is public, so anyone can see the *code*. The guest list and the
answers are only in your Google Sheet. The page also tells Google not to show it in search results.

## Step 3 – Test

1. Open the couple link on your phone and send a test answer.
2. Check that two rows appear in the "Svar" tab of the sheet.
3. Delete the test rows.

## Step 4 – QR codes

Once the links are working, generate two QR codes, one for each link. Print a small text next to
them too (e.g. "Svar her"), and test-scan the print before ordering all the invitations.

## Security

- **The page** only runs its own scripts and can only send data to Google (a Content Security
  Policy in `index.html`). What guests type is never inserted into the page as code.
- **The script** (`@OnlyCurrentDoc`) can only access this one sheet, not the rest of your Drive.
  It can only *add* rows: nobody can read, change or delete answers through the link.
- **Formulas:** everything guests type is stored as plain text, so nobody can put a formula in the sheet.
- **Spam:** limits on text length, at most 2 guests per answer, 30 answers per 10 minutes and
  1000 rows in total. A hidden field catches simple bots.
- **What it can't stop:** someone who finds the link can still send fake answers (within the
  limits). Keep an eye out for names you don't recognise.
- Turn on **2-step verification** on both your Google and GitHub accounts. That's the most
  important protection of all.

## Useful formulas in the sheet

Add an "Oversikt" tab:

| What | Formula |
|---|---|
| Number coming | `=COUNTIF(Svar!E:E;"Ja")` |
| Number not coming | `=COUNTIF(Svar!E:E;"Nei")` |
| Total answers | `=COUNTA(Svar!D2:D)` |

If someone answers twice, both answers are kept. Sort by name and time, and use the last one.

## Changing text

- **Program, dress code, wish list text:** edit `index.html` directly. The text is plain Norwegian.
- **Wish list link:** `registryUrl` in `config.js`.
- **Colours:** at the top of `style.css` (`--olive`, `--gold`, etc.).

On GitHub you can edit a file directly in the browser (click the file → ✏️). Changes are live after about a minute.
