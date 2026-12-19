# Spec: Gmail to Sheet Extractor

- Slug: `gmail-to-sheet` · Category: Email · Delivery: Google Sheets template · Version 1.0.0
- Result: "Copy the emails you choose from Gmail into a Google Sheet, and turn them into a contact list."

## Menu
1. **Set up sheets:** Settings (blue input cells), Emails, Contacts, How to use.
2. **Preview search:** the Gmail search built from Settings, the matching conversation count (up to 500) and 5 subjects.
3. **Copy emails to sheet:** one row per message (Date, From name, From email, To, Cc, Subject, Body start, Attachments, Labels, Link, Message ID); newest first; skips messages already in the sheet (by Message ID) and, by default, emails you sent; up to 2,000 per run; stops safely at about 4.5 minutes.
4. **Build contact list:** from the Emails tab: Name, Email, Emails received, First email, Last email, Last subject; most active first.

## Rules
- Friendly fields → Gmail search: From, To, Subject contains, Words, Label (spaces → hyphens), After/Before (real dates), Has attachment, plus optional raw advanced search.
- Read-only: a test asserts Code.gs never calls send, trash, label, star, reply or draft methods.
- Values starting with = + - @ are prefixed with an apostrophe (no formula injection).
- Template link from `NEXT_PUBLIC_TEMPLATE_GMAIL_TO_SHEET`.
