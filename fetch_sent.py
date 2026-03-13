import json, subprocess

with open('sent_ids.json') as f:
    ids = json.load(f)

print(f'Fetching {len(ids)} emails...\n')

for mid in ids:
    result = subprocess.run(
        ['gws', 'gmail', 'users', 'messages', 'get', '--params',
         json.dumps({'userId': 'me', 'id': mid, 'format': 'full'})],
        capture_output=True, text=True
    )
    try:
        msg = json.loads(result.stdout)
        headers = {h['name']: h['value'] for h in msg['payload']['headers']}
        print(f"To: {headers.get('To', 'N/A')}")
        print(f"Subject: {headers.get('Subject', 'N/A')}")
        print(f"Date: {headers.get('Date', 'N/A')}")
        print(f"ID: {mid} | Thread: {msg['threadId']}")
        print(f"Message-ID: {headers.get('Message-ID', 'N/A')}")
        print('---')
    except Exception as e:
        print(f'Failed to fetch {mid}: {e}')
        print('---')
