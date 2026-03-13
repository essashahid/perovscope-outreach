#!/usr/bin/env python3
import json
import random
import base64
import subprocess

# ── CONFIG ───────────────────────────────────────────────────────────────────
SENDER = "esmail@perovscope.com"

import argparse

parser = argparse.ArgumentParser()
parser.add_argument(
    "--limit", type=int, default=None, help="Max drafts to create (e.g. --limit 5)"
)
args = parser.parse_args()
LIMIT = args.limit

# ── TEMPLATES ────────────────────────────────────────────────────────────────
# For contacts with "supplier evaluation" in subject (Manufacturers/Distributors)
TEMPLATES_SUPPLIER = [
    {
        "label": "Soft check-in",
        "body": """Hi,

Just circling back on my earlier note about Perovscope. We've had some good early conversations with other manufacturers and distributors, and I'd still love to get your take on whether datasheet-backed specs and delivery performance reflect a fair way to compare suppliers.

No pressure at all - even a quick one-line reaction would be really helpful.
""",
    },
    {
        "label": "Peer signal angle",
        "body": """Hi,

Just following up on my earlier note about Perovscope. We've been hearing from a few procurement teams that comparing suppliers on specs and delivery data matches how they already think about sourcing - curious if that resonates with your experience too.

Would love even a quick reaction if you have a moment.
""",
    },
    {
        "label": "Invite to contribute",
        "body": """Hi,

Quick follow-up on my previous note - if you're open to it, I'd love to get your perspective as a supplier on the most important criteria buyers should use when comparing partners (e.g., lead time consistency, warranty handling, after-sales support).

If helpful, I can share a 1-page preview of how Perovscope structures supplier comparisons. Would you be open to a short 15-minute call next week?
""",
    },
]

# For contacts with "vendor selection" in subject (Installers)
TEMPLATES_INSTALLER = [
    {
        "label": "Soft check-in",
        "body": """Hi,

Just circling back on my earlier note about Perovscope. I'd still love to get your take on whether datasheet-backed specs and delivery performance reflect a fair way to compare suppliers from a procurement standpoint.

No pressure - even a one-line reaction would be really helpful.
""",
    },
    {
        "label": "Peer signal angle",
        "body": """Hi,

Following up briefly on my earlier note. We've been hearing from procurement teams that comparing suppliers on specs and delivery data matches how they already think about sourcing - curious if that resonates with your experience too.

Would love a quick reaction if you have a moment.
""",
    },
    {
        "label": "Framework preview",
        "body": """Hi,

Quick follow-up on my previous note - from a procurement point of view, I'd value your input on the 2-3 indicators that best predict supplier reliability in real projects (not just on-paper specs).

If you're open, I can send a concise draft framework and get your thoughts in a short 15-minute discussion.
""",
    },
]

# ── SIGNATURE (HTML) ─────────────────────────────────────────────────────────
SIGNATURE_HTML = """<br><br><div><table cellpadding="0" cellspacing="0" style="color:rgb(40,40,40);font-family:Verdana,Geneva,sans-serif;font-size:12px;border-collapse:collapse;height:1px"><tbody><tr><td valign="top" style="padding:5px;vertical-align:top;border-collapse:collapse"><table cellpadding="0" cellspacing="0" style="line-height:18px"><tbody><tr><td nowrap style="vertical-align:middle;padding:0px 0px 0.1px"><p style="margin:0.1px;line-height:18px"><span style="color:rgb(34,34,34);font-family:Verdana;font-size:18px;font-weight:bold">Esmail Shahid Arshad</span></p></td></tr></tbody></table></td></tr><tr><td valign="top" style="padding:5px;vertical-align:top;border-collapse:collapse"><table cellpadding="0" cellspacing="0" style="line-height:14px"><tbody><tr><td style="vertical-align:middle;padding:0px 0px 0.1px"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tbody><tr><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:rgb(34,34,34);font-family:Verdana;font-size:14px">CEO &amp; Co-Founder</span></p></td><td style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:black;font-family:Arial;font-size:14px"> | </span></p></td><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:rgb(34,34,34);font-family:Verdana;font-size:14px">Perovscope</span></p></td></tr></tbody></table></td></tr></tbody></table><a href="https://calendly.com/esmail-perovscope/30min" target="_blank" style="font-family:Arial,Helvetica,sans-serif;font-size:small">Book a Demo</a></td></tr></tbody></table><br><table cellpadding="0" cellspacing="0" dir="LTR" style="color:rgb(40,40,40);font-family:Verdana,Geneva,sans-serif;font-size:12px;border-collapse:collapse;height:1px;direction:ltr"><tbody><tr><td valign="top" style="padding:0px 5px;vertical-align:top;border-collapse:collapse"><table cellpadding="0" cellspacing="0" style="line-height:14px"><tbody><tr><td nowrap style="vertical-align:middle;padding:0px 0px 20px"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial;font-size:14px"><tbody><tr><td style="vertical-align:middle"><p style="margin:1px"><img src="https://gifo.srv.wisestamp.com/i/ws1gl/ffffff/ff0097/64/0/0/t.png" alt="Icon" width="16" height="16" style="color:rgb(255,0,151);display:block;width:16px;height:16px"></p></td><td width="6" style="width:6px"></td><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><span style="color:rgb(34,34,34)"><a href="http://perovscope.com/" target="_blank">perovscope.com</a></span></p></td></tr></tbody></table></td></tr><tr><td nowrap style="vertical-align:middle;padding:0px 0px 0.1px"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial;font-size:14px"><tbody><tr><td style="vertical-align:middle"><p style="margin:1px"><img src="https://gifo.srv.wisestamp.com/i/ws1el/ffffff/ff0097/64/0/0/t.png" alt="Icon" width="16" height="16" style="color:rgb(255,0,151);display:block;width:16px;height:16px"></p></td><td width="6" style="width:6px"></td><td nowrap style="vertical-align:middle;padding:0.1px"><p style="margin:0.1px;line-height:14px"><a href="mailto:esmail@perovscope.com" rel="nofollow noreferrer" target="_blank" style="text-decoration:unset"><span style="color:rgb(34,34,34)">esmail@perovscope.com</span></a></p></td></tr></tbody></table></td></tr></tbody></table></td></tr><tr><td valign="top" style="padding:30px 5px 5px;vertical-align:top"><table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:1px;line-height:2.5px"><tbody><tr><td colspan="0"><p style="margin:1px"><a href="https://www.linkedin.com/in/esmailarshad/" rel="nofollow noreferrer" target="_blank"><img src="https://gifo.srv.wisestamp.com/i/linkedin/ff0097/ffffff/52/18/circle/bg.png" alt="Linkedin Icon" width="31" height="31" style="color:rgb(255,255,255);display:block;width:31px;height:31px"></a></p></td></tr></tbody></table></td></tr></tbody></table></div>"""

# ── LOAD CONTACTS & NAMES ────────────────────────────────────────────────────
with open("needs_followup.json") as f:
    contacts = json.load(f)

with open("contact_names.json") as f:
    contact_names = json.load(f)

if LIMIT:
    contacts = contacts[:LIMIT]
limit_str = f" (limit: {LIMIT})" if LIMIT else ""
print(f"Loaded {len(contacts)} contacts{limit_str} — creating drafts...\n")

created = 0
failed = 0
log = []

for contact in contacts:
    to = contact["to"]
    subject = contact["subject"]
    thread_id = contact["threadId"]
    msg_id = contact["messageId"]

    if "vendor selection" in subject.lower():
        tmpl = random.choice(TEMPLATES_INSTALLER)
    else:
        tmpl = random.choice(TEMPLATES_SUPPLIER)
    reply_subject = "Re: " + subject

    # Look up name from contact_names.json (extracted from original email greeting)
    name = contact_names.get(to, "").strip()
    greeting = f"Hi {name}," if name else "Hi,"

    boundary = "==BOUNDARY_PEROVSCOPE=="
    body_plain = tmpl["body"].replace("Hi,", greeting)
    body_html = (
        body_plain.replace("\n\n", "<br><br>").replace("\n", "<br>") + SIGNATURE_HTML
    )

    raw_message = (
        f"From: {SENDER}\r\n"
        f"To: {to}\r\n"
        f"Subject: {reply_subject}\r\n"
        f"In-Reply-To: {msg_id}\r\n"
        f"References: {msg_id}\r\n"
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

    payload = json.dumps({"message": {"raw": encoded, "threadId": thread_id}})

    result = subprocess.run(
        [
            "gws",
            "gmail",
            "users",
            "drafts",
            "create",
            "--params",
            json.dumps({"userId": "me"}),
            "--json",
            payload,
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode == 0:
        print(f"✓ Draft created → {to} [{tmpl['label']}]")
        log.append(
            {
                "to": to,
                "template": tmpl["label"],
                "subject": reply_subject,
                "status": "drafted",
            }
        )
        created += 1
    else:
        print(f"✗ FAILED → {to}")
        print(f"  Error: {result.stderr.strip() or result.stdout.strip()}")
        log.append(
            {
                "to": to,
                "template": tmpl["label"],
                "subject": reply_subject,
                "status": "failed",
                "error": result.stderr.strip(),
            }
        )
        failed += 1

# ── SAVE LOG ──────────────────────────────────────────────────────────────────
with open("draft_log.json", "w") as f:
    json.dump(log, f, indent=2)

print(f"\n{'='*50}")
print(f"DRAFTS COMPLETE")
print(f"  Created : {created}")
print(f"  Failed  : {failed}")
print(f"\n  → Review in Gmail Drafts, then run send_followups.py when ready")
print(f"  → Full log saved to draft_log.json")
