import type { ServerPuzzleDefinition } from './types.ts';

export const CAT03_LINUX_WINDOWS: ServerPuzzleDefinition[] = [
  {
    id: 'cq-os-01',
    code: 'CQ-OS-001',
    topic: 'Linux and Windows',
    subtopic: 'Linux File Permissions',
    stageOrder: 3,
    difficulty: 'Beginner',
    category: 'Linux and Windows',
    challengeType: 'Fill in the blank',
    title: 'Symbolic to Octal Permission Translation',
    description:
      'An administrator checks a configuration script and sees POSIX permission bits `-rwxr-x---`. What 3-digit octal number represents these exact permissions?',
    learningObjective: 'Translate symbolic rwx permission triads into 3-digit octal modes.',
    estimatedMinutes: 5,
    artifact: `$ ls -l deploy_sync.sh
-rwxr-x--- 1 root ops 1420 Dec 15 08:00 deploy_sync.sh`,
    inputPlaceholder: 'Enter 3-digit octal (e.g. 644)',
    hints: [
      'Read=4, Write=2, Execute=1.',
      'Owner (`rwx`) = 4 + 2 + 1 = 7; Group (`r-x`) = 4 + 0 + 1 = 5.',
      'Others (`---`) = 0. Combine the three digits.',
    ],
    acceptedAnswers: ['750', '0750'],
    solutionExplanation:
      'Owner `rwx` = 7, Group `r-x` = 5, Others `---` = 0, giving octal `750`. This prevents unprivileged local users from reading or running internal operations scripts.',
    stepByStepSolution: [
      'Split `-rwxr-x---` after the file type dash into 3 triads: `rwx`, `r-x`, `---`.',
      'Compute each triad: `rwx` = 4+2+1 = 7; `r-x` = 4+0+1 = 5; `---` = 0.',
      'Combine digits -> `750`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-os-02', 'cq-os-04'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-02',
    isPublished: true,
  },
  {
    id: 'cq-os-02',
    code: 'CQ-OS-002',
    topic: 'Linux and Windows',
    subtopic: 'Linux Terminal Simulation',
    stageOrder: 3,
    difficulty: 'Beginner',
    category: 'Linux and Windows',
    challengeType: 'Linux terminal simulation',
    title: 'Locate Hidden Environment Secret in Terminal',
    description:
      'Use the interactive Linux terminal simulator to inspect `/app` (including hidden dotfiles) and recover the `CQ{...}` staging token stored in an accidentally committed config file.',
    learningObjective: 'Enumerate hidden dotfiles safely in Linux directories using `ls -la` and `cat`.',
    estimatedMinutes: 7,
    artifact: `Simulated Host: analyst@staging-web:/app
Available commands: pwd, ls, ls -la, cat <file>, id`,
    terminalSim: {
      hostname: 'analyst@staging-web',
      cwd: '/app',
      commands: {
        pwd: '/app',
        id: 'uid=1001(analyst) gid=1001(analyst) groups=1001(analyst)',
        ls: 'README.md  server.js',
        'ls -la': `total 20
drwxr-xr-x 2 root root 4096 Dec 15 08:12 .
drwxr-xr-x 1 root root 4096 Dec 15 08:00 ..
-rw------- 1 analyst analyst  44 Dec 15 08:12 .env.local
-rw-r--r-- 1 root root   128 Dec 15 08:00 README.md
-rw-r--r-- 1 root root   512 Dec 15 08:00 server.js`,
        'cat README.md': 'Staging API portal. Never store secrets in .env files on web roots.',
        'cat server.js': "const port = process.env.PORT || 3000;\nconsole.log('Listening on', port);",
        'cat .env.local': 'STAGING_AUDIT_TOKEN=CQ{hidden_dotfile_found}\nNODE_ENV=staging',
      },
    },
    inputPlaceholder: 'CQ{...}',
    hints: [
      'Plain `ls` hides files beginning with a dot (`.`).',
      'Run `ls -la` in the terminal simulator to list hidden dotfiles.',
      'Inspect `.env.local` using `cat .env.local` and submit the `CQ{...}` value.',
    ],
    acceptedAnswers: ['CQ{hidden_dotfile_found}'],
    solutionExplanation:
      'Running `ls -la` reveals `.env.local`, and `cat .env.local` exposes `CQ{hidden_dotfile_found}`. Keep environment secrets outside public web roots and excluded from backups.',
    stepByStepSolution: [
      'Execute `ls -la` to reveal hidden files starting with `.`.',
      'Spot `.env.local` in the directory listing.',
      'Run `cat .env.local` and copy `CQ{hidden_dotfile_found}`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-os-01', 'cq-os-03'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-03',
    isPublished: true,
  },
  {
    id: 'cq-os-03',
    code: 'CQ-OS-003',
    topic: 'Linux and Windows',
    subtopic: 'Windows User & Group Security',
    stageOrder: 3,
    difficulty: 'Beginner',
    category: 'Linux and Windows',
    challengeType: 'Multiple choice',
    title: 'Windows Built-In High-Privilege Account SID',
    description:
      'During a Windows endpoint audit, you inspect account Security Identifiers (SIDs). Which well-known RID suffix identifies the built-in local Administrator account regardless of whether the account was renamed?',
    learningObjective: 'Identify immutable Windows Security Identifier (SID) suffixes during account audits.',
    estimatedMinutes: 5,
    artifact: `C:\\> wmic useraccount get name,sid
Name            SID
LegacyOps       S-1-5-21-3623811015-3361044348-30300820-500
Guest           S-1-5-21-3623811015-3361044348-30300820-501
svc_backup      S-1-5-21-3623811015-3361044348-30300820-1004`,
    options: ['-500', '-501', '-1004', '-513'],
    hints: [
      'Standard user accounts created after installation start at RID `-1000` or higher.',
      'RID `-501` belongs to the built-in Guest account.',
      'Notice `LegacyOps` carries the lowest built-in local RID `-500`.',
    ],
    acceptedAnswers: ['-500', '0'],
    solutionExplanation:
      'In Windows, RID `-500` permanently identifies the built-in local Administrator account even if an organization renames it to `LegacyOps` for obscurity.',
    stepByStepSolution: [
      'Examine the trailing Relative Identifier (RID) of each SID.',
      'Recognize `-500` as built-in Administrator, `-501` as Guest, and `1000+` as custom accounts.',
      'Conclude `LegacyOps` is the renamed built-in Administrator account.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-os-02', 'cq-os-05'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-04',
    isPublished: true,
  },
  {
    id: 'cq-os-04',
    code: 'CQ-OS-004',
    topic: 'Linux and Windows',
    subtopic: 'Special Permission Bits',
    stageOrder: 3,
    difficulty: 'Intermediate',
    category: 'Linux and Windows',
    challengeType: 'Security configuration',
    title: 'Securing Shared Temp Directory with Sticky Bit',
    description:
      'A multi-user Linux application uses `/var/shared_tmp` (`drwxrwxrwx`). Without a special directory bit, User A can delete files owned by User B inside that folder. Which octal `chmod` mode adds the sticky bit so users can only delete their own files?',
    learningObjective: 'Apply the POSIX sticky bit (`1777`) on shared writable directories.',
    estimatedMinutes: 8,
    artifact: `$ ls -ld /var/shared_tmp
drwxrwxrwx 2 root root 4096 Dec 15 06:00 /var/shared_tmp`,
    inputPlaceholder: 'Enter 4-digit chmod command (e.g. chmod 1777 /var/shared_tmp)',
    hints: [
      'Special POSIX permission prefixes are SUID=4, SGID=2, Sticky Bit=1.',
      'Prepend the sticky bit value `1` in front of `777`.',
      'Use `chmod 1777 /var/shared_tmp` (resulting in `drwxrwxrwt`).',
    ],
    acceptedAnswers: ['chmod 1777 /var/shared_tmp', '1777'],
    solutionExplanation:
      '`chmod 1777 /var/shared_tmp` enables the sticky bit (`t`), restricting unlink/rename operations in a world-writable directory strictly to the file owner, directory owner, or root.',
    stepByStepSolution: [
      'Note `rwxrwxrwx` (0777) lacks the trailing `t` sticky indicator.',
      'Select special bit `1` (Sticky) + base directory permissions `777` = `1777`.',
      'Run `chmod 1777 /var/shared_tmp`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-os-01', 'cq-os-07'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-05',
    isPublished: true,
  },
  {
    id: 'cq-os-05',
    code: 'CQ-OS-005',
    topic: 'Linux and Windows',
    subtopic: 'PowerShell Security Auditing',
    stageOrder: 3,
    difficulty: 'Intermediate',
    category: 'Linux and Windows',
    challengeType: 'Log file investigation',
    title: 'Decoding Base64 PowerShell ScriptBlock Log',
    description:
      'Windows PowerShell Event ID 4104 recorded an administrative alert containing `-EncodedCommand` with UTF-16LE Base64 text. Decode `RwBlAHQALQBQAHIAbwBjAGUAcwBzAA==` to see the exact cmdlet invoked.',
    learningObjective: 'Decode UTF-16LE `-EncodedCommand` Base64 telemetry from Windows PowerShell logs.',
    estimatedMinutes: 9,
    artifact: `EventID: 4688 / 4104
CommandLine: powershell.exe -NoProfile -EncodedCommand RwBlAHQALQBQAHIAbwBjAGUAcwBzAA==`,
    inputPlaceholder: 'Enter decoded PowerShell cmdlet name',
    hints: [
      'PowerShell `-EncodedCommand` encodes strings in UTF-16LE (each ASCII character followed by a `0x00` byte).',
      'Base64 decoding gives `G\\0e\\0t\\0-\\0P\\0...`. Strip the null bytes to read the ASCII command.',
      'It is a standard PowerShell verb-noun cmdlet listing running OS tasks.',
    ],
    acceptedAnswers: ['Get-Process', 'get-process'],
    solutionExplanation:
      'PowerShell expects UTF-16LE input for `-EncodedCommand`. Stripping the interleaved `0x00` bytes from Base64 decoding reveals `Get-Process`. Enabling Script Block Logging (Event 4104) ensures defenders capture post-decode content automatically.',
    stepByStepSolution: [
      'Base64-decode `RwBlAHQALQBQAHIAbwBjAGUAcwBzAA==` into raw bytes.',
      'Interpret the bytes as UTF-16 Little Endian (ignoring `0x00` high bytes for ASCII characters).',
      'Read the resulting cmdlet: `Get-Process`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-os-03', 'cq-os-08'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-06',
    isPublished: true,
  },
  {
    id: 'cq-os-06',
    code: 'CQ-OS-006',
    topic: 'Linux and Windows',
    subtopic: 'Linux Terminal Simulation',
    stageOrder: 3,
    difficulty: 'Intermediate',
    category: 'Linux and Windows',
    challengeType: 'Linux terminal simulation',
    title: 'SUID Binary Audit in Simulated Linux Host',
    description:
      'Use the terminal simulator to audit unexpected SUID-root binaries on a staging server and find the non-standard utility path that should be stripped of SUID.',
    learningObjective: 'Use `find` permissions filters to audit privileged SUID executables on Linux.',
    estimatedMinutes: 9,
    artifact: `Simulated Host: secops@node-04:/home/secops
Available commands: id, find / -perm -4000 2>/dev/null, ls -l /usr/local/bin/backup_helper`,
    terminalSim: {
      hostname: 'secops@node-04',
      cwd: '/home/secops',
      commands: {
        id: 'uid=1002(secops) gid=1002(secops) groups=1002(secops)',
        'find / -perm -4000 2>/dev/null': `/usr/bin/passwd
/usr/bin/sudo
/usr/bin/su
/usr/local/bin/backup_helper`,
        'ls -l /usr/local/bin/backup_helper': '-rwsr-xr-x 1 root root 18432 Dec 10 11:20 /usr/local/bin/backup_helper',
      },
    },
    inputPlaceholder: 'Enter full path of non-standard SUID binary',
    hints: [
      'Run `find / -perm -4000 2>/dev/null` in the terminal simulator.',
      '`passwd`, `sudo`, and `su` are expected OS utilities.',
      'Identify the custom binary residing in `/usr/local/bin/...`.',
    ],
    acceptedAnswers: ['/usr/local/bin/backup_helper'],
    solutionExplanation:
      '`/usr/local/bin/backup_helper` carries the SUID bit (`-rwsr-xr-x`), running with root EUID whenever invoked by any local user. Auditing `/usr/local/bin` for unnecessary SUID binaries eliminates trivial local privilege risks.',
    stepByStepSolution: [
      'Run `find / -perm -4000 2>/dev/null` to list all SUID binaries.',
      'Filter out expected system binaries (`passwd`, `sudo`, `su`).',
      'Inspect `/usr/local/bin/backup_helper` with `ls -l` and report its full path.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-os-02', 'cq-os-09'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-07',
    isPublished: true,
  },
  {
    id: 'cq-os-07',
    code: 'CQ-OS-007',
    topic: 'Linux and Windows',
    subtopic: 'Sudoers Hardening',
    stageOrder: 3,
    difficulty: 'Advanced',
    category: 'Linux and Windows',
    challengeType: 'Find the vulnerability',
    title: 'Dangerous Wildcard & Editor Sudo Rule',
    description:
      'Review the `/etc/sudoers.d/support` entry below. Why does granting `NOPASSWD: /usr/bin/vim /var/log/app/*.log` allow a support operator to escalate to a full root shell?',
    learningObjective: 'Recognize interactive shell escapes in sudo-permitted editors and pagers.',
    estimatedMinutes: 11,
    artifact: `# /etc/sudoers.d/support
support ALL=(root) NOPASSWD: /usr/bin/vim /var/log/app/*.log`,
    options: [
      'Inside vim running as root, typing :!sh or :set shell=/bin/sh spawns an interactive root shell',
      'vim automatically encrypts /etc/shadow with AES',
      'Wildcards disable the Linux kernel firewall',
      'NOPASSWD forces SSH to allow root password logins',
    ],
    hints: [
      'Think about built-in features inside text editors like `vim`, `nano`, or `less`.',
      'Any process launched via `sudo` passes its elevated UID=0 down to child processes.',
      'Editors supporting `:!command` let users spawn `/bin/sh` directly as root.',
    ],
    acceptedAnswers: [
      'Inside vim running as root, typing :!sh or :set shell=/bin/sh spawns an interactive root shell',
      '0',
    ],
    solutionExplanation:
      'Even when restricted to a single log path, running `vim` under `sudo` lets a user execute `:!sh` to obtain a root shell. Use `sudoedit` (`rvim` or dedicated read-only log viewers) instead of raw `sudo vim`.',
    stepByStepSolution: [
      'Note `support` can launch `/usr/bin/vim` with `EUID=0` (root).',
      'Recognize `vim` supports interactive shell execution (`:!cmd`), passing root privileges to child shells.',
      'Replace `sudo vim` with `sudoedit` or centralized read-only log dashboards.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-os-04', 'cq-os-09'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-08',
    isPublished: true,
  },
  {
    id: 'cq-os-08',
    code: 'CQ-OS-008',
    topic: 'Linux and Windows',
    subtopic: 'Windows Services Security',
    stageOrder: 3,
    difficulty: 'Advanced',
    category: 'Linux and Windows',
    challengeType: 'Find the vulnerability',
    title: 'Unquoted Windows Service Path Exposure',
    description:
      'An automated baseline scanner alerts on a Windows service running as `LocalSystem`. Inspect the `sc qc` output below and select the exact vulnerability that lets low-privileged users intercept service startup if directory permissions are weak.',
    learningObjective: 'Identify unquoted service binary paths with spaces on Windows systems.',
    estimatedMinutes: 11,
    artifact: `SERVICE_NAME: TelemetryAgent
BINARY_PATH_NAME : C:\\Program Files\\Vendor Suite\\Agent Service\\agent.exe
SERVICE_START_NAME : LocalSystem`,
    options: [
      'Unquoted binary path containing spaces causes Windows to probe C:\\Program.exe and C:\\Program Files\\Vendor.exe first',
      'LocalSystem lacks permission to read C:\\Program Files',
      'Windows rejects paths longer than 20 characters',
      'Service names cannot use CamelCase letters',
    ],
    hints: [
      'Look closely at `BINARY_PATH_NAME`: are there quotation marks around the path?',
      'Notice the spaces in `Program Files`, `Vendor Suite`, and `Agent Service`.',
      'Without quotes, `CreateProcess` parses space-delimited segments sequentially.',
    ],
    acceptedAnswers: [
      'Unquoted binary path containing spaces causes Windows to probe C:\\Program.exe and C:\\Program Files\\Vendor.exe first',
      '0',
    ],
    solutionExplanation:
      'Because `BINARY_PATH_NAME` is unquoted and contains spaces, Windows searches `C:\\Program.exe`, `C:\\Program Files\\Vendor.exe`, etc. Always wrap service paths in double quotes (`"C:\\Program Files\\..."`) and lock down root/Program Files ACLs.',
    stepByStepSolution: [
      'Inspect `BINARY_PATH_NAME` for spaces without enclosing quotes.',
      'Trace Windows CreateProcess path resolution order across space boundaries.',
      'Remediate by enclosing the executable path in quotes in the service registry ImagePath.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-os-05', 'cq-os-10'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-09',
    isPublished: true,
  },
  {
    id: 'cq-os-09',
    code: 'CQ-OS-009',
    topic: 'Linux and Windows',
    subtopic: 'Linux Capabilities',
    stageOrder: 3,
    difficulty: 'Master',
    category: 'Linux and Windows',
    challengeType: 'Security configuration',
    title: 'Least-Privilege Packet Capture via Capabilities',
    description:
      'A non-root network collector needs permission to open raw sockets for packet sniffing without running the entire binary as root or setting SUID. Which exact Linux capability should be assigned via `setcap`?',
    learningObjective: 'Replace full root/SUID privileges with fine-grained POSIX Linux capabilities.',
    estimatedMinutes: 14,
    artifact: `$ getcap /usr/bin/tcpdump
/usr/bin/tcpdump = ???+ep`,
    inputPlaceholder: 'Enter capability name (e.g. CAP_NET_RAW)',
    hints: [
      'Linux splits root authority into discrete `CAP_*` capabilities.',
      'Opening AF_PACKET / raw network sockets requires `CAP_NET_RAW` (often paired with `CAP_NET_ADMIN`).',
      'Submit `CAP_NET_RAW`.',
    ],
    acceptedAnswers: ['CAP_NET_RAW', 'cap_net_raw', 'CAP_NET_RAW,CAP_NET_ADMIN'],
    solutionExplanation:
      '`CAP_NET_RAW` grants raw socket access for packet capture without conferring arbitrary filesystem override (`CAP_DAC_OVERRIDE`) or process trace (`CAP_SYS_PTRACE`) power.',
    stepByStepSolution: [
      'Reject `chmod u+s` (full root EUID) to adhere to least privilege.',
      'Look up Linux network socket capabilities in `capabilities(7)`.',
      'Apply `setcap cap_net_raw,cap_net_admin=eip /usr/bin/tcpdump` (core capture capability: `CAP_NET_RAW`).',
    ],
    xpReward: 250,
    isCtf: false,
    relatedIds: ['cq-os-06', 'cq-os-10'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-os-10',
    isPublished: true,
  },
  {
    id: 'cq-os-10',
    code: 'CQ-OS-010',
    topic: 'Linux and Windows',
    subtopic: 'Linux Terminal Simulation',
    stageOrder: 3,
    difficulty: 'Master',
    category: 'Linux and Windows',
    challengeType: 'Linux terminal simulation',
    title: 'Audit Cron Job & Script Chain in Terminal',
    description:
      'Use the terminal simulator to inspect scheduled tasks in `/etc/crontab`, trace the referenced backup script, and recover the misconfigured audit flag inside the writable helper directory.',
    learningObjective: 'Trace scheduled cron pipelines and file ownership chains during Linux security audits.',
    estimatedMinutes: 15,
    artifact: `Simulated Host: auditor@prod-worker:/home/auditor
Available commands: cat /etc/crontab, ls -la /opt/scripts, cat /opt/scripts/nightly.sh, cat /opt/scripts/hook.conf`,
    terminalSim: {
      hostname: 'auditor@prod-worker',
      cwd: '/home/auditor',
      commands: {
        'cat /etc/crontab': `SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin
15 2 * * * root /opt/scripts/nightly.sh`,
        'ls -la /opt/scripts': `total 16
drwxr-xr-x 2 root root 4096 Dec 15 03:00 .
-rwxr-xr-x 1 root root  140 Dec 15 03:00 nightly.sh
-rw-rw-rw- 1 root root   64 Dec 15 03:00 hook.conf`,
        'cat /opt/scripts/nightly.sh': `#!/bin/sh
source /opt/scripts/hook.conf
tar -czf /var/backups/app.tgz /srv/app`,
        'cat /opt/scripts/hook.conf': `# Audit check token: world-writable file sourced by root cron!
AUDIT_FLAG="CQ{cron_hook_hardened}"`,
      },
    },
    inputPlaceholder: 'CQ{...}',
    hints: [
      'Start by reading `/etc/crontab` to see what root executes automatically.',
      'Inspect `/opt/scripts` permissions with `ls -la /opt/scripts` and view `nightly.sh`.',
      'Read the world-writable `hook.conf` sourced by `nightly.sh` to extract the flag.',
    ],
    acceptedAnswers: ['CQ{cron_hook_hardened}'],
    solutionExplanation:
      '`/etc/crontab` runs `/opt/scripts/nightly.sh` as `root`, which sources world-writable (`-rw-rw-rw-`) `hook.conf`. Always restrict scripts and config files sourced by root cron jobs to `chmod 600` owned by root.',
    stepByStepSolution: [
      'Inspect `/etc/crontab` -> spots `/opt/scripts/nightly.sh` running as `root`.',
      'Check `ls -la /opt/scripts` -> spots `-rw-rw-rw-` on `hook.conf`.',
      'Read `hook.conf` via `cat /opt/scripts/hook.conf` to obtain `CQ{cron_hook_hardened}`.',
    ],
    xpReward: 250,
    isCtf: true,
    relatedIds: ['cq-os-07', 'cq-py-01'],
    relatedLessonId: 'les-3-os',
    nextPuzzleId: 'cq-py-01',
    isPublished: true,
  },
];
