/**
 * Card plugin registry — hand-built visual / animated cards.
 *
 * To add your own card:
 *   1. Create `plugins/my-thing.tsx` exporting a View (and optionally a Recall game).
 *      Both receive the JSON card plus `props` from `presentation.plugin.props`.
 *   2. Register it below with a kebab-case id.
 *   3. Point any JSON card at it:
 *        "presentation": { "plugin": { "id": "my-thing", "props": { … } } }
 *   4. Preview it at /memorize/lab before it reaches your review queue.
 *
 * Plugins are lazy-loaded, so a heavy animation only downloads when a card needs it.
 */
import { lazy } from 'react';
import type { MemoryCard, CardModality } from '../../../lib/types/memory';
import type { MemoryCardPlugin } from './types';

export const CARD_PLUGINS: Record<string, MemoryCardPlugin> = {
  'osi-stack': {
    id: 'osi-stack',
    name: 'OSI stack & encapsulation',
    description: 'Animated 7-layer stack: data travels down and gains headers (segment → packet → frame → bits). Game: build the stack, then place protocols and devices on their layer.',
    modality: 'animated',
    recallLabel: 'Build the stack',
    View: lazy(() => import('./plugins/osi-stack').then((m) => ({ default: m.OsiStackView }))),
    Recall: lazy(() => import('./plugins/osi-stack').then((m) => ({ default: m.OsiStackRecall }))),
  },
  'risk-calculator': {
    id: 'risk-calculator',
    name: 'Quantitative risk calculator',
    description: 'AV × EF = SLE × ARO = ALE as a live pipeline with sliders; optional safeguard value panel. Game: solve generated scenarios where the wrong options are the classic exam mistakes.',
    modality: 'visual',
    recallLabel: 'Run the numbers',
    View: lazy(() => import('./plugins/risk-calculator').then((m) => ({ default: m.RiskCalculatorView }))),
    Recall: lazy(() => import('./plugins/risk-calculator').then((m) => ({ default: m.RiskCalculatorRecall }))),
  },
  'kerberos-flow': {
    id: 'kerberos-flow',
    name: 'Kerberos ticket flow',
    description: 'Animated sequence diagram between Client, AS, TGS and the service; tickets travel along each arrow. Game: predict the next message.',
    modality: 'animated',
    recallLabel: 'What happens next?',
    View: lazy(() => import('./plugins/kerberos-flow').then((m) => ({ default: m.KerberosFlowView }))),
    Recall: lazy(() => import('./plugins/kerberos-flow').then((m) => ({ default: m.KerberosFlowRecall }))),
  },
  'federation-flow': {
    id: 'federation-flow',
    name: 'SAML, OAuth 2.0 & OpenID Connect',
    description: 'Follow XML assertions, authorization codes and tokens through workplace SSO, delegated API access and app sign-in.',
    modality: 'animated',
    recallLabel: 'Match the protocol or token',
    View: lazy(() => import('./plugins/federation-flow').then((m) => ({ default: m.FederationFlowView }))),
    Recall: lazy(() => import('./plugins/federation-flow').then((m) => ({ default: m.FederationFlowRecall }))),
  },
  'xss-flow': {
    id: 'xss-flow',
    name: 'Stored vs. reflected vs. DOM-based XSS',
    description: 'Follow untrusted data through a saved comment, an immediate search response, and a browser preview. Toggle defenses and identify each flow.',
    modality: 'animated',
    recallLabel: 'Identify the XSS flow',
    View: lazy(() => import('./plugins/xss-flow').then((m) => ({ default: m.XssFlowView }))),
    Recall: lazy(() => import('./plugins/xss-flow').then((m) => ({ default: m.XssFlowRecall }))),
  },
  'blp-biba-lab': {
    id: 'blp-biba-lab',
    name: 'Bell-LaPadula vs. Biba lab',
    description: 'Compare the same read or write request across two security-level ladders. Game: decide which operations each model allows.',
    modality: 'animated',
    recallLabel: 'Allowed or blocked?',
    View: lazy(() => import('./plugins/blp-biba-lab').then((m) => ({ default: m.BlpBibaView }))),
    Recall: lazy(() => import('./plugins/blp-biba-lab').then((m) => ({ default: m.BlpBibaRecall }))),
  },
  'backup-restore': {
    id: 'backup-restore',
    name: 'Backup restore chains',
    description: 'Watch daily backups accumulate, then restore after a failure. Game: pick the backup sets needed to rebuild the data.',
    modality: 'animated',
    recallLabel: 'Choose the restore chain',
    View: lazy(() => import('./plugins/backup-restore').then((m) => ({ default: m.BackupRestoreView }))),
    Recall: lazy(() => import('./plugins/backup-restore').then((m) => ({ default: m.BackupRestoreRecall }))),
  },
  'recovery-timing': {
    id: 'recovery-timing',
    name: 'Recovery timing',
    description: 'Watch work recovery take up time after an outage while RPO stays before it. Game: calculate and locate the recovery targets.',
    modality: 'animated',
    recallLabel: 'Read the outage timeline',
    View: lazy(() => import('./plugins/recovery-timing').then((m) => ({ default: m.RecoveryTimingView }))),
    Recall: lazy(() => import('./plugins/recovery-timing').then((m) => ({ default: m.RecoveryTimingRecall }))),
  },
  'biometric-threshold': {
    id: 'biometric-threshold',
    name: 'Biometric threshold',
    description: 'Move the matching threshold across the FAR and FRR curves and see who passes the gate. Game: identify errors and predict the trade-off.',
    modality: 'animated',
    recallLabel: 'Predict the gate outcome',
    View: lazy(() => import('./plugins/biometric-threshold').then((m) => ({ default: m.BiometricThresholdView }))),
    Recall: lazy(() => import('./plugins/biometric-threshold').then((m) => ({ default: m.BiometricThresholdRecall }))),
  },
  'fire-classes': {
    id: 'fire-classes',
    name: 'Fire classes & suppression lab (US)',
    description: 'Animated NFPA 10 fire classes (A–K) with live suppression agent discharge and water-hazard demos. Game: spot the fire class, then grab the safe extinguisher.',
    modality: 'animated',
    recallLabel: 'Extinguish the fire',
    View: lazy(() => import('./plugins/fire-classes').then((m) => ({ default: m.FireClassesView }))),
    Recall: lazy(() => import('./plugins/fire-classes').then((m) => ({ default: m.FireClassesRecall }))),
  },
  'dlp-casb-map': {
    id: 'dlp-casb-map',
    name: 'Network DLP vs. Endpoint DLP vs. CASB',
    description: 'Animated 3-zone escape map (Device → Office Gate → Cloud Lobby): toggle guards & TLS inspection to watch where files block or leak. Game: deploy the right guard to stop each leak.',
    modality: 'animated',
    recallLabel: 'Stop the leak',
    View: lazy(() => import('./plugins/dlp-casb-map').then((m) => ({ default: m.DlpCasbView }))),
    Recall: lazy(() => import('./plugins/dlp-casb-map').then((m) => ({ default: m.DlpCasbRecall }))),
  },
  'ieee-802-1': {
    id: 'ieee-802-1',
    name: 'High-Yield 802.1 Standards (CISSP)',
    description: 'Animated Layer 2 switch fabric showcasing 802.1X, 802.1Q, 802.1AE (MACsec), 802.1D/1w (STP/RSTP), 802.1AB (LLDP), and 802.1p (QoS) with attack vs. hardened toggles. Game: identify each visual & solve CISSP scenarios.',
    modality: 'animated',
    recallLabel: 'Match the 802.1 standard',
    View: lazy(() => import('./plugins/ieee-802-1').then((m) => ({ default: m.Ieee8021View }))),
    Recall: lazy(() => import('./plugins/ieee-802-1').then((m) => ({ default: m.Ieee8021Recall }))),
  },
  'xss-lab': {
    id: 'xss-lab',
    name: 'Cross-Site Scripting (XSS) lab',
    description: 'Animated browser-trust attack (Stored & Reflected XSS) vs. Context-Aware Output Encoding, CSP & HttpOnly cookies. Game: CISSP XSS defense drill.',
    modality: 'animated',
    recallLabel: 'XSS defense drill',
    View: lazy(() => import('./plugins/xss-lab').then((m) => ({ default: m.XssLabView }))),
    Recall: lazy(() => import('./plugins/xss-lab').then((m) => ({ default: m.XssLabRecall }))),
  },
  'csrf-lab': {
    id: 'csrf-lab',
    name: 'Cross-Site Request Forgery (CSRF) lab',
    description: 'Watch a malicious site hijack your auto-attached session cookie vs. Anti-CSRF Synchronizer Tokens & SameSite cookies. Game: CISSP CSRF defense drill.',
    modality: 'animated',
    recallLabel: 'CSRF defense drill',
    View: lazy(() => import('./plugins/csrf-lab').then((m) => ({ default: m.CsrfLabView }))),
    Recall: lazy(() => import('./plugins/csrf-lab').then((m) => ({ default: m.CsrfLabRecall }))),
  },
  'ssrf-lab': {
    id: 'ssrf-lab',
    name: 'Server-Side Request Forgery (SSRF) lab',
    description: 'Watch an external attacker pivot through your web server into Cloud Metadata (169.254.169.254) & internal LAN vs. Outbound Allow-Lists & IMDSv2. Game: CISSP SSRF defense drill.',
    modality: 'animated',
    recallLabel: 'SSRF defense drill',
    View: lazy(() => import('./plugins/ssrf-lab').then((m) => ({ default: m.SsrfLabView }))),
    Recall: lazy(() => import('./plugins/ssrf-lab').then((m) => ({ default: m.SsrfLabRecall }))),
  },
};

export function getCardPlugin(card: MemoryCard): MemoryCardPlugin | null {
  const id = card.presentation?.plugin?.id;
  return id ? (CARD_PLUGINS[id] ?? null) : null;
}

const BUILTIN_MODALITY: Record<MemoryCard['cardType'], CardModality> = {
  sequence_order: 'animated',
  concept_contrast: 'visual',
  reference_fact: 'visual',
  formula_drill: 'visual',
  cloze_deletion: 'text',
  manager_heuristic: 'text',
};

/** Explicit override → plugin's modality → archetype default. */
export function resolveModality(card: MemoryCard): CardModality {
  if (card.presentation?.modality) return card.presentation.modality;
  const plugin = getCardPlugin(card);
  if (plugin) return plugin.modality;
  return BUILTIN_MODALITY[card.cardType] ?? 'text';
}

export const MODALITY_META: Record<CardModality, { label: string; badgeClass: string; hint: string }> = {
  text: {
    label: 'Text',
    badgeClass: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
    hint: 'Plain text card',
  },
  visual: {
    label: 'Visual',
    badgeClass: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
    hint: 'Text plus a diagram',
  },
  animated: {
    label: 'Animated',
    badgeClass: 'bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300',
    hint: 'Text, diagram and a step-by-step animation',
  },
};
