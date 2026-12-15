import type { ServerPuzzleDefinition } from './types.ts';

export const CAT04_PYTHON_SCRIPTING: ServerPuzzleDefinition[] = [
  {
    id: 'cq-py-01',
    code: 'CQ-PY-001',
    topic: 'Python and Scripting',
    subtopic: 'Cryptographic Randomness',
    stageOrder: 4,
    difficulty: 'Beginner',
    category: 'Python and Scripting',
    challengeType: 'Python code analysis',
    title: 'Replacing Predictable random Module for API Tokens',
    description:
      'A junior developer wrote a Python session-token generator using `random.choice`. Which standard library module should replace `random` for generating unpredictable security tokens?',
    learningObjective: 'Choose Python’s `secrets` module instead of Mersenne Twister (`random`) for security tokens.',
    estimatedMinutes: 5,
    artifact: `import random, string

def generate_reset_token() -> str:
    alphabet = string.ascii_letters + string.digits
    return ''.join(random.choice(alphabet) for _ in range(24))`,
    options: ['secrets', 'math', 'pickle', 'itertools'],
    hints: [
      'Python’s `random` module uses Mersenne Twister, whose internal state can be inferred after observing outputs.',
      'PEP 506 introduced a dedicated standard library module for cryptographic tokens.',
      'Use `secrets.token_urlsafe(32)` or `secrets.choice(...)`.',
    ],
    acceptedAnswers: ['secrets', '0'],
    solutionExplanation:
      'Python’s `random` module is designed for simulation, not security. Always use the `secrets` module (backed by `os.urandom`) for password reset tokens, API keys, and CSRF nonces.',
    stepByStepSolution: [
      'Spot `import random` used inside `generate_reset_token()`.',
      'Recognize Mersenne Twister is non-cryptographic and predictable.',
      'Replace `random` with Python’s `secrets` module (`secrets.token_urlsafe(32)`).',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-py-02', 'cq-py-04'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-02',
    isPublished: true,
  },
  {
    id: 'cq-py-02',
    code: 'CQ-PY-002',
    topic: 'Python and Scripting',
    subtopic: 'Python Fundamentals',
    stageOrder: 4,
    difficulty: 'Beginner',
    category: 'Python and Scripting',
    challengeType: 'Fill in the blank',
    title: 'Counting Failed Logins in Python Script',
    description:
      'Read this short Python log-triage snippet and enter the exact integer value printed at the end.',
    learningObjective: 'Trace Python loops, string matching, and counter variables used in log analysis scripts.',
    estimatedMinutes: 6,
    artifact: `lines = [
    "INFO login ok user=alice",
    "WARN failed login ip=10.0.0.5",
    "WARN failed login ip=10.0.0.5",
    "INFO healthcheck ok",
    "WARN failed login ip=10.0.0.9",
]
alerts = sum(1 for line in lines if "failed login" in line)
print(alerts)`,
    inputPlaceholder: 'Enter printed integer',
    hints: [
      'The generator expression checks whether `"failed login"` appears as a substring in each element.',
      'Count how many entries in `lines` contain `"failed login"`.',
      'Three lines match (`10.0.0.5` twice and `10.0.0.9` once).',
    ],
    acceptedAnswers: ['3'],
    solutionExplanation:
      'Three log entries match `"failed login"`. Concise Python comprehensions allow SOC analysts to prototype quick log counters cleanly.',
    stepByStepSolution: [
      'Iterate over the 5 strings in `lines`.',
      'Entries 2, 3, and 5 contain `"failed login"`.',
      '`sum(1 for ...)` evaluates to `3`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-py-01', 'cq-py-03'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-03',
    isPublished: true,
  },
  {
    id: 'cq-py-03',
    code: 'CQ-PY-003',
    topic: 'Python and Scripting',
    subtopic: 'Bash Scripting Safety',
    stageOrder: 4,
    difficulty: 'Beginner',
    category: 'Python and Scripting',
    challengeType: 'Multiple choice',
    title: 'Unquoted Bash Variable Word-Splitting Bug',
    description:
      'A Bash cleanup script deletes old temporary folders using `rm -rf /var/cache/app/$TARGET_DIR`. What happens if `$TARGET_DIR` is accidentally empty or contains spaces?',
    learningObjective: 'Understand why quoting shell variables (`"$VAR"`) and using `set -euo pipefail` prevents destructive bugs.',
    estimatedMinutes: 6,
    artifact: `#!/bin/bash
TARGET_DIR=""
rm -rf /var/cache/app/$TARGET_DIR   # Missing quotes & unset guard`,
    options: [
      'If TARGET_DIR is empty it wipes the entire /var/cache/app/ directory, and spaces split arguments unexpectedly',
      'Bash automatically converts empty strings to /dev/null',
      'rm refuses to run unless sudo is prefixed',
      'The script encrypts the directory first',
    ],
    hints: [
      'Substitute `TARGET_DIR=""` into `/var/cache/app/$TARGET_DIR` mentally.',
      'Without `${TARGET_DIR:?}` or quotes, `/var/cache/app/` itself is passed to `rm -rf`.',
      'Also note what happens if `TARGET_DIR="foo /etc"`: unquoted expansion passes two separate path arguments.',
    ],
    acceptedAnswers: [
      'If TARGET_DIR is empty it wipes the entire /var/cache/app/ directory, and spaces split arguments unexpectedly',
      '0',
    ],
    solutionExplanation:
      'Unquoted variables in Bash undergo word splitting and empty collapse. Always use `set -euo pipefail`, double-quote expansions (`"${TARGET_DIR:?}"`), and validate paths.',
    stepByStepSolution: [
      'Expand `/var/cache/app/$TARGET_DIR` when `TARGET_DIR=""` -> `/var/cache/app/`.',
      'Note that spaces inside `$TARGET_DIR` split into separate arguments to `rm`.',
      'Harden scripts with `set -euo pipefail` and `"${TARGET_DIR:?}"`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-py-02', 'cq-py-05'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-04',
    isPublished: true,
  },
  {
    id: 'cq-py-04',
    code: 'CQ-PY-004',
    topic: 'Python and Scripting',
    subtopic: 'Regular Expressions',
    stageOrder: 4,
    difficulty: 'Intermediate',
    category: 'Python and Scripting',
    challengeType: 'Python code analysis',
    title: 'Validating Strict IPv4 Octets with Python Regex',
    description:
      'A log parser uses `re.search(r"\\d+\\.\\d+\\.\\d+\\.\\d+", line)` to validate IPv4 addresses, yet it incorrectly accepts `999.888.777.666` and `10.0.0.1abc`. Which fix enforces strict full-string IPv4 validation?',
    learningObjective: 'Avoid unanchored regex checks (`re.search` without `^...$`) and use standard `ipaddress` parsing.',
    estimatedMinutes: 8,
    artifact: `import re
def is_valid_ip(value: str) -> bool:
    return bool(re.search(r"\\d+\\.\\d+\\.\\d+\\.\\d+", value))`,
    options: [
      'Use Python standard library ipaddress.ip_address(value) (or IPv4Address) inside try/except ValueError',
      'Change re.search to re.findall',
      'Escape the digits as \\D+',
      'Allow any string containing three dots',
    ],
    hints: [
      '`re.search` matches substrings anywhere inside `value`, and `\\d+` allows numbers > 255.',
      'Even complex IPv4 regexes are error-prone compared to Python’s built-in IP parser.',
      'Python ships with the `ipaddress` module specifically for validating IPv4 and IPv6 addresses.',
    ],
    acceptedAnswers: [
      'Use Python standard library ipaddress.ip_address(value) (or IPv4Address) inside try/except ValueError',
      '0',
    ],
    solutionExplanation:
      'Using `ipaddress.IPv4Address(value)` cleanly rejects out-of-range octets (`999`), trailing characters (`1abc`), and malformed inputs without brittle regex edge cases.',
    stepByStepSolution: [
      'Observe that `re.search` lacks `^` and `$` anchors and permits digits > 255.',
      'Replace custom regex parsing with `ipaddress.IPv4Address(value)`.',
      'Catch `ValueError` to return `False` on invalid input.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-py-01', 'cq-py-06'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-05',
    isPublished: true,
  },
  {
    id: 'cq-py-05',
    code: 'CQ-PY-005',
    topic: 'Python and Scripting',
    subtopic: 'Unsafe Deserialization',
    stageOrder: 4,
    difficulty: 'Intermediate',
    category: 'Python and Scripting',
    challengeType: 'Find the vulnerability',
    title: 'Eliminating Arbitrary Code Execution in PyYAML / Pickle',
    description:
      'Review this Python microservice endpoint that decodes a base64-encoded user profile cookie using `pickle.loads`. Why is `pickle.loads` unsafe on untrusted input, and what format should replace it?',
    learningObjective: 'Recognize Python `pickle` and `yaml.load` deserialization risks and migrate to `json.loads`.',
    estimatedMinutes: 9,
    artifact: `import base64, pickle

def load_preferences(cookie_val: str) -> dict:
    raw = base64.b64decode(cookie_val)
    return pickle.loads(raw)  # Untrusted input sink!`,
    options: [
      'pickle executes __reduce__ callables during deserialization; replace with json.loads plus schema validation',
      'pickle only supports integers and crashes on strings',
      'base64.b64decode encrypts the dictionary keys irreversibly',
      'pickle strips UTF-8 characters silently',
    ],
    hints: [
      'Python’s `pickle` format is a stack-based virtual machine that can invoke arbitrary Python callables (`__reduce__`).',
      'Never pass untrusted client cookies or network bytes into `pickle.loads` or `yaml.unsafe_load`.',
      'Use data-only formats like `json.loads` (paired with HMAC signature checks for cookies).',
    ],
    acceptedAnswers: [
      'pickle executes __reduce__ callables during deserialization; replace with json.loads plus schema validation',
      '0',
    ],
    solutionExplanation:
      'Python `pickle` can instantiate arbitrary objects and invoke `__reduce__` callbacks during decoding, leading to remote code execution on untrusted data. Switch to `json.loads` and sign cookies with HMAC-SHA256.',
    stepByStepSolution: [
      'Identify `pickle.loads(raw)` receiving client-controlled `cookie_val`.',
      'Understand that `pickle` bytecode allows arbitrary callable invocation on load.',
      'Replace `pickle.loads` with `json.loads` and strict type validation.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-py-04', 'cq-py-07'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-06',
    isPublished: true,
  },
  {
    id: 'cq-py-06',
    code: 'CQ-PY-006',
    topic: 'Python and Scripting',
    subtopic: 'Path Traversal in Python',
    stageOrder: 4,
    difficulty: 'Intermediate',
    category: 'Python and Scripting',
    challengeType: 'Python code analysis',
    title: 'Stopping Directory Traversal in File Download Helper',
    description:
      'A Python report exporter builds paths with `os.path.join("/srv/reports", filename)`. If `filename` is `"../../etc/passwd"` or `"/etc/passwd"`, why does `os.path.join` fail to contain the read inside `/srv/reports`?',
    learningObjective: 'Understand `os.path.join` absolute-path reset behavior and enforce `Path.resolve().is_relative_to()`.',
    estimatedMinutes: 9,
    artifact: `import os

def read_report(filename: str) -> bytes:
    path = os.path.join("/srv/reports", filename)
    with open(path, "rb") as f:
        return f.read()`,
    options: [
      'os.path.join discards "/srv/reports" if filename starts with "/" and allows ".." traversal; resolve with pathlib and verify is_relative_to(BASE)',
      'open(..., "rb") reads files faster than text mode',
      'os.path.join converts relative paths into HTTPS URLs',
      'Python automatically blocks reading /etc/passwd',
    ],
    hints: [
      'Try `os.path.join("/srv/reports", "/etc/passwd")` mentally: in Python, any component starting with `/` resets the base path.',
      'Dot-dot segments (`../`) also climb out of `/srv/reports`.',
      'Normalize with `Path(BASE).resolve()` and verify `target.is_relative_to(base_dir)`.',
    ],
    acceptedAnswers: [
      'os.path.join discards "/srv/reports" if filename starts with "/" and allows ".." traversal; resolve with pathlib and verify is_relative_to(BASE)',
      '0',
    ],
    solutionExplanation:
      '`os.path.join` resets the prefix whenever an argument begins with `/` and does not block `../`. Always resolve symlinks and dot segments via `Path(...).resolve()` and verify `target.is_relative_to(base)`.',
    stepByStepSolution: [
      'Note both `/etc/passwd` (leading slash reset) and `../../etc/passwd` escape `/srv/reports`.',
      'Canonicalize the target path using `pathlib.Path(base, filename).resolve()`.',
      'Assert `target.is_relative_to(base.resolve())` before opening the file.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-py-05', 'cq-py-08'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-07',
    isPublished: true,
  },
  {
    id: 'cq-py-07',
    code: 'CQ-PY-007',
    topic: 'Python and Scripting',
    subtopic: 'ReDoS Denial of Service',
    stageOrder: 4,
    difficulty: 'Advanced',
    category: 'Python and Scripting',
    challengeType: 'Find the vulnerability',
    title: 'Catastrophic Backtracking (ReDoS) Regex Audit',
    description:
      'A Python API gateway stalls CPU at 100% when validating a malformed email header against the regular expression below. What property of the regex causes exponential backtracking?',
    learningObjective: 'Identify nested quantifiers causing Regular Expression Denial of Service (ReDoS).',
    estimatedMinutes: 11,
    artifact: `import re
EMAIL_CHECK = re.compile(r"^([a-zA-Z0-9]+)+@cyberquest\\.local$")
# Input: "aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"`,
    options: [
      'Nested quantifiers ([...]+)+ create exponential backtracking paths when a trailing character fails to match',
      'The ^ anchor forces Python to scan from right to left',
      'Escaping the dot with \\. consumes excessive RAM',
      're.compile cannot cache expressions containing @',
    ],
    hints: [
      'Focus on the group `([a-zA-Z0-9]+)+` before `@`.',
      'When `!` fails to match `@`, the regex engine tries every possible way to partition 28 `a`s across inner `+` and outer `+`.',
      'Removing the redundant nested quantifier (`^[a-zA-Z0-9]+@...`) eliminates catastrophic backtracking.',
    ],
    acceptedAnswers: [
      'Nested quantifiers ([...]+)+ create exponential backtracking paths when a trailing character fails to match',
      '0',
    ],
    solutionExplanation:
      'Nested quantifiers like `([a-zA-Z0-9]+)+` yield `2^n` backtracking combinations on non-matching inputs (ReDoS). Simplify to `^[a-zA-Z0-9]+@cyberquest\\.local$` and enforce strict input length caps.',
    stepByStepSolution: [
      'Spot the nested quantifier pattern `(...+)+`.',
      'Trace what happens on `"aaaa...!"`: failing at `!` forces exponential repartitioning.',
      'Flatten the group to `^[a-zA-Z0-9]+@cyberquest\\.local$` to guarantee linear-time matching.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-py-04', 'cq-py-09'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-08',
    isPublished: true,
  },
  {
    id: 'cq-py-08',
    code: 'CQ-PY-008',
    topic: 'Python and Scripting',
    subtopic: 'Timing Side Channels',
    stageOrder: 4,
    difficulty: 'Advanced',
    category: 'Python and Scripting',
    challengeType: 'Python code analysis',
    title: 'Constant-Time Webhook Signature Comparison',
    description:
      'A Python webhook receiver compares the computed HMAC-SHA256 hex digest against the header using `expected == provided`. Which standard library function prevents byte-by-byte timing side-channel leaks?',
    learningObjective: 'Use `hmac.compare_digest` for constant-time secret and MAC comparisons.',
    estimatedMinutes: 10,
    artifact: `import hmac, hashlib

def verify_webhook(secret: bytes, body: bytes, sig_header: str) -> bool:
    expected = hmac.new(secret, body, hashlib.sha256).hexdigest()
    return expected == sig_header   # Early-exit string compare!`,
    inputPlaceholder: 'Enter function name (e.g. module.function)',
    hints: [
      'Standard `==` returns False immediately on the first mismatched character.',
      'Check Python’s `hmac` module documentation for constant-time comparison.',
      'Use `hmac.compare_digest`.',
    ],
    acceptedAnswers: ['hmac.compare_digest', 'secrets.compare_digest', 'compare_digest'],
    solutionExplanation:
      '`hmac.compare_digest(expected, sig_header)` evaluates every byte in constant time regardless of where the first mismatch occurs, preventing statistical timing inference of valid signatures.',
    stepByStepSolution: [
      'Identify `expected == sig_header` as an early-exit comparison.',
      'Replace `==` with `hmac.compare_digest(expected, sig_header)`.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-py-01', 'cq-py-10'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-09',
    isPublished: true,
  },
  {
    id: 'cq-py-09',
    code: 'CQ-PY-009',
    topic: 'Python and Scripting',
    subtopic: 'Zip Slip Archive Extraction',
    stageOrder: 4,
    difficulty: 'Master',
    category: 'Python and Scripting',
    challengeType: 'Find the vulnerability',
    title: 'Preventing Zip Slip Arbitrary File Write in Python',
    description:
      'An ingestion service unpacks uploaded `.zip` archives using `zipfile.ZipFile.extractall()` on older Python runtimes or manual member extraction without checking member filenames. Why can a malicious archive overwrite `/etc/cron.d/job`?',
    learningObjective: 'Detect and prevent Zip Slip archive path traversal during automated file extraction.',
    estimatedMinutes: 14,
    artifact: `with zipfile.ZipFile(upload_path) as zf:
    for member in zf.infolist():
        target = os.path.join("/var/uploads/extracted", member.filename)
        with open(target, "wb") as out:
            out.write(zf.read(member))`,
    options: [
      'Archive entry names like "../../../../etc/cron.d/job" or symlink entries write outside the extraction root unless resolved paths are validated with is_relative_to()',
      'zipfile compresses filenames using MD5',
      'extractall requires root permissions to create directories',
      'ZIP headers cannot store relative filenames',
    ],
    hints: [
      'Check what `member.filename` can contain inside a crafted ZIP file.',
      'If `member.filename` is `../../../../etc/cron.d/job`, `os.path.join` writes outside `/var/uploads/extracted`.',
      'Always resolve each `target` path and verify `is_relative_to(extract_root)` and reject symlinks before writing.',
    ],
    acceptedAnswers: [
      'Archive entry names like "../../../../etc/cron.d/job" or symlink entries write outside the extraction root unless resolved paths are validated with is_relative_to()',
      '0',
    ],
    solutionExplanation:
      'Zip Slip occurs when archive member paths contain `../` or leading `/` (or symlinks) that escape the target directory. Validate resolved destinations with `Path.resolve().is_relative_to(root)` and reject symlink entries.',
    stepByStepSolution: [
      'Inspect `target = os.path.join(..., member.filename)` for unvalidated archive entries.',
      'Realize crafted ZIP headers can hold `../../` paths.',
      'Resolve the destination path, reject symlinks (`S_ISLNK`), and assert `target.is_relative_to(root)`.',
    ],
    xpReward: 250,
    isCtf: false,
    relatedIds: ['cq-py-06', 'cq-py-10'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-py-10',
    isPublished: true,
  },
  {
    id: 'cq-py-10',
    code: 'CQ-PY-010',
    topic: 'Python and Scripting',
    subtopic: 'Python Bytecode & Trace',
    stageOrder: 4,
    difficulty: 'Master',
    category: 'Python and Scripting',
    challengeType: 'Python code analysis',
    title: 'Reverse-Trace Python Bitwise Transform to Recover Key',
    description:
      'Analyze the Python validation function below. Compute the exact ASCII plaintext string `s` (length 6) that makes `verify_tag(s)` return `True`.',
    learningObjective: 'Invert reversible bitwise XOR and character transformations in Python code audits.',
    estimatedMinutes: 15,
    artifact: `def verify_tag(s: str) -> bool:
    if len(s) != 6:
        return False
    target = [0x41, 0x51, 0x40, 0x5b, 0x42, 0x46]
    out = [(ord(ch) ^ 0x12) for ch in s]
    return out == target`,
    inputPlaceholder: 'Enter 6-character uppercase word',
    hints: [
      'Because XOR is its own inverse, `ord(ch) = target[i] ^ 0x12`.',
      'Compute the first two characters: `0x41 ^ 0x12 = 0x53` (`S`), `0x51 ^ 0x12 = 0x43` (`C`).',
      'XOR all 6 hex bytes with `0x12` (18) to reveal a 6-letter English word related to Python.',
    ],
    acceptedAnswers: ['SCRIPT', 'script'],
    solutionExplanation:
      'XORing each element of `target` with `0x12`: `0x41^0x12=0x53(S)`, `0x51^0x12=0x43(C)`, `0x40^0x12=0x52(R)`, `0x5b^0x12=0x49(I)`, `0x42^0x12=0x50(P)`, `0x46^0x12=0x54(T)`, yielding `SCRIPT`.',
    stepByStepSolution: [
      'Invert `ord(ch) ^ 0x12 == target[i]` -> `ord(ch) = target[i] ^ 0x12`.',
      'Compute each byte: `0x53, 0x43, 0x52, 0x49, 0x50, 0x54`.',
      'Convert hex ASCII codes to characters: `SCRIPT`.',
    ],
    xpReward: 250,
    isCtf: false,
    isTimed: true,
    relatedIds: ['cq-py-08', 'cq-web-01'],
    relatedLessonId: 'les-4-code',
    nextPuzzleId: 'cq-web-01',
    isPublished: true,
  },
];
