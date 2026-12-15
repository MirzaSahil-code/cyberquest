import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Code2,
  FileSearch,
  FileText,
  FolderOpen,
  Lock,
  Network,
  RotateCcw,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import { CodeHighlighter } from '../components/VisualWidgets';
import { apiRequest } from '../lib/api';
import type { AppPage, UserProfile } from '../types/cyberquest';

interface PracticalLabsPageProps {
  user: UserProfile | null;
  onUserUpdated: (user: UserProfile) => void;
  onNavigate: (page: AppPage) => void;
}

type LabTab = 'terminal' | 'packets' | 'web-sqli' | 'crypto-py' | 'forensics';

const VIRTUAL_FILES: Record<string, string> = {
  '/home/analyst/README.txt':
    'Authorized Lab Environment Notice:\nInspect /opt/app-staging and /var/log/auth.log to uncover exposed staging secrets.',
  '/opt/app-staging/.env.bak':
    'APP_ENV=staging\nDB_HOST=10.10.10.50\nLEGACY_AUDIT_FLAG=CYBERQUEST{env_secret_audit_402}\n',
  '/var/log/auth.log':
    'Dec 15 04:11:02 lab-host sshd[2104]: Failed password for admin from 198.51.100.77 port 51200 ssh2\nDec 15 04:11:08 lab-host sshd[2109]: Accepted publickey for analyst from 10.10.10.5 port 54012 ssh2',
};

const CAPTURED_FRAMES = [
  { id: 1, time: '00:00.012', src: '10.10.10.15', dst: '10.10.10.1', proto: 'DNS', info: 'Standard query A internal-api.lab.local' },
  { id: 2, time: '00:00.014', src: '10.10.10.1', dst: '10.10.10.15', proto: 'DNS', info: 'Standard query response A 10.10.10.80' },
  { id: 3, time: '00:00.120', src: '10.10.10.15', dst: '10.10.10.80', proto: 'TCP', info: '52410 -> 443 [SYN] TLSv1.3 Handshake' },
  {
    id: 4,
    time: '00:01.450',
    src: '10.10.10.22',
    dst: '203.0.113.99',
    proto: 'HTTP',
    info: 'POST /collect HTTP/1.1 | Authorization: Basic YWRtaW46U3VwZXJTZWNyZXQ=',
  },
  { id: 5, time: '00:01.890', src: '203.0.113.99', dst: '10.10.10.22', proto: 'HTTP', info: '200 OK (Exfiltration Ack)' },
];

const INITIAL_HISTORY = [
  'CyberQuest Educational Sandbox Shell (Simulated Environment — Not a Live VM)',
  'Type `help` to list available diagnostic and enumeration commands.',
];

export function PracticalLabsPage({ user, onUserUpdated, onNavigate }: PracticalLabsPageProps) {
  const [activeTab, setActiveTab] = useState<LabTab>('terminal');
  const [completedLabs, setCompletedLabs] = useState<string[]>([]);
  const [labFeedback, setLabFeedback] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [sessionSeconds, setSessionSeconds] = useState(0);

  // 1. Simulated Terminal IDE State
  const [cwd, setCwd] = useState('/home/analyst');
  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState<string[]>(INITIAL_HISTORY);
  const [termFlagInput, setTermFlagInput] = useState('');
  const [previewFile, setPreviewFile] = useState<string | null>(null);

  // 2. Packet Lab State
  const [protoFilter, setProtoFilter] = useState('ALL');
  const [selectedFrameId, setSelectedFrameId] = useState<number>(4);
  const [packetAnswer, setPacketAnswer] = useState('');

  // 3. Web SQLi Simulator State
  const [sqliInput, setSqliInput] = useState('alice@lab.local');
  const [queryMode, setQueryMode] = useState<'vulnerable' | 'parameterized'>('vulnerable');
  const [sqliAnswer, setSqliAnswer] = useState('');

  // 4. Crypto & Python Sandbox State
  const [cryptoInput, setCryptoInput] = useState('CyberQuest');
  const [shaDigest, setShaDigest] = useState('');
  const [caesarShift, setCaesarShift] = useState(3);

  // 5. Forensics Lab State
  const [forensicsAnswer, setForensicsAnswer] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setSessionSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ completions: { lab_id: string }[] }>('/api/labs/status')
      .then((res) => setCompletedLabs(res.completions.map((c) => c.lab_id)))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    const encoder = new TextEncoder();
    crypto.subtle
      .digest('SHA-256', encoder.encode(cryptoInput))
      .then((buf) => {
        const hex = Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        setShaDigest(hex);
      })
      .catch(() => {});
  }, [cryptoInput]);

  function handleResetWorkspace() {
    setCwd('/home/analyst');
    setTermHistory(INITIAL_HISTORY);
    setTermInput('');
    setPreviewFile(null);
    setProtoFilter('ALL');
    setSelectedFrameId(4);
    setSqliInput('alice@lab.local');
    setQueryMode('vulnerable');
    setCryptoInput('CyberQuest');
    setCaesarShift(3);
    setSessionSeconds(0);
  }

  async function verifyLab(labId: string, answer: string) {
    if (!user) {
      onNavigate('login');
      return;
    }
    try {
      const res = await apiRequest<{
        correct: boolean;
        feedback?: string;
        explanation?: string;
        xpAwarded?: number;
        user?: UserProfile;
      }>(`/api/labs/${labId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ answer }),
      });

      if (res.correct) {
        if (res.user) onUserUpdated(res.user);
        setCompletedLabs((prev) => (prev.includes(labId) ? prev : [...prev, labId]));
        setLabFeedback((prev) => ({
          ...prev,
          [labId]: {
            ok: true,
            msg: `${res.explanation} ${res.xpAwarded ? `(+${res.xpAwarded} XP)` : ''}`,
          },
        }));
      } else {
        setLabFeedback((prev) => ({
          ...prev,
          [labId]: { ok: false, msg: res.feedback || 'Incorrect finding.' },
        }));
      }
    } catch (err) {
      setLabFeedback((prev) => ({
        ...prev,
        [labId]: { ok: false, msg: err instanceof Error ? err.message : 'Verification failed.' },
      }));
    }
  }

  function runTerminalCommand(e: React.FormEvent) {
    e.preventDefault();
    const raw = termInput.trim();
    if (!raw) return;
    const parts = raw.split(/\s+/);
    const cmd = parts[0];
    const arg = parts[1] || '';

    let output = '';
    if (cmd === 'clear') {
      setTermHistory([]);
      setTermInput('');
      return;
    } else if (cmd === 'help') {
      output =
        'Available commands: pwd, whoami, id, ls [dir], cd [dir], cat <file>, find, grep <term> <file>, ss, nmap 10.10.10.50, dig <domain>, clear';
    } else if (cmd === 'pwd') {
      output = cwd;
    } else if (cmd === 'whoami') {
      output = 'analyst';
    } else if (cmd === 'id') {
      output = 'uid=1001(analyst) gid=1001(secops) groups=1001(secops)';
    } else if (cmd === 'ls') {
      const target = arg || cwd;
      if (target === '/home/analyst' || target === '.') {
        output = 'README.txt';
      } else if (target === '/opt/app-staging') {
        output = '.env.bak  app.py  requirements.txt';
      } else if (target === '/var/log') {
        output = 'auth.log  syslog';
      } else if (target === '/') {
        output = 'bin  etc  home  opt  usr  var';
      } else {
        output = `ls: cannot access '${target}': No such directory in simulated sandbox`;
      }
    } else if (cmd === 'cd') {
      if (!arg || arg === '~') setCwd('/home/analyst');
      else if (arg === '/opt/app-staging' || arg === '/var/log' || arg === '/home/analyst') setCwd(arg);
      else output = `cd: ${arg}: Restricted or unknown sandbox directory`;
    } else if (cmd === 'cat') {
      const resolved = arg.startsWith('/') ? arg : `${cwd}/${arg}`;
      output = VIRTUAL_FILES[resolved] || `cat: ${arg}: No such readable file`;
    } else if (cmd === 'find') {
      output = Object.keys(VIRTUAL_FILES).join('\n');
    } else if (cmd === 'grep') {
      const term = parts[1] || '';
      const file = parts[2] || '';
      const resolved = file.startsWith('/') ? file : `${cwd}/${file}`;
      const content = VIRTUAL_FILES[resolved];
      if (!content) output = `grep: ${file}: No such file`;
      else output = content.split('\n').filter((l) => l.includes(term)).join('\n') || '(no matches)';
    } else if (cmd === 'ss') {
      output =
        'Netid State  Local Address:Port   Peer Address:Port\ntcp   LISTEN 127.0.0.1:5432      0.0.0.0:*\ntcp   LISTEN 0.0.0.0:443         0.0.0.0:*';
    } else if (cmd === 'nmap') {
      if (arg === '10.10.10.50') {
        output =
          'Starting Authorized Lab Scan against 10.10.10.50...\nPORT     STATE SERVICE VERSION\n22/tcp   open  ssh     OpenSSH 9.2p1\n443/tcp  open  https   nginx 1.24.0\n5432/tcp open  postgres PostgreSQL 15';
      } else {
        output = 'Authorized target policy: only scan designated lab target `10.10.10.50`.';
      }
    } else if (cmd === 'dig') {
      output = `; <<>> CyberQuest DNS Sim <<>> ${arg || 'lab.local'}\n${arg || 'lab.local'}. 300 IN A 10.10.10.50`;
    } else {
      output = `${cmd}: command not implemented in educational sandbox. Try \`help\`.`;
    }

    setTermHistory((prev) => [...prev, `${cwd}$ ${raw}`, ...(output ? [output] : [])]);
    setTermInput('');
  }

  const simulatedSqlText =
    queryMode === 'vulnerable'
      ? `SELECT id, email, role FROM lab_users WHERE email = '${sqliInput}';`
      : `SELECT id, email, role FROM lab_users WHERE email = ? -- bound param: ["${sqliInput}"]`;

  const sqliTriggered =
    queryMode === 'vulnerable' &&
    (sqliInput.toLowerCase().includes("' or 1=1") || sqliInput.toLowerCase().includes("' or '1'='1"));

  const visibleFrames = CAPTURED_FRAMES.filter((f) => protoFilter === 'ALL' || f.proto === protoFilter);
  const activeFrame = CAPTURED_FRAMES.find((f) => f.id === selectedFrameId) || CAPTURED_FRAMES[0];

  const shiftedText = cryptoInput
    .split('')
    .map((ch) => {
      if (ch >= 'a' && ch <= 'z') return String.fromCharCode(((ch.charCodeAt(0) - 97 + caesarShift) % 26) + 97);
      if (ch >= 'A' && ch <= 'Z') return String.fromCharCode(((ch.charCodeAt(0) - 65 + caesarShift) % 26) + 65);
      return ch;
    })
    .join('');

  const formattedTimer = `${String(Math.floor(sessionSeconds / 60)).padStart(2, '0')}:${String(
    sessionSeconds % 60,
  ).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      {/* Top Developer Lab IDE Banner */}
      <div className="cq-surface rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-[#00F5A0]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              <span>Isolated Educational Simulation · Authorized Sandbox</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#F5F8FF]">
            Practical Cybersecurity Labs IDE
          </h1>
          <p className="text-sm text-[#9AA9BE] leading-relaxed max-w-2xl">
            Investigate Linux staging artifacts, analyze packet captures, test parameterized SQL protection,
            hash strings, and perform forensic triage inside a deterministic educational workspace.
          </p>

          {/* Lab IDE Control Strip */}
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-800 font-mono text-[#00CFFF] tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              Session {formattedTimer}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-800 font-mono text-[#00F5A0] tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {completedLabs.length}/4 Verified Labs
            </span>
            <button
              type="button"
              onClick={handleResetWorkspace}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#05080F] border border-slate-700 text-[#F5F8FF] hover:border-[#00CFFF]/60 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#00CFFF]" />
              <span>Reset Environment</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl overflow-hidden border border-slate-800 h-36 bg-[#05080F]">
          <img
            src="/src/assets/images/lab_terminal_workstation_1797351892913.jpg"
            alt="Isolated cybersecurity workstation lab"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Lab Bench Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl cq-surface">
        {[
          { id: 'terminal', label: 'Linux & Nmap IDE', icon: Terminal, labId: 'lab-linux-terminal' },
          { id: 'packets', label: 'Packet Inspector', icon: Network, labId: 'lab-packet-inspector' },
          { id: 'web-sqli', label: 'Web SQLi Simulator', icon: Lock, labId: 'lab-web-sqli' },
          { id: 'crypto-py', label: 'Crypto & Code Lab', icon: Code2, labId: '' },
          { id: 'forensics', label: 'Forensics & IOC Triage', icon: FileSearch, labId: 'lab-forensics-ioc' },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const done = tab.labId && completedLabs.includes(tab.labId);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as LabTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] font-semibold'
                  : 'text-[#9AA9BE] hover:bg-[#05080F] hover:text-[#F5F8FF]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {done && <CheckCircle2 className={`w-3.5 h-3.5 ${active ? 'text-[#05080F]' : 'text-[#00F5A0]'}`} />}
            </button>
          );
        })}
      </div>

      {/* LAB 1: MULTI-PANEL DEVELOPER IDE + TERMINAL */}
      {activeTab === 'terminal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Panel: Virtual File Explorer */}
          <div className="lg:col-span-3 rounded-2xl cq-surface p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#00CFFF]">
                <FolderOpen className="w-4 h-4" />
                <span>Sandbox Explorer</span>
              </div>
              <div className="space-y-1.5 text-xs font-mono">
                {Object.keys(VIRTUAL_FILES).map((path) => (
                  <button
                    key={path}
                    type="button"
                    onClick={() => {
                      setPreviewFile(path);
                      setTermInput(`cat ${path}`);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border flex items-center gap-2 transition-colors cursor-pointer ${
                      previewFile === path
                        ? 'bg-[#00F5A0]/12 border-[#00F5A0]/40 text-[#00F5A0]'
                        : 'bg-[#05080F] border-slate-800/80 text-[#9AA9BE] hover:text-[#F5F8FF]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{path}</span>
                  </button>
                ))}
              </div>
            </div>

            {previewFile && (
              <div className="p-3 rounded-xl bg-[#05080F] border border-slate-800 text-[11px] font-mono text-slate-300">
                <p className="text-[#00CFFF] mb-1">Hint Command Prepared:</p>
                <p className="truncate">cat {previewFile}</p>
              </div>
            )}
          </div>

          {/* Center Panel: Interactive Terminal Window */}
          <div className="lg:col-span-5 rounded-2xl bg-[#05080F] border border-slate-800 overflow-hidden flex flex-col min-h-[400px]">
            <div className="px-4 py-2.5 bg-[#0A1220] border-b border-slate-800 flex items-center justify-between text-xs font-mono">
              <span className="text-[#00F5A0]">analyst@cyberquest-sandbox:{cwd}</span>
              <span className="text-[#9AA9BE]">bash-sim</span>
            </div>

            <div className="flex-1 p-4 space-y-1.5 font-mono text-xs overflow-y-auto max-h-72 whitespace-pre-wrap">
              {termHistory.map((line, i) => (
                <div key={i} className={line.includes('$ ') ? 'text-[#00CFFF] font-semibold' : 'text-slate-200'}>
                  {line}
                </div>
              ))}
            </div>

            <form onSubmit={runTerminalCommand} className="p-3.5 border-t border-slate-800 bg-[#0A1220]/70 flex items-center gap-2">
              <span className="font-mono text-xs text-[#00F5A0] shrink-0">{cwd}$</span>
              <input
                type="text"
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
                placeholder="Type: find or cat /opt/app-staging/.env.bak"
                className="flex-1 bg-transparent text-xs font-mono text-[#F5F8FF] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00F5A0] text-[#05080F] hover:brightness-110 cursor-pointer"
              >
                Run
              </button>
            </form>
          </div>

          {/* Right Panel: Task Instructions & Flag Verification */}
          <div className="lg:col-span-4 p-6 rounded-2xl cq-surface space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-[#F5F8FF]">Lab Objective</h2>
              <span className="font-mono text-xs text-[#00F5A0]">+120 XP</span>
            </div>
            <p className="text-xs text-[#9AA9BE] leading-relaxed">
              Use the simulated shell (`find`, `ls`, `cat`, `grep`) to locate an accidentally backed-up
              staging file containing `LEGACY_AUDIT_FLAG`, then verify the flag below.
            </p>
            <div className="space-y-2 text-xs text-[#9AA9BE] bg-[#05080F] border border-slate-800 rounded-xl p-3">
              <p className="text-[#F5F8FF] font-semibold">Task Checklist:</p>
              <p>1. Enumerate files with `find` or Explorer</p>
              <p>2. Inspect `/opt/app-staging/.env.bak`</p>
              <p>3. Submit `CYBERQUEST&#123;...&#125;`</p>
            </div>
            <input
              type="text"
              value={termFlagInput}
              onChange={(e) => setTermFlagInput(e.target.value)}
              placeholder="CYBERQUEST{...}"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
            />
            <button
              type="button"
              onClick={() => verifyLab('lab-linux-terminal', termFlagInput)}
              className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
            >
              Verify Lab Flag
            </button>
            {labFeedback['lab-linux-terminal'] && (
              <p
                className={`text-xs ${
                  labFeedback['lab-linux-terminal'].ok ? 'text-[#00F5A0]' : 'text-red-300'
                }`}
              >
                {labFeedback['lab-linux-terminal'].msg}
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAB 2: PACKET INSPECTOR */}
      {activeTab === 'packets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl cq-surface space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-display font-bold text-[#F5F8FF]">Captured Packet Stream</h2>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#05080F] border border-slate-800">
                {['ALL', 'DNS', 'TCP', 'HTTP'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProtoFilter(p)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono cursor-pointer ${
                      protoFilter === p ? 'bg-[#0D1728] text-[#00F5A0]' : 'text-[#9AA9BE]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="text-[#9AA9BE] border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Destination</th>
                    <th className="py-2 pr-3">Proto</th>
                    <th className="py-2">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {visibleFrames.map((f) => (
                    <tr
                      key={f.id}
                      onClick={() => setSelectedFrameId(f.id)}
                      className={`cursor-pointer transition-colors ${
                        activeFrame.id === f.id ? 'bg-[#00F5A0]/10 text-[#F5F8FF]' : 'text-slate-300 hover:bg-[#05080F]'
                      }`}
                    >
                      <td className="py-2.5 pr-3 tabular-nums">{f.id}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{f.time}</td>
                      <td className="py-2.5 pr-3">{f.src}</td>
                      <td className="py-2.5 pr-3">{f.dst}</td>
                      <td className="py-2.5 pr-3 text-[#00CFFF]">{f.proto}</td>
                      <td className="py-2.5">{f.info}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 rounded-xl bg-[#05080F] border border-slate-800 text-xs font-mono text-slate-300">
              <p className="text-[#00F5A0] mb-1">Frame #{activeFrame.id} Decoded Inspection:</p>
              <p>
                Src: {activeFrame.src} -&gt; Dst: {activeFrame.dst} ({activeFrame.proto})
              </p>
              <p className="mt-1 text-[#F5F8FF]">{activeFrame.info}</p>
            </div>
          </div>

          <div className="lg:col-span-4 p-6 rounded-2xl cq-surface space-y-4">
            <h2 className="text-base font-display font-bold text-[#F5F8FF]">Lab Mission (+130 XP)</h2>
            <p className="text-xs text-[#9AA9BE] leading-relaxed">
              Inspect the HTTP frames above to find which external destination IP received unencrypted Basic Auth credentials.
            </p>
            <input
              type="text"
              value={packetAnswer}
              onChange={(e) => setPacketAnswer(e.target.value)}
              placeholder="Enter destination IPv4..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
            />
            <button
              type="button"
              onClick={() => verifyLab('lab-packet-inspector', packetAnswer)}
              className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
            >
              Verify Destination IP
            </button>
            {labFeedback['lab-packet-inspector'] && (
              <p
                className={`text-xs ${
                  labFeedback['lab-packet-inspector'].ok ? 'text-[#00F5A0]' : 'text-red-300'
                }`}
              >
                {labFeedback['lab-packet-inspector'].msg}
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAB 3: ISOLATED WEB SQLI SIMULATOR */}
      {activeTab === 'web-sqli' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl cq-surface space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-display font-bold text-[#F5F8FF]">
                Isolated SQL Query Behavior Lab
              </h2>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#05080F] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setQueryMode('vulnerable')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    queryMode === 'vulnerable' ? 'bg-red-500/20 text-red-300' : 'text-[#9AA9BE]'
                  }`}
                >
                  Vulnerable Concatenation
                </button>
                <button
                  type="button"
                  onClick={() => setQueryMode('parameterized')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    queryMode === 'parameterized' ? 'bg-[#00F5A0]/20 text-[#00F5A0]' : 'text-[#9AA9BE]'
                  }`}
                >
                  Secure Parameterized
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9AA9BE] mb-1.5">
                Simulated User Input (`email` parameter)
              </label>
              <input
                type="text"
                value={sqliInput}
                onChange={(e) => setSqliInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              />
            </div>

            <div>
              <p className="text-xs text-[#9AA9BE] mb-1.5">Compiled SQL Statement Preview</p>
              <CodeHighlighter code={simulatedSqlText} />
            </div>

            <div
              className={`p-4 rounded-xl border text-xs ${
                sqliTriggered
                  ? 'bg-red-500/10 border-red-500/35 text-red-200'
                  : 'bg-[#00F5A0]/10 border-[#00F5A0]/30 text-emerald-200'
              }`}
            >
              {sqliTriggered
                ? 'Bypass Detected: Boolean tautology (`OR 1=1`) altered query semantics and returned all user rows. Switch to Secure Parameterized mode to verify the fix!'
                : queryMode === 'parameterized'
                  ? 'Protected: Input is strictly bound as a literal string parameter; SQL syntax cannot be altered.'
                  : 'Single-row lookup simulated. Try entering a classic SQLi tautology such as `\' OR 1=1 --` to observe why concatenation breaks.'}
            </div>
          </div>

          <div className="lg:col-span-4 p-6 rounded-2xl cq-surface space-y-4">
            <h2 className="text-base font-display font-bold text-[#F5F8FF]">Lab Mission (+140 XP)</h2>
            <p className="text-xs text-[#9AA9BE] leading-relaxed">
              Test the vulnerable concatenation mode with `' OR 1=1 --` and submit that bypass payload below to record completion.
            </p>
            <input
              type="text"
              value={sqliAnswer}
              onChange={(e) => setSqliAnswer(e.target.value)}
              placeholder="' OR 1=1 --"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
            />
            <button
              type="button"
              onClick={() => verifyLab('lab-web-sqli', sqliAnswer)}
              className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
            >
              Verify Lab Payload
            </button>
            {labFeedback['lab-web-sqli'] && (
              <p className={`text-xs ${labFeedback['lab-web-sqli'].ok ? 'text-[#00F5A0]' : 'text-red-300'}`}>
                {labFeedback['lab-web-sqli'].msg}
              </p>
            )}
          </div>
        </div>
      )}

      {/* LAB 4: CRYPTOGRAPHY & ENCODING WORKBENCH */}
      {activeTab === 'crypto-py' && (
        <div className="p-6 rounded-2xl cq-surface space-y-5">
          <div>
            <h2 className="text-lg font-display font-bold text-[#F5F8FF]">
              Cryptography & Encoding Inspector
            </h2>
            <p className="text-xs text-[#9AA9BE] mt-1">
              Compare reversible encoding (Base64 / Hex), classical substitution (Caesar), and one-way SHA-256 hashing in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#9AA9BE] mb-1.5">Plaintext Input</label>
              <input
                type="text"
                value={cryptoInput}
                onChange={(e) => setCryptoInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-sm font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9AA9BE] mb-1.5">Caesar Shift ({caesarShift})</label>
              <input
                type="range"
                min={1}
                max={25}
                value={caesarShift}
                onChange={(e) => setCaesarShift(Number(e.target.value))}
                className="w-full accent-[#00F5A0] mt-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-1">
              <p className="text-[#9AA9BE]">Base64 Encoding</p>
              <p className="text-[#00F5A0] break-all">{btoa(unescape(encodeURIComponent(cryptoInput)))}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-1">
              <p className="text-[#9AA9BE]">Hexadecimal Bytes</p>
              <p className="text-[#00CFFF] break-all">
                {Array.from(new TextEncoder().encode(cryptoInput))
                  .map((b) => b.toString(16).padStart(2, '0'))
                  .join(' ')}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-1">
              <p className="text-[#9AA9BE]">Caesar Cipher (+{caesarShift})</p>
              <p className="text-amber-300 break-all">{shiftedText}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#05080F] border border-slate-800 space-y-1">
              <p className="text-[#9AA9BE]">SHA-256 Digest (One-Way)</p>
              <p className="text-[#F5F8FF] break-all">{shaDigest}</p>
            </div>
          </div>
        </div>
      )}

      {/* LAB 5: DIGITAL FORENSICS & IOC TRIAGE */}
      {activeTab === 'forensics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 p-6 rounded-2xl cq-surface space-y-4">
            <h2 className="text-base font-display font-bold text-[#F5F8FF]">Forensic Evidence Artifact</h2>
            <CodeHighlighter
              code={`Recovered File Header (renamed "invoice.pdf.exe"):
00000000: 4d5a 9000 0300 0000 0400 0000 ffff 0000  MZ..............
00000010: b800 0000 0000 0000 4000 0000 0000 0000  ........@.......

SIEM Outbound Telemetry Alert:
2026-12-15T03:42:11Z host=FIN-WKS-04 proc=invoice.pdf.exe dst=185.220.101.45:443 bytes=94210`}
            />
            <p className="text-xs text-[#9AA9BE] leading-relaxed">
              Notice the file claims to be a PDF, yet its magic bytes are NOT `%PDF` (`25 50 44 46`). Always inspect raw file signatures rather than trusting extensions.
            </p>
          </div>

          <div className="lg:col-span-4 p-6 rounded-2xl cq-surface space-y-4">
            <h2 className="text-base font-display font-bold text-[#F5F8FF]">Lab Mission (+150 XP)</h2>
            <p className="text-xs text-[#9AA9BE] leading-relaxed">
              Submit either the 2-letter executable magic signature (`MZ`) or the suspicious outbound beacon IPv4 (`185.220.101.45`).
            </p>
            <input
              type="text"
              value={forensicsAnswer}
              onChange={(e) => setForensicsAnswer(e.target.value)}
              placeholder="MZ or outbound IP"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#05080F] border border-slate-700 text-xs font-mono text-[#F5F8FF] focus:outline-none focus:border-[#00F5A0]"
            />
            <button
              type="button"
              onClick={() => verifyLab('lab-forensics-ioc', forensicsAnswer)}
              className="w-full px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5A0] to-[#00CFFF] text-[#05080F] hover:brightness-110 cursor-pointer"
            >
              Verify Forensic IOC
            </button>
            {labFeedback['lab-forensics-ioc'] && (
              <p
                className={`text-xs ${
                  labFeedback['lab-forensics-ioc'].ok ? 'text-[#00F5A0]' : 'text-red-300'
                }`}
              >
                {labFeedback['lab-forensics-ioc'].msg}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
