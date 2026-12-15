import type { ServerPuzzleDefinition } from './types.ts';

export const CAT05_WEB_SECURITY: ServerPuzzleDefinition[] = [
  {
    id: 'cq-web-01',
    code: 'CQ-WEB-001',
    topic: 'Web Application Security',
    subtopic: 'HTTP Cookies & Session Flags',
    stageOrder: 5,
    difficulty: 'Beginner',
    category: 'Web Application Security',
    challengeType: 'Security configuration',
    title: 'Preventing JavaScript Access to Session Cookies',
    description:
      'A web application issues a session cookie without any security flags (`Set-Cookie: sid=9f2a...; Path=/`). Which exact cookie attribute prevents client-side scripts from reading `document.cookie` during an XSS incident?',
    learningObjective: 'Apply `HttpOnly`, `Secure`, and `SameSite` attributes to protect session identifiers.',
    estimatedMinutes: 5,
    artifact: `HTTP/1.1 200 OK
Set-Cookie: sid=9f2ab18c0e; Path=/; Secure; SameSite=Lax`,
    inputPlaceholder: 'Enter missing cookie attribute name',
    hints: [
      '`Secure` enforces HTTPS transport, and `SameSite` restricts cross-site requests.',
      'We need the attribute specifically designed to hide the cookie from JavaScript `document.cookie`.',
      'Add the `HttpOnly` flag.',
    ],
    acceptedAnswers: ['HttpOnly', 'httponly'],
    solutionExplanation:
      'Adding `HttpOnly` prevents browser JavaScript (`document.cookie`) from accessing the session cookie, mitigating session hijacking via cross-site scripting.',
    stepByStepSolution: [
      'Inspect the existing `Set-Cookie` header: `Secure` and `SameSite=Lax` are already present.',
      'Identify the missing defense against `document.cookie` reads.',
      'Append `; HttpOnly` to the cookie directive.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-web-02', 'cq-web-05'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-02',
    isPublished: true,
  },
  {
    id: 'cq-web-02',
    code: 'CQ-WEB-002',
    topic: 'Web Application Security',
    subtopic: 'HTTP Status & Headers',
    stageOrder: 5,
    difficulty: 'Beginner',
    category: 'Web Application Security',
    challengeType: 'Multiple choice',
    title: 'Clickjacking Defense via Response Headers',
    description:
      'An application embeds sensitive account-deletion buttons without framing restrictions, letting external sites overlay invisible `<iframe>` lures. Which Content Security Policy directive blocks framing from untrusted origins?',
    learningObjective: 'Mitigate UI redressing (clickjacking) using CSP `frame-ancestors`.',
    estimatedMinutes: 5,
    artifact: `Content-Security-Policy: default-src 'self'; ???`,
    options: [
      "frame-ancestors 'none' (or 'self')",
      "script-src 'unsafe-inline'",
      'Access-Control-Allow-Origin: *',
      'X-Powered-By: Express',
    ],
    hints: [
      'CORS (`Access-Control-Allow-Origin`) controls cross-origin reads, not `<iframe>` embedding.',
      'The modern CSP replacement for `X-Frame-Options: DENY` uses the word `ancestors`.',
      "Set `frame-ancestors 'none'` (or `'self'`).",
    ],
    acceptedAnswers: ["frame-ancestors 'none' (or 'self')", '0'],
    solutionExplanation:
      "`Content-Security-Policy: frame-ancestors 'none'` instructs modern browsers never to render the page inside `<frame>`, `<iframe>`, or `<object>` elements on external sites, neutralizing clickjacking.",
    stepByStepSolution: [
      'Recognize clickjacking relies on embedding the target page inside an `<iframe>`.',
      "Select `frame-ancestors 'none'` over legacy `X-Frame-Options` for modern CSP compliance.",
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-web-01', 'cq-web-03'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-03',
    isPublished: true,
  },
  {
    id: 'cq-web-03',
    code: 'CQ-WEB-003',
    topic: 'Web Application Security',
    subtopic: 'Cross-Site Request Forgery',
    stageOrder: 5,
    difficulty: 'Beginner',
    category: 'Web Application Security',
    challengeType: 'Multiple choice',
    title: 'Blocking Forged Cross-Site State Changes',
    description:
      'A signed-in user visits a third-party webpage that automatically submits a hidden `<form action="https://bank.example/transfer" method="POST">`. Which server-side control stops the browser-attached cookie from authorizing the forged transfer?',
    learningObjective: 'Implement anti-CSRF synchronizer tokens alongside `SameSite` cookies.',
    estimatedMinutes: 6,
    artifact: `<form action="https://portal.example/email/change" method="POST">
  <input type="hidden" name="email" value="attacker@evil.example" />
</form>`,
    options: [
      'Unpredictable per-session anti-CSRF token validated server-side + SameSite=Strict/Lax cookies',
      'Checking the User-Agent header for Chrome',
      'Switching the database from SQLite to PostgreSQL',
      'Minifying the HTML form tags',
    ],
    hints: [
      'Browsers automatically attach cookies on cross-site form POSTs unless restricted.',
      'A third-party site cannot read an unpredictable secret token bound to the victim’s session.',
      'Validate an unpredictable CSRF token on state-changing requests and enforce `SameSite`.',
    ],
    acceptedAnswers: [
      'Unpredictable per-session anti-CSRF token validated server-side + SameSite=Strict/Lax cookies',
      '0',
    ],
    solutionExplanation:
      'Anti-CSRF tokens prove the request originated from the authentic application UI rather than a forged third-party form. Pairing CSRF tokens with `SameSite=Lax` or `Strict` cookies creates layered protection.',
    stepByStepSolution: [
      'Understand why browsers auto-send cookies on cross-origin `<form>` POSTs.',
      'Bind a cryptographically random CSRF token to the user session.',
      'Verify the token in constant time before processing any state-changing POST/PUT/DELETE.',
    ],
    xpReward: 50,
    isCtf: false,
    relatedIds: ['cq-web-01', 'cq-web-04'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-04',
    isPublished: true,
  },
  {
    id: 'cq-web-04',
    code: 'CQ-WEB-004',
    topic: 'Web Application Security',
    subtopic: 'Cross-Site Scripting (XSS)',
    stageOrder: 5,
    difficulty: 'Intermediate',
    category: 'Web Application Security',
    challengeType: 'Find the vulnerability',
    title: 'DOM XSS Sink via Raw HTML Injection',
    description:
      'Inspect this React frontend widget rendering a user-provided search query. Identify the dangerous DOM sink and select the safe React alternative.',
    learningObjective: 'Eliminate DOM-based XSS sinks such as `dangerouslySetInnerHTML` and `innerHTML`.',
    estimatedMinutes: 8,
    artifact: `export function SearchBanner({ query }: { query: string }) {
  return (
    <div dangerouslySetInnerHTML={{ __html: "Results for: " + query }} />
  );
}`,
    options: [
      'dangerouslySetInnerHTML parses untrusted query as HTML; replace with standard JSX text interpolation <div>Results for: {query}</div>',
      'query should be converted to uppercase first',
      'Replace div with span inside dangerouslySetInnerHTML',
      'Wrap query in encodeURIComponent inside __html',
    ],
    hints: [
      'Look at the prop passed to the `<div>` element.',
      'React escapes text inside `{query}` automatically, whereas `dangerouslySetInnerHTML` bypasses escaping.',
      'Remove `dangerouslySetInnerHTML` and render `{query}` directly as JSX text.',
    ],
    acceptedAnswers: [
      'dangerouslySetInnerHTML parses untrusted query as HTML; replace with standard JSX text interpolation <div>Results for: {query}</div>',
      '0',
    ],
    solutionExplanation:
      'Passing untrusted strings into `dangerouslySetInnerHTML` (or `element.innerHTML`) lets `<img onerror=...>` execute JavaScript in the user’s browser. Standard React JSX `{query}` automatically escapes HTML metacharacters.',
    stepByStepSolution: [
      'Locate the raw HTML sink `dangerouslySetInnerHTML` concatenating `query`.',
      'Replace it with safe framework data binding: `<div>Results for: {query}</div>`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-web-02', 'cq-web-06'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-05',
    isPublished: true,
  },
  {
    id: 'cq-web-05',
    code: 'CQ-WEB-005',
    topic: 'Web Application Security',
    subtopic: 'SQL Injection Remediation',
    stageOrder: 5,
    difficulty: 'Intermediate',
    category: 'Web Application Security',
    challengeType: 'Python code analysis',
    title: 'Fixing Parameterized SQL Query Syntax in Python',
    description:
      'Review this Python SQLite lookup snippet. Why is Line 2 still vulnerable to SQL injection despite using `cursor.execute`, and how should Line 2 be written safely?',
    learningObjective: 'Distinguish unsafe formatted query strings from true driver-bound placeholders.',
    estimatedMinutes: 8,
    artifact: `def get_user_by_handle(cursor, handle: str):
    sql = f"SELECT id, role FROM users WHERE handle = '{handle}'"
    return cursor.execute(sql).fetchone()`,
    options: [
      "f-string interpolates handle before SQL parsing; use cursor.execute('SELECT id, role FROM users WHERE handle = ?', (handle,))",
      'Use string .format() instead of f-strings',
      'Wrap handle in double quotes inside the f-string',
      'Add LIMIT 1 to the end of the f-string',
    ],
    hints: [
      'Even though `cursor.execute` accepts a parameter tuple as its second argument, this code builds the SQL string beforehand with an f-string.',
      'Parameter placeholders (`?` in SQLite, `%s` in psycopg, `$1` in node-pg) separate SQL grammar from data values.',
      'Pass `(handle,)` as the second argument to `cursor.execute`.',
    ],
    acceptedAnswers: [
      "f-string interpolates handle before SQL parsing; use cursor.execute('SELECT id, role FROM users WHERE handle = ?', (handle,))",
      '0',
    ],
    solutionExplanation:
      'Using f-strings or `.format()` merges untrusted input directly into the SQL command text before the database parses it. Passing `\'SELECT id, role FROM users WHERE handle = ?\'` with `(handle,)` binds `handle` strictly as data.',
    stepByStepSolution: [
      'Spot `f"SELECT ... \'{handle}\'"` building an interpolated string.',
      'Replace `{handle}` with placeholder `?` and pass `(handle,)` to `cursor.execute(sql, (handle,))`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-web-04', 'cq-web-07'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-06',
    isPublished: true,
  },
  {
    id: 'cq-web-06',
    code: 'CQ-WEB-006',
    topic: 'Web Application Security',
    subtopic: 'Open Redirect & URL Validation',
    stageOrder: 5,
    difficulty: 'Intermediate',
    category: 'Web Application Security',
    challengeType: 'Find the vulnerability',
    title: 'Preventing Open Redirect After Login',
    description:
      'After authentication, `/login?next=/dashboard` redirects via `res.redirect(req.query.next)`. Why does checking `next.startsWith("/")` STILL fail to stop redirection to `https://evil.example` in browsers?',
    learningObjective: 'Recognize protocol-relative URL bypasses (`//evil.example`) and enforce strict origin allowlists.',
    estimatedMinutes: 9,
    artifact: `app.post('/login', (req, res) => {
  const nextUrl = String(req.body.next || '/dashboard');
  if (nextUrl.startsWith('/')) {
    return res.redirect(nextUrl);
  }
  return res.redirect('/dashboard');
});`,
    inputPlaceholder: 'Enter URL prefix payload that bypasses startsWith("/")',
    hints: [
      'A string starting with two slashes still passes `.startsWith("/")`.',
      'Browsers treat `//evil.example` as a protocol-relative URL pointing to external host `evil.example`.',
      'Submit `//evil.example` (or check `nextUrl.startsWith("//")`).',
    ],
    acceptedAnswers: ['//evil.example', '//', '//attacker.com', '//example.com'],
    solutionExplanation:
      'Protocol-relative URLs like `//evil.example` (or `/\\evil.example`) start with `/` yet redirect browsers to an external domain. Validate redirects against a strict relative-path allowlist or parse with `new URL(next, APP_ORIGIN)` and verify `parsed.origin === APP_ORIGIN`.',
    stepByStepSolution: [
      'Evaluate `nextUrl = "//evil.example"`: `nextUrl.startsWith("/")` returns `true`.',
      'Browsers resolve `Location: //evil.example` to `https://evil.example`.',
      'Fix by parsing with `new URL` against your fixed origin and asserting `url.origin === EXPECTED_ORIGIN`.',
    ],
    xpReward: 100,
    isCtf: false,
    relatedIds: ['cq-web-03', 'cq-web-08'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-07',
    isPublished: true,
  },
  {
    id: 'cq-web-07',
    code: 'CQ-WEB-007',
    topic: 'Web Application Security',
    subtopic: 'Server-Side Request Forgery',
    stageOrder: 5,
    difficulty: 'Advanced',
    category: 'Web Application Security',
    challengeType: 'Find the vulnerability',
    title: 'Cloud Metadata SSRF via Webhook Tester',
    description:
      'A SaaS integration page accepts a webhook URL and runs `fetch(userUrl)` on the backend server inside AWS. An attacker submits `http://169.254.169.254/latest/meta-data/iam/security-credentials/`. Which defense architecture prevents SSRF completely?',
    learningObjective: 'Mitigate SSRF against cloud instance metadata and internal VPC endpoints.',
    estimatedMinutes: 11,
    artifact: `POST /api/webhooks/test
{ "callbackUrl": "http://169.254.169.254/latest/meta-data/iam/security-credentials/" }`,
    options: [
      'Enforce IMDSv2 (session token requirement), resolve DNS before connecting, block private/link-local CIDRs (169.254.0.0/16, 10.0.0.0/8, 127.0.0.0/8), and disable HTTP redirects',
      'Filter the substring "169.254" with string.replace()',
      'Require the user to submit an HTTPS certificate manually',
      'Return only HTTP status code 200 without response body',
    ],
    hints: [
      'Blocking `"169.254"` as text is trivially bypassed using decimal IP, IPv6-mapped IPv4, or DNS pointing to `169.254.169.254`.',
      'Cloud platforms also offer IMDSv2 requiring `PUT` with a custom header (`X-aws-ec2-metadata-token-ttl-seconds`).',
      'Combine IMDSv2, resolved IP CIDR blocking, and redirect suppression.',
    ],
    acceptedAnswers: [
      'Enforce IMDSv2 (session token requirement), resolve DNS before connecting, block private/link-local CIDRs (169.254.0.0/16, 10.0.0.0/8, 127.0.0.0/8), and disable HTTP redirects',
      '0',
    ],
    solutionExplanation:
      'Simple string blocklists fail against alternate IP encodings (`0xa9fea9fe`) or DNS rebinding. Robust SSRF defense validates resolved IP ranges after DNS lookup, disables automatic redirects, uses an outbound proxy/egress allowlist, and enforces AWS IMDSv2.',
    stepByStepSolution: [
      'Identify `169.254.169.254` as the link-local cloud instance metadata endpoint.',
      'Reject naive string filtering due to decimal/hex IP aliases and DNS rebinding.',
      'Enforce IMDSv2 plus post-resolution IP CIDR checks and redirect blocking.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-web-06', 'cq-web-09'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-08',
    isPublished: true,
  },
  {
    id: 'cq-web-08',
    code: 'CQ-WEB-008',
    topic: 'Web Application Security',
    subtopic: 'JWT Verification Security',
    stageOrder: 5,
    difficulty: 'Advanced',
    category: 'Web Application Security',
    challengeType: 'Code analysis',
    title: 'JWT Algorithm Confusion & alg:none Audit',
    description:
      'Review this Node.js JWT middleware. Notice it calls `jwt.decode(token)` instead of `jwt.verify(token, secret, { algorithms: ["HS256"] })`. What critical security flaw does `jwt.decode` introduce?',
    learningObjective: 'Enforce cryptographic JWT signature verification and explicit algorithm pinning.',
    estimatedMinutes: 10,
    artifact: `function authenticateJwt(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  const claims = jwt.decode(token); // Missing signature check!
  req.user = claims;
  next();
}`,
    options: [
      'jwt.decode parses Base64 payload claims without verifying any cryptographic signature, letting anyone forge role="admin"',
      'jwt.decode expires tokens after 5 seconds',
      'jwt.decode encrypts the Authorization header with RSA',
      'jwt.decode requires an external Redis lookup',
    ],
    hints: [
      'JWTs consist of three Base64Url segments: `header.payload.signature`.',
      'Anyone can Base64-encode `{"sub":"1","role":"admin"}` into the payload segment.',
      '`jwt.decode` never checks the cryptographic signature against the server signing key.',
    ],
    acceptedAnswers: [
      'jwt.decode parses Base64 payload claims without verifying any cryptographic signature, letting anyone forge role="admin"',
      '0',
    ],
    solutionExplanation:
      '`jwt.decode` only Base64-decodes the token without verifying integrity or authenticity. Always invoke `jwt.verify(token, key, { algorithms: ["HS256"] })` (or asymmetric `RS256`/`EdDSA` with pinned `algorithms`) so forged claims and `alg: none` tokens are rejected.',
    stepByStepSolution: [
      'Spot `jwt.decode(token)` trusting decoded claims directly.',
      'Replace with `jwt.verify(token, SECRET, { algorithms: ["HS256"] })`.',
      'Pin allowed `algorithms` explicitly to block `alg: none` and RSA/HMAC key-confusion tricks.',
    ],
    xpReward: 150,
    isCtf: false,
    relatedIds: ['cq-web-05', 'cq-web-10'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-09',
    isPublished: true,
  },
  {
    id: 'cq-web-09',
    code: 'CQ-WEB-009',
    topic: 'Web Application Security',
    subtopic: 'CORS Misconfiguration',
    stageOrder: 5,
    difficulty: 'Master',
    category: 'Web Application Security',
    challengeType: 'Security configuration',
    title: 'Dangerous Dynamic CORS Origin Reflection Audit',
    description:
      'An API server reflects `req.headers.origin` directly into `Access-Control-Allow-Origin` while also setting `Access-Control-Allow-Credentials: true`. Why does this compromise user accounts even when an HTTPS session cookie is marked `HttpOnly`?',
    learningObjective: 'Identify high-severity CORS origin reflection combined with credentialed requests.',
    estimatedMinutes: 14,
    artifact: `app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  next();
});`,
    options: [
      'Any malicious site can make authenticated credentialed fetch() calls from a victim browser and read sensitive JSON responses across origins',
      'Reflecting Origin disables TLS encryption on port 443',
      'HttpOnly cookies are automatically deleted by the browser',
      'CORS headers expose the backend database password in HTTP OPTIONS',
    ],
    hints: [
      'Wait: `HttpOnly` stops JavaScript on the *same* origin from reading `document.cookie`, NOT the browser from sending the cookie in `fetch(..., { credentials: "include" })`.',
      'When `Allow-Origin` echoes `https://evil.example` alongside `Allow-Credentials: true`, SOP allows `evil.example` JavaScript to read the response body.',
      'Replace arbitrary reflection with an exact allowlist check (`ALLOWED_ORIGINS.includes(origin)`).',
    ],
    acceptedAnswers: [
      'Any malicious site can make authenticated credentialed fetch() calls from a victim browser and read sensitive JSON responses across origins',
      '0',
    ],
    solutionExplanation:
      'Reflecting untrusted `Origin` headers with `Access-Control-Allow-Credentials: true` effectively disables the Same-Origin Policy for reading API responses. Always validate `req.headers.origin` against a strict allowlist of trusted exact origins.',
    stepByStepSolution: [
      'Recognize `Access-Control-Allow-Origin: req.headers.origin` trusts every domain.',
      'Combine with `Access-Control-Allow-Credentials: true` -> external sites can invoke authenticated `fetch` with `credentials: "include"` and read private user data.',
      'Enforce an explicit exact-match origin allowlist before setting CORS headers.',
    ],
    xpReward: 250,
    isCtf: false,
    relatedIds: ['cq-web-07', 'cq-web-10'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-web-10',
    isPublished: true,
  },
  {
    id: 'cq-web-10',
    code: 'CQ-WEB-010',
    topic: 'Web Application Security',
    subtopic: 'JWT Payload Forensics',
    stageOrder: 5,
    difficulty: 'Master',
    category: 'Web Application Security',
    challengeType: 'CTF flag submission',
    title: 'Inspecting Leaked Staging JWT Claims for Flag',
    description:
      'During an authorized code audit of a staging SPA, you find a hardcoded sample JWT token in a debug log. Base64Url-decode the middle payload segment of the JWT below to extract the `flag` claim.',
    learningObjective: 'Understand that standard signed JWT payloads (JWS) are Base64Url-encoded, NOT encrypted.',
    estimatedMinutes: 14,
    artifact: `Debug JWT:
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzdGFnaW5nX3Rlc3QiLCJmbGFnIjoiQ1lCRVJRVUVTVHtqd3RfaXNfbm90X2VuY3J5cHRlZH0ifQ.dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk`,
    inputPlaceholder: 'CYBERQUEST{...}',
    hints: [
      'A JWT has 3 dot-separated parts: `header.payload.signature`.',
      'Focus solely on the middle payload segment: `eyJzdWIiOiJzdGFnaW5nX3Rlc3QiLCJmbGFnIjoiQ1lCRVJRVUVTVHtqd3RfaXNfbm90X2VuY3J5cHRlZH0ifQ`.',
      'Base64-decoding the payload JSON reveals `"flag":"CYBERQUEST{...}"`.',
    ],
    acceptedAnswers: ['CYBERQUEST{jwt_is_not_encrypted}'],
    solutionExplanation:
      'Standard JWS JWTs use Base64Url encoding for header and payload claims—anyone holding the token can read every claim inside it. Never place secrets, PII, or unencrypted flags inside JWT payloads; use JWE or opaque server-side tokens instead.',
    stepByStepSolution: [
      'Split the JWT at `.` and extract the middle payload string.',
      'Base64Url-decode it into JSON: `{"sub":"staging_test","flag":"CYBERQUEST{jwt_is_not_encrypted}"}`.',
      'Submit `CYBERQUEST{jwt_is_not_encrypted}`.',
    ],
    xpReward: 250,
    isCtf: true,
    relatedIds: ['cq-web-08', 'cq-eh-01'],
    relatedLessonId: 'les-5-web',
    nextPuzzleId: 'cq-eh-01',
    isPublished: true,
  },
];
