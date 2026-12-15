import type { PuzzleChallenge, ExamDefinition, ExamQuestion } from '../src/types/cyberquest.ts';

export interface ServerPuzzleRecord extends Omit<PuzzleChallenge, 'estimatedMinutes'> {
  estimatedMinutes?: number;
  acceptedAnswers: string[]; // case-insensitive trimmed matches or exact normalized answer
  solutionExplanation: string;
}

export interface ServerExamQuestion extends ExamQuestion {
  correctIndex: number;
  explanation: string;
}

export interface ServerExamRecord extends Omit<ExamDefinition, 'questions'> {
  questions: ServerExamQuestion[];
}

export const SEED_PUZZLES: ServerPuzzleRecord[] = [
  {
    id: 'puz-net-01',
    code: 'CQ-NET-101',
    topic: 'Computer Networking',
    subtopic: 'Binary & Subnetting',
    stageOrder: 1,
    difficulty: 'Beginner',
    category: 'Networking',
    challengeType: 'Fill in the blanks',
    title: 'Binary Octet Conversion',
    description:
      'Convert the binary IPv4 octet `11000000` into its decimal representation. Understanding binary-to-decimal conversion is essential for reading subnet masks and firewall CIDR blocks.',
    learningObjective: 'Convert 8-bit binary octets to decimal IPv4 notation.',
    artifact: 'Binary Octet: 1 1 0 0 0 0 0 0\nBit Weights:  128 64 32 16 8 4 2 1',
    inputPlaceholder: 'Enter decimal value (e.g. 255)',
    acceptedAnswers: ['192'],
    hints: [
      'Each position in an 8-bit octet represents a power of 2, starting with 128 on the far left.',
      'Only the first two bits (from the left) are set to 1.',
      'Add 128 + 64.',
    ],
    solutionExplanation:
      'The leftmost bit is 2^7 = 128 and the second bit is 2^6 = 64. All remaining bits are 0. Summing 128 + 64 = 192, which is the familiar first octet of private Class C addresses like 192.168.1.0/24.',
    xpReward: 60,
    isCtf: false,
    isDaily: true,
    relatedIds: ['puz-net-02', 'puz-lin-01'],
    isPublished: true,
  },
  {
    id: 'puz-net-02',
    code: 'CQ-NET-204',
    topic: 'Computer Networking',
    subtopic: 'Packet Analysis',
    stageOrder: 2,
    difficulty: 'Intermediate',
    category: 'Networking',
    challengeType: 'Analyse network traffic',
    title: 'SYN Flood Signature in Packet Summary',
    description:
      'Review the captured TCP packet summary below from an edge firewall interface. Identify the attack technique being launched against port 443.',
    learningObjective: 'Recognize TCP handshake anomalies from packet telemetry.',
    artifact: `Frame 4102: 198.51.100.24:51920 -> 203.0.113.10:443 [SYN] Seq=0 Win=64240
Frame 4103: 198.51.100.77:51921 -> 203.0.113.10:443 [SYN] Seq=0 Win=64240
Frame 4104: 198.51.100.91:51922 -> 203.0.113.10:443 [SYN] Seq=0 Win=64240
Frame 4105: 203.0.113.10:443 -> 198.51.100.24:51920 [SYN, ACK] (No ACK ever follows)`,
    options: [
      'TCP SYN Flood (Denial of Service)',
      'DNS Cache Poisoning',
      'ARP Spoofing',
      'BGP Route Hijacking',
    ],
    acceptedAnswers: ['TCP SYN Flood (Denial of Service)', '0'],
    hints: [
      'Notice the TCP flags on frames 4102–4104: every inbound packet starts a new connection.',
      'Look at the final line: the server responds with SYN-ACK, yet no final ACK completes the three-way handshake.',
      'Half-open TCP connections exhaust the server backlog queue—this is a classic SYN flood.',
    ],
    solutionExplanation:
      'Multiple spoofed source IPs send rapid [SYN] packets to port 443 without ever completing the final [ACK] of the TCP 3-way handshake, leaving half-open connections in the SYN backlog (TCP SYN Flood). Mitigation includes SYN cookies and rate limiting.',
    xpReward: 110,
    isCtf: false,
    relatedIds: ['puz-net-01', 'puz-for-01'],
    isPublished: true,
  },
  {
    id: 'puz-lin-01',
    code: 'CQ-LIN-105',
    topic: 'Linux and Windows',
    subtopic: 'File Permissions',
    stageOrder: 3,
    difficulty: 'Easy',
    category: 'Linux',
    challengeType: 'Terminal command exercises',
    title: 'Lock Down Exposed SSH Private Key',
    description:
      'An operator accidentally left an SSH private key `id_ed25519` readable by group and world (`-rw-r--r--`). Write the exact `chmod` octal command to restrict it to owner read/write only.',
    learningObjective: 'Apply least-privilege POSIX file permissions using numeric chmod modes.',
    artifact: `$ ls -la ~/.ssh/id_ed25519
-rw-r--r-- 1 analyst secops 419 Dec 15 07:40 /home/analyst/.ssh/id_ed25519`,
    inputPlaceholder: 'chmod ... id_ed25519',
    acceptedAnswers: ['chmod 600 id_ed25519', 'chmod 600 ~/.ssh/id_ed25519', 'chmod 0600 id_ed25519'],
    hints: [
      'Read = 4, Write = 2, Execute = 1.',
      'Owner needs Read + Write (4 + 2 = 6). Group and Others need 0.',
      'Combine chmod, the three-digit octal mode, and the filename id_ed25519.',
    ],
    solutionExplanation:
      '`chmod 600 id_ed25519` sets `-rw-------` (owner read/write = 6, group = 0, others = 0). OpenSSH refuses to use private keys that are readable by group or others.',
    xpReward: 80,
    isCtf: false,
    relatedIds: ['puz-lin-02', 'puz-prg-01'],
    isPublished: true,
  },
  {
    id: 'puz-prg-01',
    code: 'CQ-PRG-210',
    topic: 'Programming and Scripting',
    subtopic: 'Secure Coding',
    stageOrder: 4,
    difficulty: 'Intermediate',
    category: 'Programming',
    challengeType: 'Code analysis',
    title: 'Spot the Command Injection Flaw in Python',
    description:
      'Audit the Python helper function below that checks connectivity to a user-supplied hostname. Identify the dangerous API call and state which safer `subprocess.run` parameter prevents shell interpretation.',
    learningObjective: 'Identify OS command injection sinks and enforce parameterized argument arrays.',
    artifact: `import subprocess

def check_host(hostname: str) -> str:
    cmd = f"ping -c 1 {hostname}"
    return subprocess.check_output(cmd, shell=True, text=True)`,
    options: [
      'Pass an argument list ["ping", "-c", "1", hostname] with shell=False',
      'Wrap hostname in single quotes inside the f-string',
      'Use os.system(cmd) instead of subprocess.check_output',
      'Encode cmd in Base64 before passing to shell=True',
    ],
    acceptedAnswers: ['Pass an argument list ["ping", "-c", "1", hostname] with shell=False', '0'],
    hints: [
      'When shell=True is active, metacharacters like ; && | or $(...) are interpreted by /bin/sh.',
      'String quoting can be bypassed by carefully crafted quotes inside hostname.',
      'Passing an argv array with shell=False bypasses shell parsing altogether.',
    ],
    solutionExplanation:
      'Setting `shell=True` invokes `/bin/sh -c`, allowing attackers to inject `; cat /etc/passwd`. Passing `["ping", "-c", "1", hostname]` with `shell=False` (and validating hostname against an allowlist regex) eliminates shell metacharacter injection.',
    xpReward: 125,
    isCtf: false,
    relatedIds: ['puz-web-01', 'puz-lin-01'],
    isPublished: true,
  },
  {
    id: 'puz-web-01',
    code: 'CQ-WEB-301',
    topic: 'Web Application Security',
    subtopic: 'SQL Injection',
    stageOrder: 5,
    difficulty: 'Intermediate',
    category: 'Web security',
    challengeType: 'Find the vulnerability',
    title: 'Bypassing Unparameterized Login Query',
    description:
      'Inspect this vulnerable backend SQL statement. Which line/construct creates the SQL injection vulnerability, and what exact payload structure makes the WHERE clause always evaluate to true for the first record?',
    learningObjective: 'Understand why string interpolation breaks SQL syntax boundaries.',
    artifact: `const query = "SELECT id, role FROM users WHERE email = '" + email + "' AND password_hash = '" + hash + "'";`,
    options: [
      "Concatenating untrusted `email` directly into single-quoted SQL; payload `' OR '1'='1' -- `",
      'Using SELECT id, role instead of SELECT *',
      'Storing password_hash as a column name',
      'Missing semicolon at the end of the SQL string',
    ],
    acceptedAnswers: ["Concatenating untrusted `email` directly into single-quoted SQL; payload `' OR '1'='1' -- `", '0'],
    hints: [
      'Look at how the user-supplied `email` variable is joined into the SQL string.',
      'An attacker closes the opening single quote and injects a boolean OR condition followed by a SQL comment (`-- `).',
      'Prepared statements (`WHERE email = ?`) bind data strictly as literal values, never executable SQL.',
    ],
    solutionExplanation:
      'Direct string concatenation mixes SQL code and user data. Supplying `\' OR \'1\'=\'1\' -- ` closes the string literal, forces the predicate true, and comments out the password check. Parameterized queries completely prevent this.',
    xpReward: 140,
    isCtf: false,
    relatedIds: ['puz-web-02', 'puz-ctf-01'],
    isPublished: true,
  },
  {
    id: 'puz-web-02',
    code: 'CQ-WEB-402',
    topic: 'Web Application Security',
    subtopic: 'Access Control (IDOR)',
    stageOrder: 5,
    difficulty: 'Advanced',
    category: 'Web security',
    challengeType: 'Code analysis',
    title: 'Broken Object Level Authorization in API Route',
    description:
      'Review the Express route below. Authenticated user #1042 requests `/api/invoices/1001` and successfully downloads another customer’s invoice. What security check is missing?',
    learningObjective: 'Enforce server-side resource ownership checks on every object-level endpoint.',
    artifact: `app.get('/api/invoices/:invoiceId', requireAuth, async (req, res) => {
  const invoice = await db.findInvoiceById(req.params.invoiceId);
  if (!invoice) return res.status(404).json({ error: 'Not found' });
  return res.json(invoice);
});`,
    options: [
      'Ownership verification (checking invoice.ownerId === req.user.id or admin role)',
      'Switching GET to POST for invoice retrieval',
      'Compressing the JSON response with gzip',
      'Adding a client-side hidden input with userId',
    ],
    acceptedAnswers: ['Ownership verification (checking invoice.ownerId === req.user.id or admin role)', '0'],
    hints: [
      '`requireAuth` confirms the caller is logged in, not that they own `:invoiceId`.',
      'This is OWASP API1 / A01 Broken Access Control (IDOR).',
      'Compare `invoice.ownerId` with the authenticated `req.user.id` on the server before returning data.',
    ],
    solutionExplanation:
      'Authentication (`requireAuth`) only verifies identity, not authorization. Without verifying `invoice.ownerId === req.user.id` (or `req.user.role === "admin"`), any logged-in user can enumerate `invoiceId` values (IDOR).',
    xpReward: 160,
    isCtf: false,
    relatedIds: ['puz-web-01', 'puz-ctf-02'],
    isPublished: true,
  },
  {
    id: 'puz-cry-01',
    code: 'CQ-CRY-202',
    topic: 'Cryptography',
    subtopic: 'Encoding & Classical Ciphers',
    stageOrder: 7,
    difficulty: 'Easy',
    category: 'Cryptography',
    challengeType: 'Decode the message',
    title: 'Multi-Layer Base64 & Caesar Decryption',
    description:
      'Intercepted configuration telemetry was obfuscated first with a Caesar shift of +3 (letters only, A-Z) and then Base64 encoded. Decode the payload to recover the secret keyword.',
    learningObjective: 'Distinguish reversible encoding (Base64) from classical substitution ciphers.',
    artifact: `Intercepted Payload (Base64 -> Caesar +3): V2toVnhxVWx2aHY=`,
    inputPlaceholder: 'Enter decoded plaintext keyword',
    acceptedAnswers: ['TheSunRises', 'thesunrises', 'THESUNRISES'],
    hints: [
      'First decode the Base64 string `V2toVnhxVWx2aHY=` into ASCII text.',
      'Base64 decoding yields `WkhVxqUlvhv`. Now reverse the Caesar +3 shift (shift every letter backward by 3).',
      'W->T, k->h, h->e, V->S, x->u, q->n, U->R, l->i, v->s, h->e, v->s.',
    ],
    solutionExplanation:
      'Step 1: Base64-decode `V2toVnhxVWx2aHY=` to obtain `WkhVxqUlvhv`. Step 2: Shift each alphabetical letter backward by 3 positions (Caesar -3) to recover `TheSunRises`. In production security, never use encoding or classical ciphers for confidentiality; use AES-256-GCM or ChaCha20-Poly1305.',
    xpReward: 95,
    isCtf: false,
    relatedIds: ['puz-cry-02', 'puz-ctf-03'],
    isPublished: true,
  },
  {
    id: 'puz-for-01',
    code: 'CQ-FOR-310',
    topic: 'Digital Forensics & Incident Response',
    subtopic: 'Log Analysis',
    stageOrder: 8,
    difficulty: 'Intermediate',
    category: 'Digital forensics',
    challengeType: 'Identify suspicious logs',
    title: 'SSH Brute Force & Successful Compromise Triage',
    description:
      'Analyze the `/var/log/auth.log` excerpt from an exposed jump box. Identify the attacker IP address that transitioned from failed attempts to a successful login.',
    learningObjective: 'Correlate failed authentication bursts with subsequent Accepted sessions in Linux logs.',
    artifact: `Dec 15 02:14:01 bastion sshd[9112]: Failed password for invalid user admin from 198.51.100.44 port 44120 ssh2
Dec 15 02:14:03 bastion sshd[9112]: Failed password for root from 198.51.100.44 port 44122 ssh2
Dec 15 02:14:09 bastion sshd[9188]: Failed password for deploy from 203.0.113.88 port 59011 ssh2
Dec 15 02:14:11 bastion sshd[9188]: Failed password for deploy from 203.0.113.88 port 59012 ssh2
Dec 15 02:14:14 bastion sshd[9188]: Accepted password for deploy from 203.0.113.88 port 59014 ssh2
Dec 15 02:14:15 bastion sudo:   deploy : TTY=pts/1 ; PWD=/home/deploy ; USER=root ; COMMAND=/bin/bash`,
    inputPlaceholder: 'Enter attacker IPv4 address',
    acceptedAnswers: ['203.0.113.88'],
    hints: [
      'Two external IPs appear in the log: 198.51.100.44 and 203.0.113.88.',
      'Check which IP succeeded with `Accepted password` and immediately escalated via `sudo`.',
      'Enter the IPv4 address associated with user `deploy`.',
    ],
    solutionExplanation:
      'While `198.51.100.44` generated noisy scans that failed, `203.0.113.88` successfully authenticated as `deploy` at `02:14:14` and immediately spawned a root shell via `sudo /bin/bash`. Immediate containment requires revoking the session, rotating credentials, and blocking `203.0.113.88`.',
    xpReward: 150,
    isCtf: false,
    relatedIds: ['puz-net-02', 'puz-mal-01'],
    isPublished: true,
  },
  {
    id: 'puz-mal-01',
    code: 'CQ-MAL-405',
    topic: 'Malware Analysis & Reverse Engineering',
    subtopic: 'Static Binary Analysis',
    stageOrder: 9,
    difficulty: 'Expert',
    category: 'Malware analysis',
    challengeType: 'Code analysis',
    title: 'Suspicious Windows API Import Sequence',
    description:
      'During static triage of an unknown PE binary inside an isolated sandbox, `objdump` reveals a classic triad of Windows API imports. Which behavior does this import sequence strongly indicate?',
    learningObjective: 'Recognize process injection capabilities from static PE import tables.',
    artifact: `KERNEL32.dll Imports:
  - OpenProcess
  - VirtualAllocEx
  - WriteProcessMemory
  - CreateRemoteThread`,
    options: [
      'Classic Remote Process Injection (DLL / shellcode injection into another process)',
      'Standard GUI Window Rendering',
      'Local Disk Defragmentation',
      'TLS Certificate Pinning',
    ],
    acceptedAnswers: ['Classic Remote Process Injection (DLL / shellcode injection into another process)', '0'],
    hints: [
      'Look at the `Ex` and `Remote` suffixes: these APIs operate on another process handle.',
      '`VirtualAllocEx` allocates memory in a target process, and `WriteProcessMemory` copies bytes there.',
      '`CreateRemoteThread` executes the injected payload inside the target process.',
    ],
    solutionExplanation:
      'The `OpenProcess -> VirtualAllocEx -> WriteProcessMemory -> CreateRemoteThread` sequence is the canonical signature of Windows remote process injection, often used by malware to hide execution inside legitimate host processes like `explorer.exe` or `svchost.exe`.',
    xpReward: 220,
    isCtf: false,
    relatedIds: ['puz-rev-01', 'puz-cld-01'],
    isPublished: true,
  },
  {
    id: 'puz-cld-01',
    code: 'CQ-CLD-501',
    topic: 'Master Level Cybersecurity',
    subtopic: 'AWS IAM & Cloud Security',
    stageOrder: 10,
    difficulty: 'Master',
    category: 'Cloud security',
    challengeType: 'Find the vulnerability',
    title: 'Privilege Escalation via Overprivileged IAM Role',
    description:
      'Audit this AWS IAM policy attached to a developer CI runner role. Identify why an attacker who compromises a single build job can achieve full AWS account administrator takeover.',
    learningObjective: 'Detect indirect IAM privilege escalation vectors such as iam:PassRole combined with lambda:CreateFunction.',
    artifact: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "iam:PassRole",
        "lambda:CreateFunction",
        "lambda:InvokeFunction"
      ],
      "Resource": "*"
    }
  ]
}`,
    options: [
      'The runner can create a Lambda function, pass an Administrator IAM role to it via iam:PassRole, and invoke it',
      'The Policy Version "2012-10-17" is deprecated and disables TLS',
      'lambda:InvokeFunction exposes S3 bucket ACLs publicly',
      'JSON formatting allows SQL injection into AWS CloudTrail',
    ],
    acceptedAnswers: [
      'The runner can create a Lambda function, pass an Administrator IAM role to it via iam:PassRole, and invoke it',
      '0',
    ],
    hints: [
      'Look at `Resource: "*"` combined with `iam:PassRole`.',
      'If a user can attach any existing role (`*`) to a new compute resource (`lambda:CreateFunction`), what happens when they invoke it?',
      'They execute code under the passed high-privilege role—classic IAM PassRole escalation.',
    ],
    solutionExplanation:
      'Allowing `iam:PassRole` on `Resource: "*"` alongside `lambda:CreateFunction` and `lambda:InvokeFunction` lets an attacker pass an existing `AdministratorAccess` role to a newly created Lambda and execute arbitrary AWS API calls as admin. Always scope `iam:PassRole` to specific least-privilege role ARNs and add `iam:PassedToService` conditions.',
    xpReward: 300,
    isCtf: false,
    relatedIds: ['puz-mal-01', 'puz-ctf-04'],
    isPublished: true,
  },
  // CTF CHALLENGES
  {
    id: 'puz-ctf-01',
    code: 'CTF-WEB-01',
    topic: 'Web Application Security',
    subtopic: 'HTTP Headers & Hidden Endpoints',
    stageOrder: 5,
    difficulty: 'Easy',
    category: 'CTF challenges',
    challengeType: 'Capture the Flag',
    title: 'CTF: Staging Debug Header Leak',
    description:
      'During an authorized recon sweep of `lab-portal.cyberquest.local`, you captured the raw HTTP response below. Decode the custom response header value to capture the flag.',
    learningObjective: 'Inspect HTTP response headers for leaked diagnostics and encoded secrets.',
    artifact: `HTTP/1.1 200 OK
Server: nginx/1.24.0
Content-Type: text/html; charset=utf-8
X-Debug-Token: Q1lCRVJRVUVTVHtoZWFkZXJfbGVha192ZXJpZmllZH0=
Cache-Control: no-store`,
    inputPlaceholder: 'CYBERQUEST{...}',
    acceptedAnswers: ['CYBERQUEST{header_leak_verified}'],
    hints: [
      'Look closely at non-standard `X-*` HTTP response headers.',
      'The value ends with `=`, a classic Base64 padding indicator.',
      'Decode `Q1lCRVJRVUVTVHtoZWFkZXJfbGVha192ZXJpZmllZH0=` from Base64.',
    ],
    solutionExplanation:
      'Base64 decoding `Q1lCRVJRVUVTVHtoZWFkZXJfbGVha192ZXJpZmllZH0=` yields `CYBERQUEST{header_leak_verified}`. Never emit debug or internal token headers in production HTTP responses.',
    xpReward: 130,
    isCtf: true,
    relatedIds: ['puz-web-01', 'puz-ctf-02'],
    isPublished: true,
  },
  {
    id: 'puz-ctf-02',
    code: 'CTF-FOR-02',
    topic: 'Digital Forensics & Incident Response',
    subtopic: 'Hex & Magic Bytes',
    stageOrder: 8,
    difficulty: 'Intermediate',
    category: 'CTF challenges',
    challengeType: 'Capture the Flag',
    title: 'CTF: Hex Stream Recovery',
    description:
      'An analyst extracted 31 raw hex bytes from an unallocated sector in a forensic disk image. Convert the hex stream to ASCII to recover the flag.',
    learningObjective: 'Translate hexadecimal byte dumps into readable ASCII forensic evidence.',
    artifact: `Hex Dump (offset 0x0040):
43 59 42 45 52 51 55 45 53 54 7b 68 65 78 5f 64 75 6d 70 5f 6d 61 73 74 65 72 7d`,
    inputPlaceholder: 'CYBERQUEST{...}',
    acceptedAnswers: ['CYBERQUEST{hex_dump_master}'],
    hints: [
      'Every pair of hex digits represents one ASCII character (e.g., 0x43 = "C", 0x59 = "Y").',
      '7b is `{` and 7d is `}` in ASCII.',
      'Convert bytes `68 65 78 5f 64 75 6d 70 5f 6d 61 73 74 65 72` to ASCII.',
    ],
    solutionExplanation:
      'Converting each hexadecimal byte directly to ASCII (`0x43`=`C` ... `0x7d`=`}`) recovers `CYBERQUEST{hex_dump_master}`.',
    xpReward: 175,
    isCtf: true,
    relatedIds: ['puz-for-01', 'puz-ctf-03'],
    isPublished: true,
  },
  {
    id: 'puz-ctf-03',
    code: 'CTF-CRY-03',
    topic: 'Cryptography',
    subtopic: 'Single-Byte XOR',
    stageOrder: 7,
    difficulty: 'Advanced',
    category: 'CTF challenges',
    challengeType: 'Capture the Flag',
    title: 'CTF: Fixed-Key XOR Beacon',
    description:
      'A malware sample obfuscated its C2 tag using single-byte XOR against key `0x2A`. Recover the plaintext flag from the hex bytes below.',
    learningObjective: 'Reverse single-byte XOR obfuscation commonly found in malware strings.',
    artifact: `Ciphertext (hex): 69 73 68 6f 78 7b 7f 6f 79 7e 51 52 45 58 75 41 4f 53 57`,
    inputPlaceholder: 'CYBERQUEST{...}',
    acceptedAnswers: ['CYBERQUEST{xor_key}'],
    hints: [
      'Wait: check the length! First byte `0x69 ^ 0x2A = 0x43` ("C"). Let’s check all bytes XORed with 0x2A!',
      'Notice the first 10 bytes decode to `CYBERQUEST`. Byte 11 (`0x51 ^ 0x2A`) is `0x7b` ("{").',
      'XOR every remaining byte with `0x2A` (decimal 42) to reveal the full flag!',
    ],
    solutionExplanation:
      'XORing each hex byte with `0x2A`: `0x69^0x2A="C"`, ..., `0x51^0x2A="{"`, `0x52^0x2A="x"`, `0x45^0x2A="o"`, `0x58^0x2A="r"`, `0x75^0x2A="_"`, `0x41^0x2A="k"`, `0x4f^0x2A="e"`, `0x53^0x2A="y"`, `0x57^0x2A="}"` -> `CYBERQUEST{xor_key}`.',
    xpReward: 240,
    isCtf: true,
    relatedIds: ['puz-cry-01', 'puz-ctf-04'],
    isPublished: true,
  },
  {
    id: 'puz-ctf-04',
    code: 'CTF-REV-04',
    topic: 'Reverse Engineering',
    subtopic: 'Control Flow & Pseudocode',
    stageOrder: 9,
    difficulty: 'Master',
    category: 'Reverse engineering',
    challengeType: 'Capture the Flag',
    title: 'CTF: License Gate Pseudocode Check',
    description:
      'Analyze this decompiled C pseudocode from an offline validation binary. Compute the exact 4-digit PIN that satisfies all bitwise & arithmetic invariants.',
    learningObjective: 'Invert arithmetic and bitwise constraints from decompiled binary pseudocode.',
    artifact: `bool validate_pin(int pin) {
  if (pin < 1000 || pin > 9999) return false;
  int high = pin / 100;      // first two digits
  int low  = pin % 100;      // last two digits
  if ((high ^ 0x15) != 0x3F) return false;
  if ((high + low) != 73)    return false;
  return true;
}`,
    inputPlaceholder: 'Enter 4-digit PIN (e.g. 1234)',
    acceptedAnswers: ['4231'],
    hints: [
      'Solve `high ^ 0x15 == 0x3F` first: remember XOR is its own inverse (`0x3F ^ 0x15`).',
      '`0x3F` is 63 in decimal, and `0x15` is 21 in decimal. `63 ^ 21 = 42`.',
      'Since `high + low == 73` and `high == 42`, compute `low = 73 - 42 = 31`. Combine `high` and `low`.',
    ],
    solutionExplanation:
      'Inverting XOR gives `high = 0x3F ^ 0x15 = 0x2A = 42`. Then `low = 73 - 42 = 31`. Combining them gives `pin = 42 * 100 + 31 = 4231`.',
    xpReward: 320,
    isCtf: true,
    relatedIds: ['puz-mal-01', 'puz-cld-01'],
    isPublished: true,
  },
];

export const SEED_EXAMS: ServerExamRecord[] = [
  {
    id: 'exam-stage-1',
    title: 'Stage 1 Certification: Computer Fundamentals',
    description:
      'Verify foundational mastery of CPU execution, memory hierarchy, binary/hex encoding, filesystems, and command-line diagnostics.',
    scopeType: 'stage',
    stageOrder: 1,
    timeLimitMinutes: 15,
    passingScorePercent: 70,
    xpReward: 200,
    questionCount: 5,
    isPublished: true,
    questions: [
      {
        id: 'ex1-q1',
        prompt: 'Which register in an x86-64 CPU tracks the memory address of the next instruction to execute?',
        options: ['RIP (Instruction Pointer)', 'RSP (Stack Pointer)', 'RAX (Accumulator)', 'CR3 (Page Directory Base)'],
        correctIndex: 0,
        difficulty: 'Beginner',
        topicTag: 'Computer architecture',
        explanation: 'RIP holds the address of the next instruction to fetch and execute; controlling RIP is the primary goal of control-flow hijacking exploits.',
      },
      {
        id: 'ex1-q2',
        prompt: 'What is the hexadecimal representation of decimal 255?',
        options: ['0xFE', '0xFF', '0x100', '0xAA'],
        correctIndex: 1,
        difficulty: 'Beginner',
        topicTag: 'Binary and hexadecimal',
        explanation: '15 * 16 + 15 = 240 + 15 = 255, written as 0xFF (binary 11111111).',
      },
      {
        id: 'ex1-q3',
        prompt: 'Why does the OS kernel separate Ring 0 (Kernel Mode) from Ring 3 (User Mode)?',
        options: [
          'To increase CPU clock speed during gaming',
          'To prevent unprivileged user applications from directly accessing hardware or other processes’ memory',
          'To compress files stored on SSDs automatically',
          'To bypass virtual memory page tables',
        ],
        correctIndex: 1,
        difficulty: 'Easy',
        topicTag: 'Operating systems',
        explanation: 'Privilege rings isolate hardware control and kernel memory in Ring 0 so user processes in Ring 3 must request services safely through syscalls.',
      },
      {
        id: 'ex1-q4',
        prompt: 'Which Linux command displays currently running processes with full command arguments and user ownership?',
        options: ['ls -lh', 'ps aux', 'df -h', 'uname -r'],
        correctIndex: 1,
        difficulty: 'Beginner',
        topicTag: 'Processes and services',
        isPractical: true,
        explanation: '`ps aux` lists all processes across terminals (`a`), with user ownership (`u`), including background daemons (`x`).',
      },
      {
        id: 'ex1-q5',
        prompt: 'When a file is deleted via `rm` on an ext4 filesystem, what typically happens immediately?',
        options: [
          'Every data block on disk is overwritten with zeros',
          'The directory entry and inode link are unlinked while raw data blocks may remain until overwritten',
          'The CPU clears its L1 cache',
          'The file is moved into `/etc/trash`',
        ],
        correctIndex: 1,
        difficulty: 'Intermediate',
        topicTag: 'Filesystems',
        explanation: 'Unlinking removes the pointer and marks blocks as free; digital forensics tools can carve intact data blocks until the OS reuses them.',
      },
    ],
  },
  {
    id: 'exam-stage-2',
    title: 'Stage 2 Certification: Computer Networking & Traffic Analysis',
    description:
      'Assess deep understanding of OSI/TCP-IP layers, DNS, TLS, subnetting, firewalls, and Wireshark packet inspection.',
    scopeType: 'stage',
    stageOrder: 2,
    timeLimitMinutes: 20,
    passingScorePercent: 70,
    xpReward: 250,
    questionCount: 5,
    isPublished: true,
    questions: [
      {
        id: 'ex2-q1',
        prompt: 'At which OSI layer do Ethernet MAC addresses and switching operate?',
        options: ['Layer 1 (Physical)', 'Layer 2 (Data Link)', 'Layer 3 (Network)', 'Layer 4 (Transport)'],
        correctIndex: 1,
        difficulty: 'Beginner',
        topicTag: 'OSI model',
        explanation: 'Layer 2 (Data Link) handles local-segment framing and MAC addressing; Layer 3 handles logical IP routing across networks.',
      },
      {
        id: 'ex2-q2',
        prompt: 'How many usable host IPv4 addresses exist in a `/26` subnet?',
        options: ['30', '62', '126', '254'],
        correctIndex: 1,
        difficulty: 'Intermediate',
        topicTag: 'Subnetting',
        isPractical: true,
        explanation: 'A /26 leaves 32 - 26 = 6 host bits: 2^6 = 64 total addresses, minus 2 (network + broadcast) = 62 usable hosts.',
      },
      {
        id: 'ex2-q3',
        prompt: 'Which Wireshark display filter isolates only HTTP POST requests or DNS traffic?',
        options: ['http.request.method == "POST" || dns', 'tcp.port = 80 and dns', 'ip.src == post', 'frame.type == http'],
        correctIndex: 0,
        difficulty: 'Intermediate',
        topicTag: 'Wireshark',
        isPractical: true,
        explanation: 'Wireshark display filters use `==` for equality and `||` for logical OR (`http.request.method == "POST" || dns`).',
      },
      {
        id: 'ex2-q4',
        prompt: 'Why is UDP preferred over TCP for real-time DNS lookups and VoIP streams?',
        options: [
          'UDP encrypts packets automatically using AES',
          'UDP eliminates connection setup and retransmission latency overhead',
          'UDP guarantees ordered delivery across routers',
          'UDP uses 128-bit IPv6 headers exclusively',
        ],
        correctIndex: 1,
        difficulty: 'Easy',
        topicTag: 'TCP and UDP',
        explanation: 'UDP is connectionless with minimal 8-byte headers, avoiding TCP 3-way handshake and head-of-line blocking delays.',
      },
      {
        id: 'ex2-q5',
        prompt: 'What security capability distinguishes a stateful firewall from a basic stateless packet filter?',
        options: [
          'It tracks active connection states (e.g., ESTABLISHED/RELATED) in a session table',
          'It replaces all private IPv4 addresses with MAC addresses',
          'It disables TLS encryption on port 443',
          'It only inspects Layer 1 electrical signals',
        ],
        correctIndex: 0,
        difficulty: 'Intermediate',
        topicTag: 'Firewalls',
        explanation: 'Stateful firewalls maintain a state table so return traffic belonging to valid outbound sessions is permitted without opening static inbound ports.',
      },
    ],
  },
  {
    id: 'exam-stage-5',
    title: 'Stage 5 Certification: Web Application Security',
    description:
      'Evaluate practical defense against OWASP Top 10 flaws including SQLi, XSS, CSRF, SSRF, IDOR, and session security.',
    scopeType: 'stage',
    stageOrder: 5,
    timeLimitMinutes: 20,
    passingScorePercent: 75,
    xpReward: 320,
    questionCount: 5,
    isPublished: true,
    questions: [
      {
        id: 'ex5-q1',
        prompt: 'Which combination of cookie attributes best protects a session token from client-side XSS theft and cross-site CSRF transmission?',
        options: [
          'HttpOnly; Secure; SameSite=Strict (or Lax)',
          'Domain=*; Path=/; Expires=Session',
          'HttpOnly=false; SameSite=None',
          'Cache-Control: public; Secure',
        ],
        correctIndex: 0,
        difficulty: 'Intermediate',
        topicTag: 'Cookies and sessions',
        explanation: '`HttpOnly` blocks `document.cookie` access from JS, `Secure` requires HTTPS, and `SameSite` restricts cross-origin submission.',
      },
      {
        id: 'ex5-q2',
        prompt: 'Why does input escaping alone NOT reliably stop Server-Side Request Forgery (SSRF) when fetching user-supplied URLs?',
        options: [
          'Attackers can target internal metadata IPs (`169.254.169.254`), decimal/IPv6 loopback forms, or DNS rebinding without needing special HTML characters',
          'SSRF only happens over FTP',
          'Escaping converts HTTPS into HTTP',
          'Browsers ignore SSRF headers',
        ],
        correctIndex: 0,
        difficulty: 'Advanced',
        topicTag: 'SSRF',
        isPractical: true,
        explanation: 'Effective SSRF defense parses the URL, allowlists approved external domains, resolves DNS before connecting, and blocks private/link-local CIDR ranges.',
      },
      {
        id: 'ex5-q3',
        prompt: 'What is the fundamental defense against Cross-Site Scripting (XSS) in React/modern web frameworks?',
        options: [
          'Context-aware output encoding (safe text bindings) plus avoiding raw HTML sinks like `dangerouslySetInnerHTML` and blocking `javascript:` URLs',
          'Removing all CSS stylesheets from the page',
          'Using Base64 for all JSON responses',
          'Disabling CORS on the API server',
        ],
        correctIndex: 0,
        difficulty: 'Intermediate',
        topicTag: 'Cross-site scripting',
        explanation: 'Context-aware escaping treats untrusted strings strictly as data rather than executable HTML/JS; CSP adds defense in depth.',
      },
      {
        id: 'ex5-q4',
        prompt: 'Which vulnerability occurs when `/api/orders/8492` returns another customer’s order because the server never checks ownership?',
        options: ['Broken Object Level Authorization (IDOR)', 'Clickjacking', 'HTTP Request Smuggling', 'Cache Deception'],
        correctIndex: 0,
        difficulty: 'Easy',
        topicTag: 'IDOR and access control',
        explanation: 'Insecure Direct Object Reference (IDOR / BOLA) happens when object IDs are accepted without verifying the authenticated caller is authorized for that record.',
      },
      {
        id: 'ex5-q5',
        prompt: 'When verifying password hashes on a server, which algorithm class is recommended by OWASP?',
        options: ['Argon2id or scrypt/bcrypt with unique per-user salts', 'Unsalted SHA-256', 'MD5 with static pepper', 'AES-128 ECB encryption'],
        correctIndex: 0,
        difficulty: 'Intermediate',
        topicTag: 'Authentication and authorization',
        explanation: 'Memory-hard slow KDFs like Argon2id and scrypt resist GPU/ASIC brute-forcing far better than fast general-purpose hashes like SHA-256.',
      },
    ],
  },
  {
    id: 'exam-master-comprehensive',
    title: 'Master-Level Comprehensive Cybersecurity Examination',
    description:
      'Capstone examination spanning Networking, Linux/Windows, AppSec, Cryptography, DFIR, Malware Analysis, and Cloud/Enterprise Architecture.',
    scopeType: 'master',
    stageOrder: 10,
    timeLimitMinutes: 30,
    passingScorePercent: 80,
    xpReward: 750,
    questionCount: 8,
    isPublished: true,
    questions: [
      {
        id: 'exm-q1',
        prompt: 'During TLS 1.3 handshake negotiation, why is Perfect Forward Secrecy (PFS) guaranteed by default?',
        options: [
          'TLS 1.3 mandates ephemeral Diffie-Hellman (ECDHE) key exchange, discarding static RSA key transport',
          'TLS 1.3 disables X.509 certificates entirely',
          'TLS 1.3 reuses the server private key for symmetric encryption',
          'TLS 1.3 runs over UDP port 53',
        ],
        correctIndex: 0,
        difficulty: 'Advanced',
        topicTag: 'TLS',
        explanation: 'Because each session negotiates fresh ephemeral ECDHE secrets, compromising the server’s long-term private key later cannot decrypt past captured traffic.',
      },
      {
        id: 'exm-q2',
        prompt: 'In Active Directory environments, what makes Kerberoasting effective without needing local admin privileges?',
        options: [
          'Any authenticated domain user can request a TGS service ticket for accounts with SPNs, which is encrypted with the service account’s NTLM hash for offline cracking',
          'Domain controllers broadcast plaintext passwords over mDNS',
          'Kerberos tickets never expire on Windows Server',
          'LDAP anonymous binds always return krbtgt hashes',
        ],
        correctIndex: 0,
        difficulty: 'Expert',
        topicTag: 'Active Directory security',
        isPractical: true,
        explanation: 'Defending against Kerberoasting requires strong 25+ char service passwords, Group Managed Service Accounts (gMSA), and AES-256 Kerberos encryption.',
      },
      {
        id: 'exm-q3',
        prompt: 'Which Kubernetes security control prevents a compromised container from mounting the host node filesystem or gaining root capabilities?',
        options: [
          'Enforcing Pod Security Standards (Restricted), `allowPrivilegeEscalation: false`, dropping `ALL` capabilities, and forbidding `hostPath`',
          'Increasing replica count to 5',
          'Using ClusterIP instead of NodePort',
          'Disabling etcd TLS',
        ],
        correctIndex: 0,
        difficulty: 'Expert',
        topicTag: 'Kubernetes security',
        explanation: 'Least-privilege SecurityContext settings (`runAsNonRoot`, `readOnlyRootFilesystem`, dropping capabilities) contain breakout risk inside pods.',
      },
      {
        id: 'exm-q4',
        prompt: 'When preserving volatile memory during incident response, why should memory acquisition occur BEFORE powering down or running invasive disk scans?',
        options: [
          'RAM holds unencrypted keys, active network sockets, injected shellcode, and running processes that vanish on reboot',
          'Memory dumps automatically repair corrupted NTFS sectors',
          'Powering down wipes BIOS firmware',
          'Disk forensics requires 0% RAM usage',
        ],
        correctIndex: 0,
        difficulty: 'Advanced',
        topicTag: 'Memory forensics',
        explanation: 'Order of volatility prioritizes CPU registers/cache and RAM before disk storage because volatile artifacts are lost forever upon power loss.',
      },
      {
        id: 'exm-q5',
        prompt: 'What cryptographic failure occurs if AES-GCM is used twice with the exact same Key and 96-bit Nonce/IV?',
        options: [
          'XORing the two ciphertexts cancels the keystream, leaking plaintext differences and compromising authentication tag secrecy',
          'AES-GCM automatically falls back to DES',
          'The key length doubles to 512 bits',
          'The ciphertext becomes immune to modification',
        ],
        correctIndex: 0,
        difficulty: 'Master',
        topicTag: 'Cryptographic vulnerabilities',
        isPractical: true,
        explanation: 'AES-GCM uses CTR mode internally; nonce reuse catastrophically leaks XOR of plaintexts and allows forging GHASH authentication tags.',
      },
      {
        id: 'exm-q6',
        prompt: 'In static malware analysis, why might a legitimate-looking binary show high Shannon entropy (> 7.2) in its `.text` or `.rsrc` sections and very few imported strings?',
        options: [
          'The binary is likely packed or encrypted, hiding its real payload until runtime unpacking',
          'The compiler enabled debug symbols (`-g`)',
          'The binary is written in pure HTML',
          'The OS corrupted the ELF/PE header during download',
        ],
        correctIndex: 0,
        difficulty: 'Expert',
        topicTag: 'Static analysis',
        explanation: 'Packed/encrypted sections exhibit near-random byte distribution (high entropy ~7.5–8.0) and sparse IAT entries (often just `LoadLibrary`/`GetProcAddress`).',
      },
      {
        id: 'exm-q7',
        prompt: 'Which DevSecOps practice catches hardcoded secrets and vulnerable third-party packages BEFORE code is merged to production?',
        options: [
          'Automated CI pipeline gates combining SAST, secret scanning, and SCA/SBOM dependency checks',
          'Disabling Git commit history',
          'Running production traffic over HTTP',
          'Granting every developer cluster-admin IAM keys',
        ],
        correctIndex: 0,
        difficulty: 'Intermediate',
        topicTag: 'DevSecOps',
        explanation: 'Shifting security left with SAST, secret scanning, and Software Composition Analysis prevents vulnerable artifacts from reaching deployment.',
      },
      {
        id: 'exm-q8',
        prompt: 'In threat hunting with SIEM telemetry, what does a parent-child process lineage of `winword.exe -> powershell.exe -enc ...` strongly indicate?',
        options: [
          'Malicious document macro execution spawning an obfuscated PowerShell stage',
          'Normal Windows Update signature verification',
          'Routine printer spooler maintenance',
          'Automatic browser bookmark synchronization',
        ],
        correctIndex: 0,
        difficulty: 'Advanced',
        topicTag: 'Threat hunting',
        isPractical: true,
        explanation: 'Microsoft Office applications (`winword.exe`, `excel.exe`) should never spawn script interpreters like `powershell.exe` or `cmd.exe` with Base64 `-enc` flags.',
      },
    ],
  },
];
