import type { ServerPuzzleDefinition } from './types.ts';

export const CAT02_NETWORKING: ServerPuzzleDefinition[] = [
  {
    id: 'cq-net-01',
    code: 'CQ-NET-001',
    topic: 'Networking',
    subtopic: 'Ports & Protocols',
    stageOrder: 2,
    difficulty: 'Beginner',
    category: 'Networking',
    challengeType: 'Multiple choice',
    title: 'Encrypted Web & SSH Port Mapping',
    description:
      'A firewall administrator is reviewing an ingress allowlist for a public bastion and web gateway. Which pair of well-known TCP ports corresponds to SSH and HTTPS?',
    learningObjective: 'Identify standard TCP port numbers for administrative and encrypted web protocols.',
    estimatedMinutes: 5,
    artifact: `Firewall Rule Draft:
ALLOW TCP ANY -> DMZ_WEB   PORT [?]  (TLS Web Traffic)
ALLOW TCP CORP_VPN -> BASTION PORT [?] (Encrypted Admin Shell)`,
    options: ['22 (SSH) and 443 (HTTPS)', '23 (SSH) and 80 (HTTPS)', '21 (SSH) and 8443 (HTTPS)', '3389 (SSH) and 445 (HTTPS)'],
    hints: [
      'Port 80 is plaintext HTTP, whereas TLS-wrapped HTTPS uses a port in the 400s.',
      'Telnet uses port 23; SSH replaced Telnet on the immediately preceding port.',
      'SSH runs on TCP/22 and HTTPS runs on TCP/443.',
    ],
    acceptedAnswers: ['22 (SSH) and 443 (HTTPS)', '0'],
    solutionExplanation:
      'SSH defaults to TCP port 22 and HTTPS (HTTP over TLS) defaults to TCP port 443. Always distinguish encrypted ports (22, 443) from legacy plaintext ports (21, 23, 80).',
    stepByStepSolution: [
      'Match TLS web traffic (HTTPS) to TCP port 443.',
      'Match Secure Shell (SSH) administration to TCP port 22.',
      'Verify port 23 (Telnet), 21 (FTP), and 3389 (RDP) belong to other services.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-net-02', 'cq-net-06'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-02',
    isPublished: true,
  },
  {
    id: 'cq-net-02',
    code: 'CQ-NET-002',
    topic: 'Networking',
    subtopic: 'IPv4 Subnetting',
    stageOrder: 2,
    difficulty: 'Beginner',
    category: 'Networking',
    challengeType: 'Fill in the blank',
    title: 'CIDR /27 Usable Host Capacity',
    description:
      'Your security team is segmenting an isolated lab VLAN with the IPv4 block `10.20.40.0/27`. How many usable host IPv4 addresses can be assigned to endpoints in this subnet?',
    learningObjective: 'Compute usable IPv4 host addresses from CIDR prefix notation.',
    estimatedMinutes: 6,
    artifact: `Subnet Block: 10.20.40.0/27
IPv4 Total Bits: 32
Network Prefix Bits: 27`,
    inputPlaceholder: 'Enter usable host count (integer)',
    hints: [
      'Subtract the prefix length from 32 to find the host bits: 32 - 27 = 5.',
      'Total addresses in the block equals 2^5 = 32.',
      'Subtract 2 reserved addresses (network ID and broadcast address).',
    ],
    acceptedAnswers: ['30'],
    solutionExplanation:
      'A `/27` network allocates 5 host bits (`2^5 = 32` total addresses). Reserving the first address (`.0` network) and last address (`.31` broadcast) leaves **30** usable host addresses (`.1` through `.30`).',
    stepByStepSolution: [
      'Calculate remaining host bits: `32 - 27 = 5`.',
      'Compute total IP block size: `2^5 = 32`.',
      'Subtract network and broadcast addresses: `32 - 2 = 30`.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-net-01', 'cq-net-03'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-03',
    isPublished: true,
  },
  {
    id: 'cq-net-03',
    code: 'CQ-NET-003',
    topic: 'Networking',
    subtopic: 'DHCP & Layer 2/3 Onboarding',
    stageOrder: 2,
    difficulty: 'Beginner',
    category: 'Networking',
    challengeType: 'Multiple choice',
    title: 'DHCP Lease Negotiation Sequence',
    description:
      'A workstation joins an enterprise VLAN and requests an IPv4 configuration automatically. Which four-step packet exchange completes DHCP address assignment?',
    learningObjective: 'Trace the DHCP DORA protocol sequence across UDP ports 67 and 68.',
    estimatedMinutes: 5,
    artifact: `Client (0.0.0.0:68) -> Broadcast (255.255.255.255:67) : Step 1
Server (10.0.0.2:67) -> Client                            : Step 2
Client -> Broadcast                                       : Step 3
Server -> Client                                          : Step 4`,
    options: [
      'Discover -> Offer -> Request -> Acknowledge',
      'SYN -> SYN-ACK -> ACK -> FIN',
      'Hello -> Certificate -> KeyExchange -> Finished',
      'Query -> RecursiveLookup -> Answer -> Cache',
    ],
    hints: [
      'Remember the acronym DORA for DHCP.',
      'The client broadcasts first to discover servers, then receives an IP offer.',
      'The client formally requests the offered IP before the server acknowledges the lease.',
    ],
    acceptedAnswers: ['Discover -> Offer -> Request -> Acknowledge', '0'],
    solutionExplanation:
      'DHCP follows the DORA lifecycle: Discover, Offer, Request, Acknowledge. Understanding this flow helps defenders spot rogue DHCP servers offering malicious default gateways or DNS servers.',
    stepByStepSolution: [
      'Step 1: Client sends DHCP Discover broadcast.',
      'Step 2: DHCP server replies with DHCP Offer.',
      'Step 3: Client accepts by broadcasting DHCP Request.',
      'Step 4: Server commits the lease with DHCP Acknowledge (ACK).',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-net-02', 'cq-net-04'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-04',
    isPublished: true,
  },
  {
    id: 'cq-net-04',
    code: 'CQ-NET-004',
    topic: 'Networking',
    subtopic: 'Layer 2 Traffic Inspection',
    stageOrder: 2,
    difficulty: 'Intermediate',
    category: 'Networking',
    challengeType: 'Networking and packet analysis',
    title: 'Detecting Rogue ARP Gateway Impersonation',
    description:
      'Inspect the Wireshark ARP capture from an internal office switch segment. Identify the rogue MAC address attempting to intercept traffic meant for the default gateway `10.10.0.1`.',
    learningObjective: 'Detect gratuitous ARP spoofing anomalies on local Ethernet broadcast domains.',
    estimatedMinutes: 9,
    artifact: `No.  Time     Source             Protocol Info
101  0.0012   00:1a:2b:3c:4d:01  ARP      10.10.0.1 is at 00:1a:2b:3c:4d:01 (Gateway Port Gi0/1)
102  0.4120   de:ad:be:ef:99:11  ARP      10.10.0.1 is at de:ad:be:ef:99:11 (Gratuitous Reply)
103  0.4125   de:ad:be:ef:99:11  ARP      10.10.0.1 is at de:ad:be:ef:99:11 (Gratuitous Reply)`,
    inputPlaceholder: 'Enter rogue MAC address (xx:xx:xx:xx:xx:xx)',
    hints: [
      'Compare the hardware MAC addresses claiming ownership of IP `10.10.0.1`.',
      'Packet 101 originates from the legitimate Gateway Port Gi0/1.',
      'Packets 102 and 103 broadcast unsolicited ARP replies from a different MAC address.',
    ],
    acceptedAnswers: ['de:ad:be:ef:99:11'],
    solutionExplanation:
      'MAC `de:ad:be:ef:99:11` sends repeated unsolicited ARP replies claiming `10.10.0.1`, attempting a Layer 2 man-in-the-middle interception. Dynamic ARP Inspection (DAI) paired with DHCP snooping prevents this on managed switches.',
    stepByStepSolution: [
      'Note the authorized gateway MAC on port Gi0/1 is `00:1a:2b:3c:4d:01`.',
      'Observe conflicting gratuitous ARP claims for `10.10.0.1` from `de:ad:be:ef:99:11`.',
      'Flag `de:ad:be:ef:99:11` for switch port isolation and enable Dynamic ARP Inspection.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-net-03', 'cq-net-05'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-05',
    isPublished: true,
  },
  {
    id: 'cq-net-05',
    code: 'CQ-NET-005',
    topic: 'Networking',
    subtopic: 'DNS Telemetry',
    stageOrder: 2,
    difficulty: 'Intermediate',
    category: 'Networking',
    challengeType: 'Log file investigation',
    title: 'Spotting High-Entropy DNS Exfiltration',
    description:
      'Review the recursive DNS resolver query log below. Which domain root exhibits classic automated DNS tunneling / data exfiltration behavior?',
    learningObjective: 'Identify DNS tunneling through subdomain length, randomness, and query cadence.',
    estimatedMinutes: 8,
    artifact: `08:11:02.104 client=10.4.2.19 qtype=A    qname=api.github.com
08:11:02.311 client=10.4.2.19 qtype=AAAA qname=cdn.cloudflare.net
08:11:02.450 client=10.4.2.19 qtype=TXT  qname=7a6f3e91c4b208f1d829a1.sync.telemetry-hub.example
08:11:02.502 client=10.4.2.19 qtype=TXT  qname=9f11bc0482ae7731cc90e4.sync.telemetry-hub.example`,
    inputPlaceholder: 'Enter suspicious root domain (e.g. example.com)',
    hints: [
      'Legitimate lookups target predictable subdomains like `api.` or `cdn.`.',
      'Look for long hexadecimal-encoded labels queried repeatedly via `TXT` records.',
      'Extract the parent domain `telemetry-hub.example`.',
    ],
    acceptedAnswers: ['telemetry-hub.example', 'sync.telemetry-hub.example'],
    solutionExplanation:
      'Repeated `TXT` queries carrying long hex-encoded subdomains to `telemetry-hub.example` indicate covert DNS tunneling. Restrict outbound DNS solely to internal resolvers and alert on high-entropy subdomain labels.',
    stepByStepSolution: [
      'Inspect query types (`TXT`) and subdomain structure.',
      'Spot fixed-length hex strings (`7a6f3e91c4b208f1d829a1...`) firing milliseconds apart.',
      'Isolate the destination domain `telemetry-hub.example` and host `10.4.2.19`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-net-04', 'cq-net-07'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-06',
    isPublished: true,
  },
  {
    id: 'cq-net-06',
    code: 'CQ-NET-006',
    topic: 'Networking',
    subtopic: 'Firewall Architecture',
    stageOrder: 2,
    difficulty: 'Intermediate',
    category: 'Networking',
    challengeType: 'Security configuration',
    title: 'Zero-Trust DMZ Egress Rule Hardening',
    description:
      'A web server in the DMZ (`172.16.10.20`) should ONLY serve inbound HTTPS to clients and initiate outbound PostgreSQL queries to the internal DB tier (`10.50.0.12:5432`). Which egress rule prevents unauthorized outbound connections from the DMZ host?',
    learningObjective: 'Design least-privilege stateful egress firewall rules for segmented server tiers.',
    estimatedMinutes: 9,
    artifact: `Current DMZ Egress Policy:
RULE 10: ALLOW TCP 172.16.10.20 -> ANY PORT ANY   [INSECURE]`,
    options: [
      'Replace with ALLOW TCP 172.16.10.20 -> 10.50.0.12:5432 followed by explicit DENY ANY ANY',
      'Allow UDP port 53 and TCP port 4444 to ANY external IP',
      'Keep ALLOW ANY on egress because inbound port 443 is already filtered',
      'Disable stateful connection tracking on the firewall',
    ],
    hints: [
      'Least-privilege firewall rules allow only explicitly required destinations and ports.',
      'A default-deny rule at the bottom ensures unexpected outbound traffic is dropped.',
      'Scope egress strictly to `10.50.0.12` on TCP `5432` and deny everything else.',
    ],
    acceptedAnswers: [
      'Replace with ALLOW TCP 172.16.10.20 -> 10.50.0.12:5432 followed by explicit DENY ANY ANY',
      '0',
    ],
    solutionExplanation:
      'Permitting `ANY -> ANY` egress lets a compromised DMZ server reach external hosts or scan internal subnets. Tightening egress to `10.50.0.12:5432` plus `DENY ANY ANY` enforces defense-in-depth.',
    stepByStepSolution: [
      'Identify the sole legitimate outbound dependency: `10.50.0.12` on PostgreSQL port `5432`.',
      'Replace the overly broad `ANY` egress rule with a targeted allow rule.',
      'Append an explicit `DENY ANY ANY` catch-all with logging enabled.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-net-01', 'cq-net-08'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-07',
    isPublished: true,
  },
  {
    id: 'cq-net-07',
    code: 'CQ-NET-007',
    topic: 'Networking',
    subtopic: 'Wireshark Display Filters',
    stageOrder: 2,
    difficulty: 'Advanced',
    category: 'Networking',
    challengeType: 'Networking and packet analysis',
    title: 'Cleartext HTTP Basic Auth Credential Leak',
    description:
      'You open a packet capture containing unencrypted internal portal traffic and find a captured HTTP request carrying an `Authorization: Basic` header. Decode the Base64 token `ZGV2b3BzOlRlbXBBdWRpdDIwMjY=` to determine the exposed password.',
    learningObjective: 'Understand why HTTP Basic authentication without TLS exposes Base64-encoded credentials.',
    estimatedMinutes: 12,
    artifact: `GET /internal/metrics HTTP/1.1
Host: intranet.cyberquest.local
Authorization: Basic ZGV2b3BzOlRlbXBBdWRpdDIwMjY=`,
    inputPlaceholder: 'Enter the exposed password only',
    hints: [
      'HTTP Basic authentication formats credentials as `username:password` encoded in Base64.',
      'Base64 decoding `ZGV2b3Bz` gives the username `devops`.',
      'Decode the full string `ZGV2b3BzOlRlbXBBdWRpdDIwMjY=` and submit only the part after `:`.',
    ],
    acceptedAnswers: ['TempAudit2026'],
    solutionExplanation:
      'Base64 is encoding, not encryption. Decoding `ZGV2b3BzOlRlbXBBdWRpdDIwMjY=` produces `devops:TempAudit2026`, exposing the password `TempAudit2026` to anyone sniffing the wire. Enforce HTTPS/TLS 1.3 everywhere.',
    stepByStepSolution: [
      'Extract the Base64 token after `Authorization: Basic `.',
      'Decode `ZGV2b3BzOlRlbXBBdWRpdDIwMjY=` to `devops:TempAudit2026`.',
      'Return the password portion after the colon: `TempAudit2026`.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-net-05', 'cq-net-10'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-08',
    isPublished: true,
  },
  {
    id: 'cq-net-08',
    code: 'CQ-NET-008',
    topic: 'Networking',
    subtopic: 'Protocol Amplification Risks',
    stageOrder: 2,
    difficulty: 'Advanced',
    category: 'Networking',
    challengeType: 'Find the vulnerability',
    title: 'Open UDP DNS Resolver Amplification Audit',
    description:
      'A perimeter scan flags a corporate recursive DNS server answering `ANY` queries from external internet IPs over UDP. Why does this misconfiguration pose a severe DDoS reflection risk?',
    learningObjective: 'Analyze stateless UDP amplification mechanics and source-IP spoofing.',
    estimatedMinutes: 10,
    artifact: `Probe Request (64 bytes):
SRC=198.51.100.77 (Spoofed Victim IP) -> DST=203.0.113.5:53 [UDP DNS ANY example.org]
Server Response (3,840 bytes -> 60x Amplification):
SRC=203.0.113.5:53 -> DST=198.51.100.77`,
    options: [
      'Stateless UDP lets attackers spoof the victim source IP while receiving a 60x larger DNS response',
      'UDP automatically opens an interactive SSH session on the victim',
      'DNS port 53 bypasses TLS certificate expiration dates',
      'Recursion enables ARP spoofing across the public internet',
    ],
    hints: [
      'Notice the request is 64 bytes while the response is 3,840 bytes.',
      'Because UDP has no 3-way handshake, the server does not verify the sender’s source IP.',
      'Disable open recursion for external IPs and enforce BCP 38 egress filtering.',
    ],
    acceptedAnswers: [
      'Stateless UDP lets attackers spoof the victim source IP while receiving a 60x larger DNS response',
      '0',
    ],
    solutionExplanation:
      'Open recursive UDP resolvers amplify small spoofed requests into massive responses directed at a victim IP. Restrict recursion strictly to internal subnets (`allow-recursion`) and apply rate-limiting (RRL).',
    stepByStepSolution: [
      'Identify the 60x byte asymmetry between query and `ANY` response.',
      'Recognize UDP lacks handshake verification of the source IP.',
      'Remediate by disabling external recursion on public-facing DNS servers.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-net-06', 'cq-net-09'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-09',
    isPublished: true,
  },
  {
    id: 'cq-net-09',
    code: 'CQ-NET-009',
    topic: 'Networking',
    subtopic: 'IPv6 & Layer 2 Defense',
    stageOrder: 2,
    difficulty: 'Master',
    category: 'Networking',
    challengeType: 'Security configuration',
    title: 'Mitigating Rogue IPv6 SLAAC Router Advertisements',
    description:
      'An organization runs an IPv4-only office LAN, yet Windows endpoints still have IPv6 enabled by default. An untrusted workstation sends forged ICMPv6 Router Advertisements (Type 134) assigning itself as the IPv6 DNS and default gateway. Which switch-level security feature blocks unauthorized RA packets?',
    learningObjective: 'Protect dual-stack local networks against rogue IPv6 SLAAC router advertisements.',
    estimatedMinutes: 14,
    artifact: `ICMPv6 Type 134 (Router Advertisement) observed on Access Port Gi1/0/18:
Prefix: fd00:dead:beef::/64
RDNSS (Rogue DNS): fd00:dead:beef::1`,
    options: [
      'IPv6 RA Guard (dropping ICMPv6 Router Advertisements on untrusted access switch ports)',
      'PortFast without BPDU Guard',
      'Disabling IPv4 ARP replies on the core router',
      'Opening UDP port 5355 (LLMNR) on all host firewalls',
    ],
    hints: [
      'Access switch ports connected to end-user PCs should never emit Router Advertisement frames.',
      'Similar to DHCP Snooping for IPv4, managed switches have a specific IPv6 First-Hop Security control.',
      'Enable **IPv6 RA Guard** on all user-facing access ports.',
    ],
    acceptedAnswers: [
      'IPv6 RA Guard (dropping ICMPv6 Router Advertisements on untrusted access switch ports)',
      '0',
    ],
    solutionExplanation:
      'Even on IPv4 networks, OS dual-stack behavior honors SLAAC Router Advertisements unless mitigated. Switch **IPv6 RA Guard** inspects ICMPv6 Type 134 frames and drops them on untrusted access ports.',
    stepByStepSolution: [
      'Recognize ICMPv6 Type 134 as a Router Advertisement carrying prefix and RDNSS DNS settings.',
      'Note that end-user ports must never act as IPv6 routers.',
      'Deploy IPv6 RA Guard (and disable unused IPv6 interfaces via endpoint GPO) to neutralize rogue RA injection.',
    ],
    xpReward: 250,
    isCtf: false,
    relatedIds: ['cq-net-04', 'cq-net-10'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-net-10',
    isPublished: true,
  },
  {
    id: 'cq-net-10',
    code: 'CQ-NET-010',
    topic: 'Networking',
    subtopic: 'TCP Stream Reassembly',
    stageOrder: 2,
    difficulty: 'Master',
    category: 'Networking',
    challengeType: 'CTF flag submission',
    title: 'Out-of-Order TCP Sequence Reassembly',
    description:
      'A network tap captured three fragmented TCP segments arriving out of order on stream #42. Order the segments by their TCP `Seq` numbers and decode the concatenated hexadecimal ASCII payload to extract the flag.',
    learningObjective: 'Reassemble out-of-order TCP segments using sequence numbers and decode raw payload bytes.',
    estimatedMinutes: 15,
    artifact: `Packet A: TCP Seq=1019 Len=9  Data=73 73 65 6d 62 6c 65 64 7d
Packet B: TCP Seq=1001 Len=9  Data=43 59 42 45 52 51 55 45 53
Packet C: TCP Seq=1010 Len=9  Data=54 7b 70 6b 74 5f 72 65 61`,
    inputPlaceholder: 'CYBERQUEST{...}',
    hints: [
      'Sort the three packets in ascending order of `Seq`: Seq=1001, then Seq=1010, then Seq=1019.',
      'Packet B (`Seq=1001`) decodes to `CYBERQUES`, Packet C (`Seq=1010`) starts with `T{pkt_rea...`.',
      'Concatenate B + C + A hex bytes and convert all 27 bytes from hex to ASCII.',
    ],
    acceptedAnswers: ['CYBERQUEST{pkt_reassembled}'],
    solutionExplanation:
      'Sorting by TCP sequence number (`1001 -> 1010 -> 1019`) orders the segments as `B -> C -> A`. Converting the full 27-byte ASCII stream yields `CYBERQUEST{pkt_reassembled}`.',
    stepByStepSolution: [
      'Order packets by TCP Seq: Packet B (1001), Packet C (1010), Packet A (1019).',
      'Concatenate hex: `435942455251554553` + `547b706b745f726561` + `7373656d626c65647d`.',
      'Convert each hex pair to ASCII: `CYBERQUEST{pkt_reassembled}`.',
    ],
    xpReward: 250,
    isCtf: true,
    isWeekly: true,
    isTimed: true,
    relatedIds: ['cq-net-07', 'cq-os-01'],
    relatedLessonId: 'les-2-net',
    nextPuzzleId: 'cq-os-01',
    isPublished: true,
  },
];
