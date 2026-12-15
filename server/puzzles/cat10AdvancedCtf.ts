import type { ServerPuzzleDefinition } from './types.ts';

export const CAT10_ADVANCED_CTF: ServerPuzzleDefinition[] = [
  {
    id: 'cq-adv-01',
    code: 'CQ-ADV-001',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Cloud S3 Storage Hardening',
    stageOrder: 10,
    difficulty: 'Beginner',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Security configuration',
    title: 'Closing Public S3 Bucket Exposure',
    description:
      'A cloud posture scanner detects an AWS S3 bucket holding customer KYC PDFs configured with `"Principal": "*"` and `"Action": "s3:GetObject"` in its bucket policy. Which combination of controls immediately prevents unintended public exposure?',
    learningObjective: 'Apply AWS S3 Block Public Access and least-privilege bucket policies.',
    estimatedMinutes: 5,
    artifact: `{
  "Effect": "Allow",
  "Principal": "*",
  "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::corp-kyc-vault/*"
}`,
    options: [
      'Enable account/bucket-level S3 Block Public Access and restrict Principal to explicit IAM roles or VPC endpoints',
      'Enable S3 Versioning on the bucket',
      'Rename the bucket to a random UUID while keeping Principal "*"',
      'Disable server-side KMS encryption',
    ],
    hints: [
      '`"Principal": "*"` grants anonymous public internet read access to every object.',
      'Even renaming a bucket leaves objects readable if URLs leak or are enumerated.',
      'Enable S3 Block Public Access and scope `Principal` to specific IAM roles.',
    ],
    acceptedAnswers: [
      'Enable account/bucket-level S3 Block Public Access and restrict Principal to explicit IAM roles or VPC endpoints',
      '0',
    ],
    solutionExplanation:
      'S3 Block Public Access acts as an account/bucket guardrail overriding permissive ACLs or `"Principal": "*"` policies, while scoping bucket policies to explicit IAM principals ensures least privilege.',
    stepByStepSolution: [
      'Identify `"Principal": "*"` combined with `s3:GetObject`.',
      'Turn on S3 Block Public Access (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`).',
      'Replace `"*"` with explicit IAM Role ARNs and enforce `aws:SecureTransport: true`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-adv-02', 'cq-adv-04'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-02',
    isPublished: true,
  },
  {
    id: 'cq-adv-02',
    code: 'CQ-ADV-002',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'DevSecOps Supply Chain',
    stageOrder: 10,
    difficulty: 'Beginner',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Multiple choice',
    title: 'Mitigating Typosquatting & Dependency Confusion in CI',
    description:
      'A build server runs `pip install --extra-index-url https://internal-pypi.corp/simple internal-auth-sdk`. If an attacker registers `internal-auth-sdk` with version `99.0.0` on public PyPI, why might CI pull the untrusted public package?',
    learningObjective: 'Understand dependency confusion and prevent it using lockfiles, hashes, and scoped registries.',
    estimatedMinutes: 6,
    artifact: `CI Build Command:
pip install --extra-index-url https://internal-pypi.corp/simple internal-auth-sdk`,
    options: [
      'Package managers compare public and private index versions together and install whichever has the higher version number unless scoped/pinned with hashes',
      'pip ignores HTTPS certificates on internal URLs',
      '--extra-index-url encrypts public PyPI packages automatically',
      'Public PyPI deletes internal corporate packages',
    ],
    hints: [
      'Notice the flag used is `--extra-index-url`, which merges public PyPI and the private index rather than replacing public PyPI.',
      'If public PyPI advertises `99.0.0` while internal hosts `1.2.0`, pip picks `99.0.0`.',
      'Prevent via private proxy registries only, reserved package namespaces, and SHA-256 hash-pinned lockfiles.',
    ],
    acceptedAnswers: [
      'Package managers compare public and private index versions together and install whichever has the higher version number unless scoped/pinned with hashes',
      '0',
    ],
    solutionExplanation:
      'Using `--extra-index-url` checks both public PyPI and internal registries and installs the highest version number (Dependency Confusion). Route all builds through a single internal proxy repository (`--index-url`) with claimed public namespace placeholders and SHA-256 lockfiles.',
    stepByStepSolution: [
      'Recognize `--extra-index-url` still queries public PyPI.',
      'Understand version precedence (`99.0.0 > 1.2.0`) pulls external code into CI.',
      'Enforce single private proxy registry + cryptographic hash-pinned lockfiles.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-adv-01', 'cq-adv-03'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-03',
    isPublished: true,
  },
  {
    id: 'cq-adv-03',
    code: 'CQ-ADV-003',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Container & Kubernetes Hardening',
    stageOrder: 10,
    difficulty: 'Intermediate',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Security configuration',
    title: 'Hardening Kubernetes Pod SecurityContext',
    description:
      'Review the Kubernetes Pod manifest snippet below. Identify the combination of misconfigurations that grants the container root-equivalent host breakout risk.',
    learningObjective: 'Eliminate privileged containers, `hostPath` root mounts, and escalation flags in Kubernetes.',
    estimatedMinutes: 8,
    artifact: `spec:
  containers:
  - name: telemetry-collector
    image: corp/collector:1.4
    securityContext:
      privileged: true
      allowPrivilegeEscalation: true
    volumeMounts:
    - mountPath: /host-root
      name: hostfs
  volumes:
  - name: hostfs
    hostPath:
      path: /`,
    options: [
      'privileged: true + allowPrivilegeEscalation: true + mounting hostPath "/" directly inside the container',
      'Naming the container telemetry-collector',
      'Pinning image tag corp/collector:1.4 instead of :latest',
      'Using YAML indentation of 2 spaces',
    ],
    hints: [
      '`privileged: true` disables almost all container isolation namespaces and seccomp/AppArmor guardrails.',
      'Mounting `hostPath: /` exposes the underlying Kubernetes worker node filesystem directly to the pod.',
      'Enforce Pod Security Standards (`Restricted`), drop all Linux capabilities, set `allowPrivilegeEscalation: false`, and remove `hostPath: /`.',
    ],
    acceptedAnswers: [
      'privileged: true + allowPrivilegeEscalation: true + mounting hostPath "/" directly inside the container',
      '0',
    ],
    solutionExplanation:
      'Setting `privileged: true` and mounting `/` via `hostPath` lets any process inside the container read host node secrets and modify host binaries. Enforce Kubernetes Restricted Pod Security Standards with `runAsNonRoot: true`, `allowPrivilegeEscalation: false`, and dropped capabilities.',
    stepByStepSolution: [
      'Flag `privileged: true` and `allowPrivilegeEscalation: true`.',
      'Flag `hostPath: path: /` exposing node root filesystem.',
      'Enforce `Restricted` Pod Security Admission policies across namespaces.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-adv-01', 'cq-adv-06'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-04',
    isPublished: true,
  },
  {
    id: 'cq-adv-04',
    code: 'CQ-ADV-004',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Active Directory Kerberos',
    stageOrder: 10,
    difficulty: 'Intermediate',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Multiple choice',
    title: 'Defending Service Accounts Against Kerberoasting',
    description:
      'An Active Directory audit identifies legacy service accounts registered with Service Principal Names (SPNs) using weak 10-character passwords and RC4 encryption (`ETYPE 23`). Which two controls eliminate offline Kerberoasting exposure?',
    learningObjective: 'Harden AD service accounts with gMSA managed passwords and AES-256 Kerberos encryption.',
    estimatedMinutes: 9,
    artifact: `AD Service Account Audit:
Account: svc_sql_legacy
SPN: MSSQLSvc/sql01.corp.local:1433
SupportedEncryptionTypes: RC4_HMAC_MD5 (0x4)
PasswordLastSet: 2021-04-10`,
    options: [
      'Migrate to Group Managed Service Accounts (gMSA) with automated 120-character rotating passwords and enforce AES-256 Kerberos encryption',
      'Allow Domain Users to bypass Kerberos and authenticate with NTLMv1',
      'Set the service account password to never expire with 8 characters',
      'Publish SPN hashes in Netlogon',
    ],
    hints: [
      'Any authenticated domain user can request a TGS ticket encrypted with the SPN account’s secret.',
      'RC4 TGS tickets are orders of magnitude faster to crack offline than AES-256.',
      'Group Managed Service Accounts (gMSAs) rotate 120-byte random passwords automatically.',
    ],
    acceptedAnswers: [
      'Migrate to Group Managed Service Accounts (gMSA) with automated 120-character rotating passwords and enforce AES-256 Kerberos encryption',
      '0',
    ],
    solutionExplanation:
      'Kerberoasting exploits offline cracking of TGS tickets encrypted under weak SPN passwords. Migrating to gMSAs (automated 120-char random passwords) and enforcing AES-256 encryption neutralizes offline cracking.',
    stepByStepSolution: [
      'Identify the risk: `svc_sql_legacy` uses stale password + weak RC4 encryption.',
      'Migrate to Group Managed Service Account (`gMSA`) and enforce Kerberos AES-256.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-adv-03', 'cq-adv-07'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-05',
    isPublished: true,
  },
  {
    id: 'cq-adv-05',
    code: 'CQ-ADV-005',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'GitHub Actions CI/CD Security',
    stageOrder: 10,
    difficulty: 'Intermediate',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Find the vulnerability',
    title: 'Stopping Script Injection in pull_request_target Workflows',
    description:
      'Inspect the GitHub Actions workflow below triggered on external contributor PRs (`pull_request_target`). Why is interpolating `${{ github.event.pull_request.title }}` directly inside `run:` dangerous?',
    learningObjective: 'Prevent CI/CD command injection from untrusted PR metadata in privileged workflows.',
    estimatedMinutes: 9,
    artifact: `on: pull_request_target
jobs:
  greet:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Reviewing PR: \${{ github.event.pull_request.title }}"`,
    options: [
      'An external PR author can put shell metacharacters like $(...) or "; ..." in the PR title, executing commands with write token and repo secrets access',
      'echo cannot print strings longer than 40 characters',
      'pull_request_target only runs on private repositories',
      'GitHub strips secrets from pull_request_target workflows automatically',
    ],
    hints: [
      '`pull_request_target` runs in the base repository context with access to repository secrets and write permissions.',
      'GitHub expands `${{ ... }}` expressions *before* passing the script to Bash.',
      'Pass untrusted metadata via an intermediate `env:` variable (`env: PR_TITLE: ${{ ... }}`) referenced as `"$PR_TITLE"` in Bash.',
    ],
    acceptedAnswers: [
      'An external PR author can put shell metacharacters like $(...) or "; ..." in the PR title, executing commands with write token and repo secrets access',
      '0',
    ],
    solutionExplanation:
      'Because `${{ github.event.pull_request.title }}` is substituted directly into shell text before Bash parses it, quotes or `$(...)` inside a PR title inject shell commands inside a privileged workflow. Always bind untrusted values via `env:` variables and quote `"$VAR"`.',
    stepByStepSolution: [
      'Spot `on: pull_request_target` combined with inline `${{ ... }}` inside `run:`.',
      'Move `${{ github.event.pull_request.title }}` into an `env:` mapping and reference `"$PR_TITLE"`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-adv-02', 'cq-adv-08'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-06',
    isPublished: true,
  },
  {
    id: 'cq-adv-06',
    code: 'CQ-ADV-006',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Cloud IAM Privilege Boundaries',
    stageOrder: 10,
    difficulty: 'Advanced',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Find the vulnerability',
    title: 'Mitigating Indirect IAM Escalation via iam:CreatePolicyVersion',
    description:
      'A contractor IAM user has no `AdministratorAccess` policy attached, yet an IAM graph analyzer flags a single permission `iam:CreatePolicyVersion` on `Resource: "*"`. How can that single permission lead to full admin takeover if unguarded?',
    learningObjective: 'Audit indirect IAM privilege escalation permissions (`CreatePolicyVersion`, `AttachUserPolicy`, `PassRole`).',
    estimatedMinutes: 11,
    artifact: `{
  "Effect": "Allow",
  "Action": "iam:CreatePolicyVersion",
  "Resource": "*"
}`,
    options: [
      'The user can create a new policy version on their own attached managed policy granting Action:* Resource:* and set it as default',
      'CreatePolicyVersion only edits S3 bucket versioning flags',
      'CreatePolicyVersion automatically revokes MFA devices without API calls',
      'Managed policies cannot exceed 2 versions in AWS IAM',
    ],
    hints: [
      '`iam:CreatePolicyVersion` updates an existing customer-managed IAM policy with a new JSON document.',
      'With `setAsDefault: true` (included in `CreatePolicyVersion`), the newly created version takes effect immediately.',
      'Restrict `iam:*` write permissions strictly to IAM administrators with MFA + Permissions Boundaries.',
    ],
    acceptedAnswers: [
      'The user can create a new policy version on their own attached managed policy granting Action:* Resource:* and set it as default',
      '0',
    ],
    solutionExplanation:
      '`iam:CreatePolicyVersion` allows overwriting an attached managed policy with `{"Action":"*","Resource":"*"}` and marking it `SetAsDefault=true`, instantly elevating privileges. Never grant unbounded IAM write actions to non-admin identities.',
    stepByStepSolution: [
      'Recognize `iam:CreatePolicyVersion` edits active policy JSON documents.',
      'Spot `Resource: "*"` lets the user modify their own attached policy.',
      'Remove the permission or enforce strict IAM Permissions Boundaries and SCPs.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-adv-01', 'cq-adv-09'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-07',
    isPublished: true,
  },
  {
    id: 'cq-adv-07',
    code: 'CQ-ADV-007',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Purple Team & Threat Intelligence',
    stageOrder: 10,
    difficulty: 'Advanced',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Multiple choice',
    title: 'Mapping Detection Telemetry to MITRE ATT&CK Tactics',
    description:
      'A threat-hunting team observes an endpoint creating a scheduled task (`schtasks /create`) right after extracting LSASS credentials via `comsvcs.dll MiniDump`. Which pair of MITRE ATT&CK Tactics do these two behaviors represent respectively?',
    learningObjective: 'Classify observed adversary techniques accurately into MITRE ATT&CK Tactics for detection engineering.',
    estimatedMinutes: 10,
    artifact: `Alert 1: rundll32.exe comsvcs.dll, MiniDump <lsass_pid> C:\\temp\\d.bin full
Alert 2: schtasks.exe /create /tn "SyncHealth" /tr "C:\\temp\\a.exe" /sc onlogon`,
    options: [
      'Credential Access (OS Credential Dumping) followed by Persistence (Scheduled Task/Job)',
      'Initial Access followed by Exfiltration',
      'Reconnaissance followed by Impact',
      'Collection followed by Resource Development',
    ],
    hints: [
      'Dumping LSASS memory extracts authentication secrets -> Credential Access (`T1003.001`).',
      'Registering a scheduled task (`schtasks`) ensures execution survives reboot/logon -> Persistence (`T1053.005`).',
      'Pair Credential Access + Persistence.',
    ],
    acceptedAnswers: [
      'Credential Access (OS Credential Dumping) followed by Persistence (Scheduled Task/Job)',
      '0',
    ],
    solutionExplanation:
      'Dumping LSASS via `comsvcs.dll` maps to **Credential Access (T1003.001)**, and creating an `onlogon` scheduled task maps to **Persistence (T1053.005)**. Enabling Credential Guard blocks LSASS memory extraction.',
    stepByStepSolution: [
      'Map `comsvcs.dll MiniDump` on LSASS -> `T1003.001` (Credential Access).',
      'Map `schtasks /create /sc onlogon` -> `T1053.005` (Persistence).',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-adv-04', 'cq-adv-09'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-08',
    isPublished: true,
  },
  {
    id: 'cq-adv-08',
    code: 'CQ-ADV-008',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Zero-Trust Microsegmentation',
    stageOrder: 10,
    difficulty: 'Advanced',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'Security configuration',
    title: 'Validating Mutual TLS (mTLS) Service Identity in Mesh',
    description:
      'In a Kubernetes service mesh, `orders-api` must accept gRPC requests ONLY from `checkout-svc` (never from `marketing-blog` in the same cluster). Which security mechanism cryptographically verifies the calling workload’s identity on every connection?',
    learningObjective: 'Enforce workload-level Mutual TLS (mTLS) with SPIFFE identity authorization policies.',
    estimatedMinutes: 11,
    artifact: `Zero-Trust Policy Goal:
Source Workload:      spiffe://cluster.local/ns/prod/sa/checkout-svc
Destination Workload: spiffe://cluster.local/ns/prod/sa/orders-api
Reject:               All other pods (even inside the same VPC)`,
    options: [
      'Strict Mutual TLS (mTLS) with X.509 client certificates (SPIFFE IDs) verified by explicit L7 AuthorizationPolicy',
      'Relying solely on the VPC subnet CIDR 10.0.0.0/8 firewall allowlist',
      'Passing ?caller=checkout-svc in the HTTP query string',
      'Enabling plaintext HTTP/2 cleartext (h2c) inside the cluster',
    ],
    hints: [
      'Inside a shared cluster, pod IPs churn constantly and cannot prove workload identity alone.',
      'Standard one-way TLS only authenticates the server to the client, not the caller to the server.',
      'Mutual TLS (mTLS) authenticates BOTH endpoints using short-lived SPIFFE X.509 certificates.',
    ],
    acceptedAnswers: [
      'Strict Mutual TLS (mTLS) with X.509 client certificates (SPIFFE IDs) verified by explicit L7 AuthorizationPolicy',
      '0',
    ],
    solutionExplanation:
      'Strict mTLS authenticates both client and server pods using cryptographically attested SPIFFE identities, paired with AuthorizationPolicies so `orders-api` permits calls solely from `checkout-svc`.',
    stepByStepSolution: [
      'Reject IP-only or query-param identity assumptions.',
      'Enable strict mTLS so Envoy/mesh sidecars verify client certificates.',
      'Bind an AuthorizationPolicy allowing principal `spiffe://.../sa/checkout-svc`.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-adv-03', 'cq-adv-10'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-09',
    isPublished: true,
  },
  {
    id: 'cq-adv-09',
    code: 'CQ-ADV-009',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Incident Architecture & Containment',
    stageOrder: 10,
    difficulty: 'Master',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'CTF flag submission',
    title: 'Multi-Artifact Enterprise Breach Correlation CTF',
    description:
      'Correlate three enterprise SOC artifacts: (1) AWS CloudTrail shows an IAM key `AKIA...9Z` leaked in a public repo, (2) a Kubernetes pod logged `X-Seed: 47`, and (3) the final verification tag is stored in hex + Caesar-shifted ASCII? Wait: compute the clean multi-step flag directly from the two telemetry clues below!',
    learningObjective: 'Synthesize multi-domain cloud, encoding, and bitwise forensics to verify an incident response flag.',
    estimatedMinutes: 15,
    artifact: `Telemetry Clue 1 (K8s Audit Note): BASE64 = "Q1lCRVJRVUVTVHt6ZXJvX3RvXw=="
Telemetry Clue 2 (CloudTrail Note): HEX = "6d61737465725f6374667d"
Combine Clue 1 (decoded) + Clue 2 (decoded) cleanly.`,
    inputPlaceholder: 'CYBERQUEST{...}',
    hints: [
      'Decode Telemetry Clue 1 (`Q1lCRVJRVUVTVHt6ZXJvX3RvXw==`) from Base64.',
      'Base64 decoding Clue 1 gives `CYBERQUEST{zero_to_`.',
      'Convert Clue 2 hex bytes `6d 61 73 74 65 72 5f 63 74 66 7d` to ASCII and append to Clue 1.',
    ],
    acceptedAnswers: ['CYBERQUEST{zero_to_master_ctf}'],
    solutionExplanation:
      'Base64-decoding Clue 1 yields `CYBERQUEST{zero_to_`, and hex-decoding Clue 2 (`6d61737465725f6374667d`) yields `master_ctf}`. Concatenating them produces `CYBERQUEST{zero_to_master_ctf}`.',
    stepByStepSolution: [
      'Decode Base64 `Q1lCRVJRVUVTVHt6ZXJvX3RvXw==` -> `CYBERQUEST{zero_to_`.',
      'Decode hex `6d 61 73 74 65 72 5f 63 74 66 7d` -> `master_ctf}`.',
      'Join both parts -> `CYBERQUEST{zero_to_master_ctf}`.',
    ],
    xpReward: 250,
    isCtf: true,
    isTimed: true,
    relatedIds: ['cq-adv-06', 'cq-adv-10'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-adv-10',
    isPublished: true,
  },
  {
    id: 'cq-adv-10',
    code: 'CQ-ADV-010',
    topic: 'Advanced Cybersecurity and CTF',
    subtopic: 'Master Capstone CTF',
    stageOrder: 10,
    difficulty: 'Master',
    category: 'Advanced Cybersecurity and CTF',
    challengeType: 'CTF flag submission',
    title: 'Zero-to-Master Capstone Triple-Layer Vault',
    description:
      'The final Master Capstone Vault protects its verification flag behind three defensive puzzle stages: (1) Reverse the hex-byte order (little-endian 4-byte chunking or full hex byte reversal), (2) XOR every byte with `0x20` (ASCII space case/bit flip), and (3) recover the final `CYBERQUEST{...}` flag!',
    learningObjective: 'Chain byte-order reversal, bitwise XOR masking, and ASCII reconstruction under pressure.',
    estimatedMinutes: 18,
    artifact: `Vault Ciphertext (Hex Bytes, Stored in Reverse Order):
5d 46 54 43 7f 52 45 54 53 41 4d 7f 51 43 5b 74 73 65 75 71 72 65 62 79 63
Transform Steps:
  Step A: Reverse the order of the 25 hex bytes (last byte becomes first).
  Step B: XOR every byte with 0x20.
  Step C: Convert the resulting bytes to ASCII.`,
    inputPlaceholder: 'CYBERQUEST{...}',
    hints: [
      'Reversing the byte order puts `63 79 62 65 72 71 75 65 73 74 5b ... 5d` in front.',
      'XORing the first byte `0x63` with `0x20` gives `0x43` (`C`), and `0x5b ^ 0x20 = 0x7b` (`{`).',
      'Apply `^ 0x20` to all reversed bytes: `CYBERQUEST{cq_master_ctf}`.',
    ],
    acceptedAnswers: ['CYBERQUEST{cq_master_ctf}'],
    solutionExplanation:
      'Reversing the 25 hex bytes orders `63 79 62 65 72 71 75 65 73 74 5b 43 51 7f 4d 41 53 54 45 52 7f 43 54 46 5d`. XORing every byte with `0x20` flips ASCII case and brackets (`0x5b^0x20=0x7b` `{`, `0x7f^0x20=0x5f` `_`, `0x5d^0x20=0x7d` `}`), producing `CYBERQUEST{cq_master_ctf}`.',
    stepByStepSolution: [
      'Reverse the 25-byte hex sequence so `63` is first and `5d` is last.',
      'XOR every byte with `0x20` (`63^20=43`=`C`, `79^20=59`=`Y`, ..., `5b^20=7b`=`{`, `7f^20=5f`=`_`, `5d^20=7d`=`}`).',
      'Read ASCII output -> `CYBERQUEST{cq_master_ctf}`.',
    ],
    xpReward: 250,
    isCtf: true,
    isTimed: true,
    relatedIds: ['cq-adv-09', 'cq-cf-01'],
    relatedLessonId: 'les-10-master',
    nextPuzzleId: 'cq-cf-01',
    isPublished: true,
  },
];
