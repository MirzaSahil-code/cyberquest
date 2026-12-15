import type { ServerPuzzleDefinition } from './types.ts';

export const CAT08_DIGITAL_FORENSICS: ServerPuzzleDefinition[] = [
  {
    id: 'cq-for-01',
    code: 'CQ-FOR-001',
    topic: 'Digital Forensics',
    subtopic: 'File Magic Bytes',
    stageOrder: 8,
    difficulty: 'Beginner',
    category: 'Digital Forensics',
    challengeType: 'Digital forensic investigation',
    title: 'Spoofed File Extension Magic Byte Check',
    description:
      'An email quarantine appliance flagged an attachment named `invoice_december.pdf`. Inspect the first four hexadecimal bytes (`4D 5A 90 00` / `MZ`) from `xxd`. What true file type is disguised behind the `.pdf` extension?',
    learningObjective: 'Verify true file formats via magic byte headers rather than trusting filename extensions.',
    estimatedMinutes: 5,
    artifact: `$ xxd -l 16 invoice_december.pdf
00000000: 4d5a 9000 0300 0000 0400 0000 ffff 0000  MZ..............`,
    options: [
      'Windows PE Executable (EXE / DLL)',
      'Authentic Adobe PDF Document (%PDF)',
      'PNG Image Archive',
      'GZIP Compressed Tarball',
    ],
    hints: [
      'Genuine PDF files begin with ASCII `%PDF-` (`25 50 44 46 2D`).',
      'Look at the two ASCII characters at the right of offset 0: `MZ`.',
      '`4D 5A` (`MZ`) is the DOS/Windows Portable Executable header.',
    ],
    acceptedAnswers: ['Windows PE Executable (EXE / DLL)', '0'],
    solutionExplanation:
      'Hex bytes `4D 5A` (`MZ`) denote a Windows PE executable (`.exe`/`.dll`), named after Mark Zbikowski. Email and upload gateways must inspect magic bytes instead of relying on filenames.',
    stepByStepSolution: [
      'Examine the first two bytes: `4D 5A` (`MZ`).',
      'Compare against PDF signature (`25 50 44 46` / `%PDF`).',
      'Classify `invoice_december.pdf` as a disguised Windows PE executable.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-for-02', 'cq-for-06'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-02',
    isPublished: true,
  },
  {
    id: 'cq-for-02',
    code: 'CQ-FOR-002',
    topic: 'Digital Forensics',
    subtopic: 'Evidence Integrity & Volatility',
    stageOrder: 8,
    difficulty: 'Beginner',
    category: 'Digital Forensics',
    challengeType: 'Multiple choice',
    title: 'RFC 3227 Order of Volatility & Evidence Hashing',
    description:
      'An incident responder arrives at a live compromised Linux server. According to RFC 3227 forensic acquisition order, which artifact must be captured BEFORE powering down or imaging the SSD?',
    learningObjective: 'Apply RFC 3227 order of volatility and cryptographic SHA-256 chain-of-custody hashing.',
    estimatedMinutes: 5,
    artifact: `Incident Triage Checklist:
1. CPU registers / cache
2. ??? (Volatile execution state)
3. Local SSD / disk image`,
    options: [
      'Volatile RAM (physical memory dump) and active network connection tables',
      'Tape backups stored in an offsite vault',
      'BIOS splash screen bitmap',
      'Printed firewall invoices',
    ],
    hints: [
      'Powering off a host permanently destroys non-persistent hardware memory.',
      'In-memory keys, unlinked running processes, and live network sockets reside in RAM.',
      'Capture volatile RAM before disk imaging or rebooting.',
    ],
    acceptedAnswers: ['Volatile RAM (physical memory dump) and active network connection tables', '0'],
    solutionExplanation:
      'RFC 3227 orders evidence collection from most volatile to least volatile: CPU registers/cache -> RAM & active sockets -> disk drives -> archival media. Always compute SHA-256 hashes immediately upon capture for chain of custody.',
    stepByStepSolution: [
      'Rank artifacts by lifespan if power is removed.',
      'Place RAM and live network state immediately before persistent SSD storage.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-for-01', 'cq-for-03'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-03',
    isPublished: true,
  },
  {
    id: 'cq-for-03',
    code: 'CQ-FOR-003',
    topic: 'Digital Forensics',
    subtopic: 'Web Server Log Triage',
    stageOrder: 8,
    difficulty: 'Intermediate',
    category: 'Digital Forensics',
    challengeType: 'Log file investigation',
    title: 'Apache Access Log Directory Traversal Hunt',
    description:
      'Inspect the Nginx/Apache access log excerpt below and identify the exact HTTP status code and offending client IPv4 address that successfully retrieved `/etc/passwd` via an unpatched static file handler.',
    learningObjective: 'Correlate HTTP paths, traversal patterns, and response status codes (`200` vs `403`/`404`) in web logs.',
    estimatedMinutes: 8,
    artifact: `192.0.2.15 - - [15/Dec/2026:03:11:02 +0000] "GET /assets/logo.png HTTP/1.1" 200 14210
198.51.100.62 - - [15/Dec/2026:03:11:19 +0000] "GET /download?file=../../etc/passwd HTTP/1.1" 403 182
203.0.113.71 - - [15/Dec/2026:03:11:24 +0000] "GET /legacy/static/..%2f..%2fetc/passwd HTTP/1.1" 200 1984`,
    inputPlaceholder: 'Enter IPv4 address with 200 OK',
    hints: [
      'Two external IPs attempted path traversal (`../../etc/passwd`).',
      'Look at the HTTP status code: `403` means blocked, whereas `200` with `1984` bytes returned indicates data exposure.',
      'Submit the IP address on the third line.',
    ],
    acceptedAnswers: ['203.0.113.71'],
    solutionExplanation:
      'While `198.51.100.62` received `403 Forbidden`, `203.0.113.71` used URL-encoded `%2f` slashes against `/legacy/static/` and received HTTP `200` (1,984 bytes). Immediate patching and URL canonicalization on `/legacy/static/` are required.',
    stepByStepSolution: [
      'Filter log lines containing `etc/passwd` or `..` sequences.',
      'Check response codes: `403` blocked vs `200` succeeded.',
      'Extract client IP `203.0.113.71` for immediate containment and credential audit.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-for-01', 'cq-for-04'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-04',
    isPublished: true,
  },
  {
    id: 'cq-for-04',
    code: 'CQ-FOR-004',
    topic: 'Digital Forensics',
    subtopic: 'Windows Event Log Correlation',
    stageOrder: 8,
    difficulty: 'Intermediate',
    category: 'Digital Forensics',
    challengeType: 'Log file investigation',
    title: 'Windows Security Event 4624 Logon Type Audit',
    description:
      'During an account-takeover investigation, Windows Security logs show a burst of failed logins (Event 4625) followed by Event `4624` (`Logon Type: 10`) from `198.51.100.120`. What does Windows Logon Type `10` signify?',
    learningObjective: 'Distinguish Windows Event 4624 Logon Types (Interactive 2, Network 3, RemoteInteractive/RDP 10).',
    estimatedMinutes: 8,
    artifact: `EventID: 4624 (An account was successfully logged on)
TargetUserName: finance_svc
LogonType: 10
IpAddress: 198.51.100.120`,
    options: [
      'RemoteInteractive (Remote Desktop / RDP session)',
      'Local physical console keyboard login',
      'Scheduled Task batch job startup',
      'Unlocked screen saver unlock',
    ],
    hints: [
      'Type 2 is physical interactive console; Type 3 is network SMB/share logon.',
      'Type 4 is Batch (Scheduled Task); Type 5 is Service startup.',
      'Type 10 (`RemoteInteractive`) maps specifically to Remote Desktop Services (RDP).',
    ],
    acceptedAnswers: ['RemoteInteractive (Remote Desktop / RDP session)', '0'],
    solutionExplanation:
      'Windows Logon Type `10` records a `RemoteInteractive` (RDP) logon. Seeing a service account (`finance_svc`) establish an interactive RDP session from an external IP (`198.51.100.120`) is a high-confidence indicator of compromise.',
    stepByStepSolution: [
      'Read Event ID `4624` fields: `TargetUserName = finance_svc`, `LogonType = 10`.',
      'Map `LogonType = 10` to RemoteInteractive (RDP).',
      'Escalate alert: service accounts must deny interactive & RDP logon rights.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-for-03', 'cq-for-05'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-05',
    isPublished: true,
  },
  {
    id: 'cq-for-05',
    code: 'CQ-FOR-005',
    topic: 'Digital Forensics',
    subtopic: 'Linux Shell History & Persistence',
    stageOrder: 8,
    difficulty: 'Intermediate',
    category: 'Digital Forensics',
    challengeType: 'Digital forensic investigation',
    title: 'Detecting SSH Authorized Keys Persistence',
    description:
      'Examine the post-incident bash command sequence extracted from `/home/deploy/.bash_history`. Which file was modified by the unauthorized operator to maintain passwordless SSH access even if the user password is changed?',
    learningObjective: 'Spot common SSH persistence mechanisms during Linux host triage.',
    estimatedMinutes: 7,
    artifact: `cat ~/.bash_history
whoami
uname -a
mkdir -p ~/.ssh && chmod 700 ~/.ssh
echo "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI... ops@ext" >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys`,
    inputPlaceholder: 'Enter persisted file path (e.g. ~/.ssh/...)',
    hints: [
      'OpenSSH checks a specific per-user key trust file inside `~/.ssh/`.',
      'Look at the `echo ... >>` line.',
      'Enter `~/.ssh/authorized_keys` (or `/home/deploy/.ssh/authorized_keys`).',
    ],
    acceptedAnswers: ['~/.ssh/authorized_keys', '/home/deploy/.ssh/authorized_keys', 'authorized_keys'],
    solutionExplanation:
      'Appending an attacker public key to `~/.ssh/authorized_keys` grants persistent key-based SSH login that survives password rotations. Containment must audit and purge unauthorized keys across all user home directories.',
    stepByStepSolution: [
      'Trace the `echo ... >>` write target in `.bash_history`.',
      'Identify `~/.ssh/authorized_keys` as the OpenSSH trust store.',
      'Remove the rogue public key and rotate host/user SSH credentials.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-for-02', 'cq-for-07'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-06',
    isPublished: true,
  },
  {
    id: 'cq-for-06',
    code: 'CQ-FOR-006',
    topic: 'Digital Forensics',
    subtopic: 'Memory Forensics',
    stageOrder: 8,
    difficulty: 'Advanced',
    category: 'Digital Forensics',
    challengeType: 'Digital forensic investigation',
    title: 'Parent-Child Process Anomaly in Memory Triage',
    description:
      'Inspect the Volatility `pstree` process tree recovered from a corporate endpoint memory image. Which unexpected parent-child process pair indicates a suspicious document or browser macro event?',
    learningObjective: 'Identify impossible or anomalous OS process lineage in memory forensics (`pstree`).',
    estimatedMinutes: 10,
    artifact: `Volatility windows.pstree Output:
System (PID 4)
 └─ smss.exe (PID 312)
explorer.exe (PID 2140)
 ├─ chrome.exe (PID 3104)
 ├─ winword.exe (PID 4412)
 │   └─ powershell.exe (PID 4488)  [-NoP -W Hidden -Enc ...]
 └─ outlook.exe (PID 2900)`,
    options: [
      'winword.exe spawning powershell.exe with encoded hidden arguments',
      'System (PID 4) spawning smss.exe (PID 312)',
      'explorer.exe spawning chrome.exe (PID 3104)',
      'explorer.exe spawning outlook.exe (PID 2900)',
    ],
    hints: [
      'Normal desktop launchers (`explorer.exe`) routinely start browsers and Office suites.',
      'Ask: should Microsoft Word (`winword.exe`) ever spawn an interactive hidden PowerShell console?',
      'Flag `winword.exe -> powershell.exe` as high-confidence macro execution telemetry.',
    ],
    acceptedAnswers: ['winword.exe spawning powershell.exe with encoded hidden arguments', '0'],
    solutionExplanation:
      'Office applications (`winword.exe`, `excel.exe`) spawning script engines (`powershell.exe`, `cmd.exe`, `wscript.exe`) is a classic behavioral signature of weaponized document macros. EDR rules and Attack Surface Reduction (ASR) policies block this parent-child lineage.',
    stepByStepSolution: [
      'Review normal Windows boot lineage (`System -> smss.exe`) and shell launches (`explorer.exe -> chrome.exe`).',
      'Spot `winword.exe (PID 4412)` spawning `powershell.exe (PID 4488)` with `-W Hidden -Enc`.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-for-04', 'cq-for-08'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-07',
    isPublished: true,
  },
  {
    id: 'cq-for-07',
    code: 'CQ-FOR-007',
    topic: 'Digital Forensics',
    subtopic: 'Timestamp Forensics (Timestomping)',
    stageOrder: 8,
    difficulty: 'Advanced',
    category: 'Digital Forensics',
    challengeType: 'Digital forensic investigation',
    title: 'Detecting NTFS $STANDARD_INFORMATION Timestomping',
    description:
      'On an NTFS drive, `C:\\Windows\\Temp\\svch0st.exe` shows a creation timestamp of `2019-01-01` in File Explorer (`$STANDARD_INFORMATION`), yet the NTFS `$FILE_NAME` attribute in the Master File Table (`$MFT`) records `2026-12-15`. What forensic conclusion does this mismatch prove?',
    learningObjective: 'Compare NTFS `$STANDARD_INFORMATION` and `$FILE_NAME` MFT attributes to spot timestomping.',
    estimatedMinutes: 11,
    artifact: `MFT Entry #84122 (C:\\Windows\\Temp\\svch0st.exe)
$STANDARD_INFORMATION Created : 2019-01-01 00:00:00 UTC
$FILE_NAME            Created : 2026-12-15 04:19:42 UTC`,
    options: [
      'The file timestamp was deliberately altered ("timestomped") in user-mode $STANDARD_INFORMATION to blend in with older OS files',
      'The CMOS battery died in 2019',
      'NTFS automatically backdates files placed in C:\\Windows\\Temp',
      'The hard drive sectors were encrypted with BitLocker',
    ],
    hints: [
      'Standard Windows APIs like `SetFileTime` modify `$STANDARD_INFORMATION` (what File Explorer displays).',
      'User-mode programs cannot directly modify the kernel-managed `$FILE_NAME` timestamps inside the MFT.',
      'A `$STANDARD_INFORMATION` creation date earlier than `$FILE_NAME` is a strong forensic indicator of timestomping.',
    ],
    acceptedAnswers: [
      'The file timestamp was deliberately altered ("timestomped") in user-mode $STANDARD_INFORMATION to blend in with older OS files',
      '0',
    ],
    solutionExplanation:
      'Attackers alter `$STANDARD_INFORMATION` timestamps to hide recent drops among legitimate 2019 OS binaries. Because `$FILE_NAME` is only updated by the Windows NTFS kernel driver, comparing the two attributes in `$MFT` exposes timestomping immediately.',
    stepByStepSolution: [
      'Observe the 7-year discrepancy between `$STANDARD_INFORMATION` (2019) and `$FILE_NAME` (2026).',
      'Recognize user-mode timestomping updates `$STANDARD_INFORMATION` while leaving `$FILE_NAME` intact.',
      'Use `2026-12-15 04:19:42 UTC` as the true anchor for the incident timeline.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-for-05', 'cq-for-09'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-08',
    isPublished: true,
  },
  {
    id: 'cq-for-08',
    code: 'CQ-FOR-008',
    topic: 'Digital Forensics',
    subtopic: 'SIEM Correlation',
    stageOrder: 8,
    difficulty: 'Advanced',
    category: 'Digital Forensics',
    challengeType: 'Log file investigation',
    title: 'Impossible Travel & MFA Push Fatigue Correlation',
    description:
      'Correlate the Identity Provider (IdP) SIEM timeline below. At `09:04:55Z`, a sign-in succeeded from Frankfurt just 3 minutes after logins from New York. Which user account was compromised via MFA fatigue?',
    learningObjective: 'Correlate multi-source IdP authentication alerts to detect MFA prompt bombing.',
    estimatedMinutes: 10,
    artifact: `09:01:10Z user=j.miller src=198.51.100.12 (New York)   status=OK
09:04:01Z user=k.patel  src=203.0.113.88  (Frankfurt)  status=MFA_DENIED
09:04:18Z user=k.patel  src=203.0.113.88  (Frankfurt)  status=MFA_DENIED
09:04:32Z user=k.patel  src=203.0.113.88  (Frankfurt)  status=MFA_DENIED
09:04:55Z user=k.patel  src=203.0.113.88  (Frankfurt)  status=MFA_APPROVED_LOGIN`,
    inputPlaceholder: 'Enter compromised username (e.g. a.smith)',
    hints: [
      'Check which user experienced rapid repeated `MFA_DENIED` prompts followed by an approval.',
      'Look at the timestamps between `09:04:01Z` and `09:04:55Z`.',
      'Enter `k.patel`.',
    ],
    acceptedAnswers: ['k.patel'],
    solutionExplanation:
      'Account `k.patel` rejected 3 push notifications from Frankfurt within 31 seconds before accidentally/fatigued approving the 4th push at `09:04:55Z`. Defend against MFA fatigue with number-matching prompts or FIDO2/WebAuthn security keys.',
    stepByStepSolution: [
      'Filter failed MFA attempts (`MFA_DENIED`) clustered in under 60 seconds.',
      'Match the subsequent `MFA_APPROVED_LOGIN` for `k.patel` from `203.0.113.88`.',
      'Revoke `k.patel` active sessions, reset password, and enforce FIDO2/number-matching MFA.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-for-03', 'cq-for-10'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-09',
    isPublished: true,
  },
  {
    id: 'cq-for-09',
    code: 'CQ-FOR-009',
    topic: 'Digital Forensics',
    subtopic: 'Disk File Carving',
    stageOrder: 8,
    difficulty: 'Master',
    category: 'Digital Forensics',
    challengeType: 'Digital forensic investigation',
    title: 'Carving Embedded PNG Bounds from Unallocated Hex',
    description:
      'A forensic image shows an embedded PNG file inside unallocated disk slack space. PNG files start with header `89 50 4E 47 0D 0A 1A 0A` and always terminate with a specific 4-byte chunk marker + CRC (`... 49 45 4E 44 ae 42 60 82`). What 4-letter ASCII chunk name marks the end of every valid PNG image?',
    learningObjective: 'Identify exact binary header/footer markers used by automated file-carving tools like Foremost/Scalpel.',
    estimatedMinutes: 14,
    artifact: `Header (offset 0x1200): 89 50 4e 47 0d 0a 1a 0a  (.PNG....)
Footer (offset 0x4A90): 00 00 00 00 49 45 4e 44  ae 42 60 82`,
    inputPlaceholder: 'Enter 4-letter ASCII chunk tag',
    hints: [
      'Convert the hex bytes `49 45 4E 44` at offset `0x4A94` to ASCII.',
      '`0x49`=`I`, `0x45`=`E`, `0x4E`=`N`, `0x44`=`D`.',
      'Submit `IEND`.',
    ],
    acceptedAnswers: ['IEND', 'iend'],
    solutionExplanation:
      'Every PNG file terminates with the zero-length `IEND` chunk (`49 45 4E 44`) followed by its fixed CRC-32 (`AE 42 60 82`). File carvers rely on header-to-footer signatures (`89 50 4E 47 ... IEND`) to reconstruct deleted media cleanly.',
    stepByStepSolution: [
      'Locate the trailer before `ae 42 60 82`: `49 45 4e 44`.',
      'Decode hex bytes to ASCII: `I` (0x49), `E` (0x45), `N` (0x4E), `D` (0x44).',
    ],
    xpReward: 250,
    isCtf: false,
    relatedIds: ['cq-for-01', 'cq-for-10'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-for-10',
    isPublished: true,
  },
  {
    id: 'cq-for-10',
    code: 'CQ-FOR-010',
    topic: 'Digital Forensics',
    subtopic: 'Incident Timeline Reconstruction',
    stageOrder: 8,
    difficulty: 'Master',
    category: 'Digital Forensics',
    challengeType: 'CTF flag submission',
    title: 'Reconstructing Encoded Exfiltration Evidence Flag',
    description:
      'During final case wrap-up, a forensic timeline uncovered an exfiltrated archive comment stored in reverse order + Base64 inside an HTTP staging beacon. Reverse the string below and decode it from Base64 to recover the verification flag.',
    learningObjective: 'Extract and reverse-decode multi-layered forensic telemetry strings accurately.',
    estimatedMinutes: 15,
    artifact: `Recovered Staging Comment (Reversed Base64):
==Qfr92Xl5WasVWbpR3XylmZktHVTVUVRJVRCl1Q`,
    inputPlaceholder: 'CYBERQUEST{...}',
    hints: [
      'Notice the `==` padding appears at the *beginning* of the string instead of the end—this indicates the Base64 string was reversed.',
      'Reverse the character order of `==Qfr92Xl5WasVWbpR3XylmZktHVTVUVRJVRCl1Q` first.',
      'Base64-decoding the reversed string `Q1lCRVJRVUVTVHtkZmlyX3RpbWVsaW5lX29rfQ==` yields `CYBERQUEST{dfir_timeline_ok}`.',
    ],
    acceptedAnswers: ['CYBERQUEST{dfir_timeline_ok}'],
    solutionExplanation:
      'Reversing the Base64 string places the `=` padding cleanly at the end, and Base64 decoding reveals `CYBERQUEST{dfir_timeline_ok}`.',
    stepByStepSolution: [
      'Notice leading `=` indicates string reversal.',
      'Reverse the characters to restore valid Base64 ending with `=`.',
      'Base64-decode to obtain `CYBERQUEST{dfir_timeline_ok}`.',
    ],
    xpReward: 250,
    isCtf: true,
    isTimed: true,
    relatedIds: ['cq-for-07', 'cq-mal-01'],
    relatedLessonId: 'les-8-dfir',
    nextPuzzleId: 'cq-mal-01',
    isPublished: true,
  },
];
