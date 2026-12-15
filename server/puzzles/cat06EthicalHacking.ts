import type { ServerPuzzleDefinition } from './types.ts';

export const CAT06_ETHICAL_HACKING: ServerPuzzleDefinition[] = [
  {
    id: 'cq-eh-01',
    code: 'CQ-EH-001',
    topic: 'Ethical Hacking',
    subtopic: 'Scope & Rules of Engagement',
    stageOrder: 6,
    difficulty: 'Beginner',
    category: 'Ethical Hacking',
    challengeType: 'Multiple choice',
    title: 'Mandatory Prerequisite Before Authorized Testing',
    description:
      'A client asks a security consultant via email to "test our web app tonight before launch." Before running any automated scanner or Nmap probe against client infrastructure, what legally binding document must be signed?',
    learningObjective: 'Enforce strict Rules of Engagement (RoE) and written authorization prior to security testing.',
    estimatedMinutes: 5,
    artifact: `Engagement Checklist:
[ ] Target IP / Domain Scope Confirmed
[ ] Testing Window & Emergency Contact Verified
[ ] ??? Signed by Authorized Asset Owner`,
    options: [
      'Written Authorization / Signed Rules of Engagement (RoE) specifying exact in-scope assets and permitted methods',
      'A verbal confirmation over social media chat',
      'Only a screenshot of the public homepage',
      'An Nmap scan report generated beforehand to prove need',
    ],
    hints: [
      'Ethical hacking is distinguished from unauthorized intrusion by explicit legal permission.',
      'Testing without written scope risks violating computer misuse statutes even with good intentions.',
      'Always obtain signed written authorization and Rules of Engagement first.',
    ],
    acceptedAnswers: [
      'Written Authorization / Signed Rules of Engagement (RoE) specifying exact in-scope assets and permitted methods',
      '0',
    ],
    solutionExplanation:
      'Signed written authorization and clear Rules of Engagement (defining in-scope IPs, blackout windows, prohibited tests, and emergency escalation contacts) are non-negotiable prerequisites for every penetration test.',
    stepByStepSolution: [
      'Verify who holds legal authority to authorize testing on the asset.',
      'Execute a written Statement of Work / Rules of Engagement defining exact IP ranges and domains.',
      'Log all test traffic from approved source IPs for accountability.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-eh-02', 'cq-eh-03'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-02',
    isPublished: true,
  },
  {
    id: 'cq-eh-02',
    code: 'CQ-EH-002',
    topic: 'Ethical Hacking',
    subtopic: 'Nmap Port Scanning',
    stageOrder: 6,
    difficulty: 'Beginner',
    category: 'Ethical Hacking',
    challengeType: 'Fill in the blank',
    title: 'Interpreting Nmap Port States in Lab Scan',
    description:
      'Review the authorized lab Nmap output below. Notice port `8080/tcp` is neither `open` nor `closed`. What exact Nmap state indicates a firewall is dropping packets with no TCP RST or ICMP error reply?',
    learningObjective: 'Distinguish `open`, `closed`, and `filtered` Nmap port states.',
    estimatedMinutes: 6,
    artifact: `PORT     STATE     SERVICE VERSION
22/tcp   open      ssh     OpenSSH 8.9p1
25/tcp   closed    smtp
8080/tcp filtered  http-proxy`,
    inputPlaceholder: 'Enter Nmap state word',
    hints: [
      '`open` means a daemon actively accepted the connection; `closed` means the host replied with RST.',
      'When packets are silently dropped by a packet filter, Nmap cannot confirm if a service listens.',
      'Enter the state listed next to `8080/tcp`.',
    ],
    acceptedAnswers: ['filtered'],
    solutionExplanation:
      '`filtered` means a firewall, router ACL, or host packet filter blocked Nmap’s probes from reaching the port or suppressed responses, preventing Nmap from determining whether the port is open.',
    stepByStepSolution: [
      'Compare `22/tcp` (`open` - SYN/ACK received), `25/tcp` (`closed` - RST received), and `8080/tcp` (`filtered` - silent drop / ICMP prohibited).',
      'Report `filtered`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-eh-01', 'cq-eh-04'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-03',
    isPublished: true,
  },
  {
    id: 'cq-eh-03',
    code: 'CQ-EH-003',
    topic: 'Ethical Hacking',
    subtopic: 'Passive OSINT & Certificate Transparency',
    stageOrder: 6,
    difficulty: 'Intermediate',
    category: 'Ethical Hacking',
    challengeType: 'Multiple choice',
    title: 'Discovering Shadow Staging Subdomains via CT Logs',
    description:
      'During passive reconnaissance without sending a single packet to the target network, an assessor uncovers `staging-admin.corp.example` in public Certificate Transparency logs. Why did it appear there?',
    learningObjective: 'Understand how TLS Certificate Transparency logs expose internal or staging hostnames passively.',
    estimatedMinutes: 8,
    artifact: `Passive CT Log Query (crt.sh):
Common Name: staging-admin.corp.example
Issuer: Let's Encrypt R3
Logged At: 2026-12-01`,
    options: [
      'Public CAs append every issued TLS certificate (and SAN hostname) to public append-only Certificate Transparency logs',
      'Let’s Encrypt runs Nmap scans against corporate DMZs automatically',
      'DNSSEC broadcasts private /etc/hosts entries worldwide',
      'Browsers upload user browsing histories to crt.sh',
    ],
    hints: [
      'Modern browsers require public TLS certificates to appear in Certificate Transparency (CT) logs.',
      'Issuing a public ACME/Let’s Encrypt cert for an internal hostname publishes that hostname globally.',
      'Defenders should avoid issuing public CA certificates for unhardened staging subdomains or use private internal PKI.',
    ],
    acceptedAnswers: [
      'Public CAs append every issued TLS certificate (and SAN hostname) to public append-only Certificate Transparency logs',
      '0',
    ],
    solutionExplanation:
      'Certificate Authorities log every public TLS certificate into public CT logs. Internal/staging services should use private PKI, wildcard certs with strict access controls, or VPN/mTLS gating so discovered hostnames are never exposed.',
    stepByStepSolution: [
      'Recognize `crt.sh` queries public CT logs without touching target servers.',
      'Note that public TLS certificates publish Subject Alternative Names permanently.',
      'Recommend internal PKI or zero-trust authentication on staging portals.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-eh-01', 'cq-eh-05'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-04',
    isPublished: true,
  },
  {
    id: 'cq-eh-04',
    code: 'CQ-EH-004',
    topic: 'Ethical Hacking',
    subtopic: 'Service Enumeration',
    stageOrder: 6,
    difficulty: 'Intermediate',
    category: 'Ethical Hacking',
    challengeType: 'Fill in the blank',
    title: 'Nmap Version & Default Script Enumeration Flags',
    description:
      'Inside an authorized penetration test lab, you want Nmap to probe open TCP ports for exact application versions AND run safe default NSE enumeration scripts in one command. Which two Nmap flags combine these capabilities?',
    learningObjective: 'Select standard Nmap flags (`-sV` and `-sC`) for accurate service fingerprinting.',
    estimatedMinutes: 7,
    artifact: `$ nmap [FLAGS] -p 22,80,443 10.10.20.15`,
    inputPlaceholder: 'Enter two Nmap flags (e.g. -sV -sC)',
    hints: [
      'Service/Version detection uses `-sV`.',
      'Default safe NSE scripts use `-sC` (equivalent to `--script=default`).',
      'Enter `-sV -sC` (or `-sC -sV`).',
    ],
    acceptedAnswers: ['-sV -sC', '-sC -sV', '-sCV', '-sVC'],
    solutionExplanation:
      '`-sV` interrogates service banners for software versions (e.g., `nginx 1.18.0`), while `-sC` runs default Nmap Scripting Engine checks (such as TLS cert details and HTTP titles).',
    stepByStepSolution: [
      'Select `-sV` for service/version detection.',
      'Select `-sC` for default script scanning.',
      'Combine as `nmap -sV -sC -p 22,80,443 10.10.20.15`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-eh-02', 'cq-eh-06'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-05',
    isPublished: true,
  },
  {
    id: 'cq-eh-05',
    code: 'CQ-EH-005',
    topic: 'Ethical Hacking',
    subtopic: 'Web Reconnaissance',
    stageOrder: 6,
    difficulty: 'Intermediate',
    category: 'Ethical Hacking',
    challengeType: 'Find the vulnerability',
    title: 'Exposed robots.txt & Backup Archive Discovery',
    description:
      'During an authorized web assessment, requesting `/robots.txt` reveals `Disallow: /backup_2026/`. Fetching `/backup_2026/db_schema.sql` returns `200 OK`. What fundamental security misunderstanding caused this exposure?',
    learningObjective: 'Understand that `robots.txt` is a public crawl hint, not an access control mechanism.',
    estimatedMinutes: 7,
    artifact: `GET /robots.txt HTTP/1.1
User-agent: *
Disallow: /backup_2026/
Disallow: /admin-diagnostics/`,
    options: [
      'robots.txt is publicly readable and tells assessors where sensitive unauthenticated directories live; access control must be enforced server-side',
      'robots.txt encrypts disallowed URLs automatically',
      'HTTP 200 OK only appears to search engine bots',
      'Disallow deletes the folder from disk at midnight',
    ],
    hints: [
      '`robots.txt` only asks polite web crawlers not to index a path.',
      'Anyone can read `/robots.txt` directly in a browser.',
      'Remove backup files from web roots and enforce server-side authentication.',
    ],
    acceptedAnswers: [
      'robots.txt is publicly readable and tells assessors where sensitive unauthenticated directories live; access control must be enforced server-side',
      '0',
    ],
    solutionExplanation:
      '`robots.txt` provides zero security enforcement—listing sensitive paths there effectively advertises them. Remove backups from web roots and enforce authenticated authorization checks on every administrative route.',
    stepByStepSolution: [
      'Recognize `robots.txt` is advisory only for crawlers.',
      'Verify server-side auth (`401`/`403`) or remove `/backup_2026/` from public docroot entirely.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-eh-03', 'cq-eh-07'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-06',
    isPublished: true,
  },
  {
    id: 'cq-eh-06',
    code: 'CQ-EH-006',
    topic: 'Ethical Hacking',
    subtopic: 'Network Misconfiguration Assessment',
    stageOrder: 6,
    difficulty: 'Advanced',
    category: 'Ethical Hacking',
    challengeType: 'Security configuration',
    title: 'Auditing Anonymous FTP & Cleartext Shares',
    description:
      'An internal vulnerability scan reports `vsftpd 3.0.3` permitting `Anonymous FTP login allowed (FTP code 230)` with write permissions on `/pub/uploads`. What remediation eliminates both anonymous access and cleartext credential sniffing?',
    learningObjective: 'Replace legacy cleartext anonymous FTP with authenticated SFTP over SSH.',
    estimatedMinutes: 10,
    artifact: `21/tcp open ftp vsftpd 3.0.3
| ftp-anon: Anonymous FTP login allowed (FTP code 230)
|_-rw-rw-rw- 1 ftp ftp 2048 Dec 14 21:00 partner_keys.csv`,
    options: [
      'Disable anonymous FTP (anonymous_enable=NO) and migrate file transfers to authenticated SFTP (SSH port 22) or FTPS',
      'Rename the upload folder to /pub/.hidden',
      'Change FTP port 21 to port 2121 while keeping anonymous login enabled',
      'Switch from TCP to UDP on port 21',
    ],
    hints: [
      'Port-hopping (21 -> 2121) or renaming folders is security through obscurity.',
      'Standard FTP transmits credentials and file contents in plaintext.',
      'Disable `anonymous_enable` and require encrypted SFTP with per-user credentials.',
    ],
    acceptedAnswers: [
      'Disable anonymous FTP (anonymous_enable=NO) and migrate file transfers to authenticated SFTP (SSH port 22) or FTPS',
      '0',
    ],
    solutionExplanation:
      'Anonymous FTP exposes sensitive files (`partner_keys.csv`) and plaintext FTP exposes passwords on the wire. Disabling anonymous access and migrating to key-authenticated SFTP resolves both findings.',
    stepByStepSolution: [
      'Identify anonymous read/write access on `partner_keys.csv`.',
      'Set `anonymous_enable=NO` or decommission plain FTP.',
      'Migrate workflows to SFTP over SSH with strict chroot and least privilege.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-eh-04', 'cq-eh-08'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-07',
    isPublished: true,
  },
  {
    id: 'cq-eh-07',
    code: 'CQ-EH-007',
    topic: 'Ethical Hacking',
    subtopic: 'Active Directory Enumeration',
    stageOrder: 6,
    difficulty: 'Advanced',
    category: 'Ethical Hacking',
    challengeType: 'Find the vulnerability',
    title: 'Mitigating LLMNR / NBT-NS Name Resolution Poisoning',
    description:
      'During an authorized internal network test, a responder listener observes Windows workstations broadcasting `LLMNR` queries on UDP/5355 whenever a user mistypes a UNC file share name (`\\\\filesrv02`). What policy change prevents credential hash capture via LLMNR?',
    learningObjective: 'Harden internal Windows environments by disabling LLMNR and NetBIOS over TCP/IP.',
    estimatedMinutes: 11,
    artifact: `Internal Capture Telemetry:
[LLMNR] Query from 10.20.1.45 for mistyped host "filesrv02"
Risk: Host responds to spoofed answer with Net-NTLMv2 challenge hash`,
    options: [
      'Disable LLMNR via Group Policy ("Turn off multicast name resolution") and disable NBT-NS, enforcing SMB signing',
      'Enable guest SMBv1 shares on all domain controllers',
      'Set every workstation DNS suffix to .local',
      'Allow UDP 5355 inbound on the perimeter firewall',
    ],
    hints: [
      'LLMNR and NBT-NS act as unauthenticated broadcast fallbacks when DNS fails.',
      'Disabling multicast name resolution forces hosts to rely solely on authenticated internal DNS.',
      'Pairing this with required SMB signing prevents relay even if hashes are captured.',
    ],
    acceptedAnswers: [
      'Disable LLMNR via Group Policy ("Turn off multicast name resolution") and disable NBT-NS, enforcing SMB signing',
      '0',
    ],
    solutionExplanation:
      'Disabling LLMNR (via GPO) and NetBIOS over TCP/IP (NBT-NS) eliminates broadcast name spoofing, while enforcing SMB signing prevents NTLM relay attacks.',
    stepByStepSolution: [
      'Recognize LLMNR broadcasts leak Net-NTLMv2 challenge responses to local network listeners.',
      'Disable LLMNR via Computer Configuration -> Administrative Templates -> Network -> DNS Client.',
      'Disable NBT-NS via DHCP option or adapter settings and require SMB signing.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-eh-06', 'cq-eh-09'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-08',
    isPublished: true,
  },
  {
    id: 'cq-eh-08',
    code: 'CQ-EH-008',
    topic: 'Ethical Hacking',
    subtopic: 'Linux Lab Enumeration',
    stageOrder: 6,
    difficulty: 'Advanced',
    category: 'Ethical Hacking',
    challengeType: 'Linux terminal simulation',
    title: 'Lab Recon: Inspecting Misconfigured Docker Group Membership',
    description:
      'In the authorized assessment sandbox below, enumerate the current user’s group memberships and identify why the configuration presents a critical local privilege escalation path.',
    learningObjective: 'Recognize high-risk secondary group memberships (`docker`, `lxd`, `disk`) during host hardening audits.',
    estimatedMinutes: 12,
    artifact: `Simulated Lab Host: pentester@lab-node:/home/pentester
Available commands: id, groups, ls -la /var/run/docker.sock`,
    terminalSim: {
      hostname: 'pentester@lab-node',
      cwd: '/home/pentester',
      commands: {
        id: 'uid=1005(pentester) gid=1005(pentester) groups=1005(pentester),998(docker)',
        groups: 'pentester docker',
        'ls -la /var/run/docker.sock': 'srw-rw---- 1 root docker 0 Dec 15 07:50 /var/run/docker.sock',
      },
    },
    inputPlaceholder: 'Enter the dangerous group name',
    hints: [
      'Run `id` or `groups` inside the simulated terminal.',
      'Check ownership of `/var/run/docker.sock` via `ls -la /var/run/docker.sock`.',
      'Anyone in the `docker` group can talk to the root-owned Docker daemon and bind-mount `/` inside a container.',
    ],
    acceptedAnswers: ['docker'],
    solutionExplanation:
      'Membership in the `docker` group grants write access to `/var/run/docker.sock`, allowing a user to mount the host root filesystem inside a privileged container—making `docker` group membership equivalent to root.',
    stepByStepSolution: [
      'Run `id` -> observe secondary group `998(docker)`.',
      'Check `/var/run/docker.sock` -> group-writable by `docker`.',
      'Remediate by removing untrusted accounts from `docker` or migrating to Rootless Docker.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-eh-04', 'cq-eh-10'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-09',
    isPublished: true,
  },
  {
    id: 'cq-eh-09',
    code: 'CQ-EH-009',
    topic: 'Ethical Hacking',
    subtopic: 'CVSS & Security Reporting',
    stageOrder: 6,
    difficulty: 'Master',
    category: 'Ethical Hacking',
    challengeType: 'Multiple choice',
    title: 'Executive Risk Prioritization in Pentest Reporting',
    description:
      'At the close of an engagement, you discovered: (A) an unauthenticated RCE on a public payment gateway with customer PII, (B) an internal printer web panel using HTTP, and (C) missing `X-Powered-By` suppression on a static brochure page. How must a senior assessor prioritize remediation in the executive report?',
    learningObjective: 'Prioritize vulnerabilities by exploitability, exposure, and business impact rather than raw count.',
    estimatedMinutes: 12,
    artifact: `Draft Findings Queue:
[1] Static marketing server reveals "Server: nginx"
[2] Unauthenticated deserialization RCE on public payment API (internet-facing)
[3] Internal VLAN printer admin page lacks HTTPS`,
    options: [
      'Prioritize Finding [2] (Critical/Immediate), schedule Finding [3] (Medium/Short-term), and classify Finding [1] as Informational hardening',
      'Fix Finding [1] first because it affects the public marketing homepage',
      'Assign all three findings CVSS 9.8 Critical to accelerate patching',
      'Omit Finding [3] because internal networks cannot be breached',
    ],
    hints: [
      'Effective security reporting weighs network exposure, authentication requirement, and asset criticality.',
      'Public unauthenticated RCE on a payment API represents immediate catastrophic business risk.',
      'Over-inflating minor informational headers erodes engineering trust.',
    ],
    acceptedAnswers: [
      'Prioritize Finding [2] (Critical/Immediate), schedule Finding [3] (Medium/Short-term), and classify Finding [1] as Informational hardening',
      '0',
    ],
    solutionExplanation:
      'Senior assessors calibrate severity accurately: public unauthenticated RCE on sensitive payment assets demands immediate Critical remediation, internal plaintext management sits at Medium, and banner disclosure is Informational.',
    stepByStepSolution: [
      'Score exposure + impact: Finding [2] is internet-facing, unauthenticated, and threatens payment PII -> Critical.',
      'Score Finding [3]: internal scope with network segmentation -> Medium.',
      'Score Finding [1]: minor reconnaissance aid with no direct compromise -> Informational.',
    ],
    xpReward: 250,
    isCtf: false,
    relatedIds: ['cq-eh-01', 'cq-eh-10'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-eh-10',
    isPublished: true,
  },
  {
    id: 'cq-eh-10',
    code: 'CQ-EH-010',
    topic: 'Ethical Hacking',
    subtopic: 'Authorized Lab Recon Chain',
    stageOrder: 6,
    difficulty: 'Master',
    category: 'Ethical Hacking',
    challengeType: 'CTF flag submission',
    title: 'Multi-Step Authorized Lab Enumeration Flag',
    description:
      'Synthesize the Nmap service scan, exposed `.git/HEAD` pointer, and decoded staging note below from an authorized lab target to extract the verification flag.',
    learningObjective: 'Chain multi-artifact lab findings (port scan -> leaked config -> decoded secret) responsibly.',
    estimatedMinutes: 15,
    artifact: `1) Nmap Result: 8000/tcp open http (Python SimpleHTTP)
2) Discovered Directory Listing at /notes/release.b64:
   Content: Q1lCRVJRVUVTVHtyZWNvbl9jaGFpbl92ZXJpZmllZH0=`,
    inputPlaceholder: 'CYBERQUEST{...}',
    hints: [
      'The target accidentally exposed `/notes/release.b64` via directory indexing on port 8000.',
      'Decode the Base64 string `Q1lCRVJRVUVTVHtyZWNvbl9jaGFpbl92ZXJpZmllZH0=`.',
      'Submit the resulting `CYBERQUEST{...}` flag.',
    ],
    acceptedAnswers: ['CYBERQUEST{recon_chain_verified}'],
    solutionExplanation:
      'Base64 decoding `release.b64` produces `CYBERQUEST{recon_chain_verified}`. Remediate by disabling HTTP directory listing (`autoindex off`), removing dev files from web roots, and blocking port 8000 externally.',
    stepByStepSolution: [
      'Inspect the exposed `/notes/release.b64` artifact.',
      'Decode Base64 `Q1lCRVJRVUVTVHtyZWNvbl9jaGFpbl92ZXJpZmllZH0=` -> `CYBERQUEST{recon_chain_verified}`.',
    ],
    xpReward: 250,
    isCtf: true,
    relatedIds: ['cq-eh-05', 'cq-cry-01'],
    relatedLessonId: 'les-6-pentest',
    nextPuzzleId: 'cq-cry-01',
    isPublished: true,
  },
];
