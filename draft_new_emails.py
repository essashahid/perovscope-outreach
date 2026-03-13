#!/usr/bin/env python3
import json
import base64
import subprocess
import argparse
import sys

# ── CONFIG ───────────────────────────────────────────────────────────────────
SENDER = "esmail@perovscope.com"

parser = argparse.ArgumentParser()
parser.add_argument(
    "--limit", type=int, default=None, help="Max drafts to create (e.g. --limit 5)"
)
parser.add_argument(
    "--dry-run", action="store_true", help="Print what would be drafted without creating"
)
args = parser.parse_args()
LIMIT = args.limit
DRY_RUN = args.dry_run

# ── SUBJECTS ─────────────────────────────────────────────────────────────────
SUBJECT_SUPPLIER = "Rethinking solar supplier evaluation"
SUBJECT_BUYER = "Rethinking solar vendor selection"

# ── TEMPLATES (plain text) ───────────────────────────────────────────────────
TEMPLATE_SUPPLIER = """Hi {name}, I'm Esmail.

Over the last five years working in the U.S. at Amazon, Tesla, and Schneider Electric, I kept seeing the same pattern: vendor selection relied on referrals and audits rather than verifiable performance data. That gap is what led me to build perovscope.com.

Perovscope is a platform focused on how equipment suppliers are evaluated by solar installers and EPCs. On Perovscope, suppliers are compared using datasheet-backed specs, verified certifications, and real delivery performance, giving buyers a clear view of supplier reliability based on execution.

We're sharing this early with a small group of manufacturers and distributors and would value your perspective on whether this reflects a fair way to evaluate suppliers like {company}.
"""

TEMPLATE_BUYER = """Hi {name}, I'm Esmail.

Over the last five years working in the U.S. at Amazon, Tesla, and Schneider Electric, I kept seeing the same pattern: vendor selection relied on referrals and audits rather than verifiable performance data. That gap is what led me to build perovscope.com.

Perovscope is a platform focused on how equipment suppliers are evaluated by solar installers and EPCs. On Perovscope, suppliers are compared using datasheet-backed specs, verified certifications, and real delivery performance, giving buyers a clear view of supplier reliability based on execution.

We're sharing this early with a small group of manufacturers and distributors and would value your perspective on whether this reflects a fair way to evaluate suppliers.
"""

# ── WISESTAMP HTML SIGNATURE ─────────────────────────────────────────────────
SIGNATURE_HTML = """<br><br><div><table cellpadding="0" cellspacing="0" style="color:rgb(40,40,40);font-family:Verdana,Geneva,sans-serif;font-size:12px;border-collapse:collapse;height:1px"><tbody><tr><td valign="top" style="padding:5px;vertical-align:top;border-collapse:collapse"><table cellpadding="0" cellspacing="0" style="line-height:18px"><tbody><tr><td nowrap style="vertical-align:middle;padding:0px 0px 0.1px"><p style="margin:0.1px;line-height:18px"><span style="color:rgb(34,34,34);font-family:Verdana;font-size:18px;font-weight:bold">Esmail Shahid Arshad</span></p></td></tr></tbody></table></td></tr><tr><td valign="top" style="padding:5px;vertical-align:top;border-collapse:collapse"><table cellpadding="0" cellspacing="0" style="line-height:14px"><tbody><tr><td style="vertical-align:middle;padding:0px 0px 0.1px"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tbody><tr><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:rgb(34,34,34);font-family:Verdana;font-size:14px">CEO &amp; Co-Founder</span></p></td><td style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:black;font-family:Arial;font-size:14px"> | </span></p></td><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:rgb(34,34,34);font-family:Verdana;font-size:14px">Perovscope</span></p></td></tr></tbody></table></td></tr></tbody></table><a href="https://calendly.com/esmail-perovscope/30min" target="_blank" style="font-family:Arial,Helvetica,sans-serif;font-size:small">Book a Demo</a></td></tr></tbody></table><br><table cellpadding="0" cellspacing="0" dir="LTR" style="color:rgb(40,40,40);font-family:Verdana,Geneva,sans-serif;font-size:12px;border-collapse:collapse;height:1px;direction:ltr"><tbody><tr><td valign="top" style="padding:0px 5px;vertical-align:top;border-collapse:collapse"><table cellpadding="0" cellspacing="0" style="line-height:14px"><tbody><tr><td nowrap style="vertical-align:middle;padding:0px 0px 20px"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial;font-size:14px"><tbody><tr><td style="vertical-align:middle"><p style="margin:1px"><img src="https://gifo.srv.wisestamp.com/i/ws1gl/ffffff/ff0097/64/0/0/t.png" alt="Icon" width="16" height="16" style="color:rgb(255,0,151);display:block;width:16px;height:16px"></p></td><td width="6" style="width:6px"></td><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:rgb(34,34,34)"><a href="http://perovscope.com/" target="_blank">perovscope.com</a></span></p></td></tr></tbody></table></td></tr><tr><td nowrap style="vertical-align:middle;padding:0px 0px 0.1px"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial;font-size:14px"><tbody><tr><td style="vertical-align:middle"><p style="margin:1px"><img src="https://gifo.srv.wisestamp.com/i/ws1el/ffffff/ff0097/64/0/0/t.png" alt="Icon" width="16" height="16" style="color:rgb(255,0,151);display:block;width:16px;height:16px"></p></td><td width="6" style="width:6px"></td><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><a href="mailto:esmail@perovscope.com" rel="nofollow noreferrer" target="_blank" style="text-decoration:unset"><span style="color:rgb(34,34,34)">esmail@perovscope.com</span></a></p></td></tr></tbody></table></td></tr></tbody></table></td></tr><tr><td valign="top" style="padding:30px 5px 5px;vertical-align:top"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:1px;line-height:2.5px"><tbody><tr><td colspan="0"><p style="margin:1px"><a href="https://www.linkedin.com/in/esmailarshad/" rel="nofollow noreferrer" target="_blank"><img src="https://gifo.srv.wisestamp.com/i/linkedin/ff0097/ffffff/52/18/circle/bg.png" alt="Linkedin Icon" width="31" height="31" style="color:rgb(255,255,255);display:block;width:31px;height:31px"></a></p></td></tr></tbody></table></td></tr></tbody></table></div>"""

# ── LOAD SENT EMAILS (skip already contacted) ────────────────────────────────
with open("/tmp/sent_to_emails.json") as f:
    SENT_TO = set(json.load(f))
print(f"Loaded {len(SENT_TO)} already-sent addresses from Gmail Sent folder\n")

# ── LOAD SHEET DATA ──────────────────────────────────────────────────────────
with open("/tmp/sheet_full.json") as f:
    data = json.load(f)

rows = data.get("values", [])[1:]  # skip header row

# Column mapping (0-indexed from the range A:L):
# 0: Region, 1: Company, 2: Website, 3: Email, 4: (empty), 5: Role,
# 6: Country, 7: Country Hint, 8: Source Tab, 9: Supplier/Buyer,
# 10: Member, 11: Emailed (Y/N)

GENERIC_NAMES = {"corporate", "info", "sales", "support", "admin", "contact", "general", "office", "team"}

skipped_sent = 0
contacts = []
for row in rows:
    email = row[3].strip() if len(row) > 3 else ""
    supplier_buyer = row[9].strip() if len(row) > 9 else ""
    emailed = row[11].strip().upper() if len(row) > 11 else ""
    company = row[1].strip() if len(row) > 1 else ""
    member = row[10].strip() if len(row) > 10 else ""

    # Skip if no email
    if not email:
        continue
    # Skip if not classified as Supplier or Buyer
    if supplier_buyer not in ("Supplier", "Buyer"):
        continue
    # Only include rows explicitly marked as "N" (not emailed)
    if emailed != "N":
        continue
    # Skip if already in Gmail Sent folder
    if email.lower() in SENT_TO:
        skipped_sent += 1
        continue

    # Determine greeting name
    if member and member.lower() not in GENERIC_NAMES:
        # Use first name only
        name = member.split()[0]
    elif company:
        name = company
    else:
        name = ""

    contacts.append({
        "email": email,
        "type": supplier_buyer,
        "company": company,
        "name": name,
    })

if LIMIT:
    contacts = contacts[:LIMIT]

if skipped_sent:
    print(f"Skipped {skipped_sent} contacts already in Gmail Sent folder")
limit_str = f" (limit: {LIMIT})" if LIMIT else ""
print(f"Loaded {len(contacts)} contacts{limit_str} — creating drafts...\n")

if DRY_RUN:
    print("DRY RUN — no drafts will be created\n")

created = 0
failed = 0
log = []

for i, contact in enumerate(contacts, 1):
    to = contact["email"]
    ctype = contact["type"]
    company = contact["company"]
    name = contact["name"]

    if ctype == "Supplier":
        subject = SUBJECT_SUPPLIER
        body_plain = TEMPLATE_SUPPLIER.format(name=name, company=company)
    else:
        subject = SUBJECT_BUYER
        body_plain = TEMPLATE_BUYER.format(name=name)

    # Fix greeting when name is empty: "Hi , " → "Hi, "
    body_plain = body_plain.replace("Hi , ", "Hi, ")

    body_html = body_plain.replace("\n\n", "<br><br>").replace("\n", "<br>")
    # Make perovscope.com a clickable link in HTML
    body_html = body_html.replace(
        "perovscope.com",
        '<a href="http://perovscope.com/" target="_blank" style="color:rgb(18,100,163)">perovscope.com</a>',
        1,  # only first occurrence (in the body text)
    )
    body_html = body_html + SIGNATURE_HTML

    boundary = "==BOUNDARY_PEROVSCOPE=="
    raw_message = (
        f"From: {SENDER}\r\n"
        f"To: {to}\r\n"
        f"Subject: {subject}\r\n"
        f"MIME-Version: 1.0\r\n"
        f'Content-Type: multipart/alternative; boundary="{boundary}"\r\n'
        f"\r\n"
        f"--{boundary}\r\n"
        f"Content-Type: text/plain; charset=UTF-8\r\n"
        f"\r\n"
        f"{body_plain}\r\n"
        f"\r\n"
        f"--{boundary}\r\n"
        f"Content-Type: text/html; charset=UTF-8\r\n"
        f"\r\n"
        f"<html><body>{body_html}</body></html>\r\n"
        f"\r\n"
        f"--{boundary}--\r\n"
    )

    encoded = base64.urlsafe_b64encode(raw_message.encode("utf-8")).decode("utf-8")
    payload = json.dumps({"message": {"raw": encoded}})

    if DRY_RUN:
        print(f"  [{i}] {ctype:8s} → {to} (name={name}, company={company})")
        log.append({
            "to": to, "type": ctype, "company": company, "name": name,
            "subject": subject, "status": "dry-run",
        })
        created += 1
        continue

    result = subprocess.run(
        [
            "gws", "gmail", "users", "drafts", "create",
            "--params", json.dumps({"userId": "me"}),
            "--json", payload,
        ],
        capture_output=True, text=True,
    )

    if result.returncode == 0:
        print(f"  ✓ [{i}/{len(contacts)}] {ctype:8s} → {to}")
        log.append({
            "to": to, "type": ctype, "company": company, "name": name,
            "subject": subject, "status": "drafted",
        })
        created += 1
    else:
        print(f"  ✗ [{i}/{len(contacts)}] FAILED → {to}")
        print(f"    Error: {result.stderr.strip() or result.stdout.strip()}")
        log.append({
            "to": to, "type": ctype, "company": company, "name": name,
            "subject": subject, "status": "failed",
            "error": result.stderr.strip(),
        })
        failed += 1

# ── SAVE LOG ──────────────────────────────────────────────────────────────────
with open("new_email_draft_log.json", "w") as f:
    json.dump(log, f, indent=2)

print(f"\n{'='*50}")
print(f"DRAFTS COMPLETE")
print(f"  Created : {created}")
print(f"  Failed  : {failed}")
print(f"  Total   : {len(contacts)}")
print(f"\n  → Review in Gmail Drafts before sending")
print(f"  → Full log saved to new_email_draft_log.json")
