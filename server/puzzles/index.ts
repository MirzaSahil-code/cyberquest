import { CAT01_FUNDAMENTALS } from './cat01Fundamentals.ts';
import { CAT02_NETWORKING } from './cat02Networking.ts';
import { CAT03_LINUX_WINDOWS } from './cat03LinuxWindows.ts';
import { CAT04_PYTHON_SCRIPTING } from './cat04PythonScripting.ts';
import { CAT05_WEB_SECURITY } from './cat05WebSecurity.ts';
import { CAT06_ETHICAL_HACKING } from './cat06EthicalHacking.ts';
import { CAT07_CRYPTOGRAPHY } from './cat07Cryptography.ts';
import { CAT08_DIGITAL_FORENSICS } from './cat08DigitalForensics.ts';
import { CAT09_MALWARE_ANALYSIS } from './cat09MalwareAnalysis.ts';
import { CAT10_ADVANCED_CTF } from './cat10AdvancedCtf.ts';
import type { ServerPuzzleDefinition } from './types.ts';

export * from './types.ts';

export const PACK_100_PUZZLES: ServerPuzzleDefinition[] = [
  ...CAT01_FUNDAMENTALS,
  ...CAT02_NETWORKING,
  ...CAT03_LINUX_WINDOWS,
  ...CAT04_PYTHON_SCRIPTING,
  ...CAT05_WEB_SECURITY,
  ...CAT06_ETHICAL_HACKING,
  ...CAT07_CRYPTOGRAPHY,
  ...CAT08_DIGITAL_FORENSICS,
  ...CAT09_MALWARE_ANALYSIS,
  ...CAT10_ADVANCED_CTF,
];
