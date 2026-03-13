import json, subprocess

with open('sent_ids.json') as f:
    ids = json.load(f)

skip_subjects = {'Gmail API Signature Test', 'Gmail API Working', 'Testing', 'Sourcing interest', 'Re: Hi', 'Re: Perovscope Into'}
no_reply = []
got_reply = []

for mid in ids:
    result = subprocess.run(
        ['gws', 'gmail', 'users', 'messages', 'get', '--params',
         json.dumps({'userId': 'me', 'id': mid, 'format': 'full'})],
        capture_output=True, text=True
    )
    msg = json.loads(result.stdout)
    headers = {h['name']: h['value'] for h in msg['payload']['headers']}
    subj = headers.get('Subject', '')
    if subj in skip_subjects:
        continue

    # Check thread for replies
    tid = msg['threadId']
    thread_result = subprocess.run(
        ['gws', 'gmail', 'users', 'threads', 'get', '--params',
         json.dumps({'userId': 'me', 'id': tid, 'format': 'minimal'})],
        capture_output=True, text=True
    )
    thread = json.loads(thread_result.stdout)
    msg_count = len(thread.get('messages', []))

    entry = {
        'to': headers.get('To', ''),
        'subject': subj,
        'date': headers.get('Date', ''),
        'id': mid,
        'threadId': tid,
        'messageId': headers.get('Message-ID', ''),
        'replies': msg_count - 1
    }

    if msg_count > 1:
        got_reply.append(entry)
    else:
        no_reply.append(entry)

print(f"=== GOT REPLIES ({len(got_reply)}) ===\n")
for e in got_reply:
    print(f"To: {e['to']}")
    print(f"Subject: {e['subject']}")
    print(f"Replies: {e['replies']}")
    print('---')

print(f"\n=== NO REPLY - NEED FOLLOW UP ({len(no_reply)}) ===\n")
for e in no_reply:
    print(f"To: {e['to']}")
    print(f"Subject: {e['subject']}")
    print(f"Date: {e['date']}")
    print(f"Thread: {e['threadId']} | MsgID: {e['messageId']}")
    print('---')

json.dump(no_reply, open('needs_followup.json', 'w'), indent=2)
