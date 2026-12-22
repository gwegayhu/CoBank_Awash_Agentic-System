// ---------------------------------------------------------------------------
// Complete Agent Specifications Implementation:
// Part A: Infrastructure Intelligence (12.1 – 12.8)
// Part B: Cyber Defence — Restricted / Recommend-Only P-SEC-01 (12.9 – 12.15)
// Part C: App & Database Intelligence (13.1 – 13.10)
// Part E: Cross-Ontology Handoff Seeds
// All data is explicitly SYNTHETIC / MOCK; all standards/ATT&CK refs PROPOSED.
// ---------------------------------------------------------------------------

export interface AgentSpecEntry {
  id: string;
  part: 'A_INFRA' | 'B_CYBER' | 'C_APPDB';
  name: string;
  classification: 'internal' | 'restricted';
  recommend_only: boolean;
  pilot: boolean;
  mission: string;
  triggers: string[];
  inputs: string[];
  procedure: string[];
  algorithms: string[];
  output_schema: string;
  directives: string[];
  escalation: string;
  autonomy: string;
  failure_modes: string[];
  metrics: string[];
}

export const AGENT_SPEC_CATALOG: AgentSpecEntry[] = [
  // PART A — INFRASTRUCTURE INTELLIGENCE
  {
    id: '12.1',
    part: 'A_INFRA',
    name: 'Data Centre Health & Capacity Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Keep servers, storage, GPUs and facilities healthy and predict saturation before it hurts services.',
    triggers: ['metric stream windows', 'hourly capacity schedule', 'change.high_risk', 'user request'],
    inputs: ['CPU/mem/swap/disk/IO/net counters', 'Redfish/IPMI sensors (temp, fans, PSU, ECC, SMART/NVMe)', 'GPU util/VRAM/temp/power/ECC-XID/throttling', 'virtualisation/container metrics', 'power/cooling feeds', 'CMDB'],
    procedure: [
      'Validate coverage and clock skew; emit data-gap Flags.',
      'Maintain per-asset baselines (seasonality, batch windows).',
      'Detect saturation, leaks (GC-aware), thermal & hardware pre-failure (ECC/SMART/fan/PSU).',
      'Distinguish noisy-neighbour vs genuine demand growth per tenant/VM.',
      'Forecast time-to-exhaustion (P10/P50/P90) for CPU, memory, storage, GPU & rack power.',
      'GPU checks: idle-cost flags, queue wait, thermal throttling, failing-device suspicion.',
      'Map affected assets to business services via dependency graph.',
      'Select approved runbook(s).'
    ],
    algorithms: ['STL/EWMA + robust MAD', 'Change-point detection', 'Linear/ETS trend with P10/P50/P90 intervals', 'Isolation forest per asset class', 'Survival model on hardware error trends'],
    output_schema: '{asset, metric, observed, baseline, deviation, persistence, probable_cause, time_to_exhaustion{p10,p50,p90}, impacted_services[], confidence}',
    directives: ['R0: top processes, disk usage by path', 'R1: log rotation, temp clean, stateless scale-out', 'R2: VM migration, node drain', 'R3: hardware replacement guidance'],
    escalation: 'Failing hardware on Tier-1 service; capacity exhaustion < CONFIG days; thermal limits breached.',
    autonomy: 'L1; R0/R1 automation per active grants.',
    failure_modes: ['Maintenance windows misread as anomalies', 'Counter resets', 'Virt vs physical double counting', 'Sensor outages', 'Batch peaks as leaks'],
    metrics: ['Time-to-exhaustion MAPE', 'Pre-failure detection lead time', 'False-alert rate', 'Capacity breaches avoided'],
  },
  {
    id: '12.2',
    part: 'A_INFRA',
    name: 'Network & Connectivity Intelligence Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Detect and explain network failures and degradation across DC fabric, WAN, branch links and partner connections.',
    triggers: ['SNMP/streaming telemetry', 'NetFlow/IPFIX/sFlow windows', 'syslog link/routing events'],
    inputs: ['Interface status/errors/discards/util', 'Flow records', 'Latency/jitter/loss probes', 'BGP/OSPF state', 'Circuit/ISP metadata & SLAs', 'Topology/LLDP'],
    procedure: [
      'Build live topology graph from CMDB + LLDP/CDP (confirm; mark inferred).',
      'Detect link down/flap, error/discard bursts, P95 saturation, asymmetric loss, latency/jitter, route changes.',
      'Topology-aware correlation: identify root candidate and suppress downstream symptoms.',
      'Bandwidth analytics: top talkers, flow service mix, growth forecast, upgrade lead time.',
      'ISP/circuit SLA tracking (downtime, MTTR, credit-claim evidence).',
      'Monitor external partner interfaces (EthSwitch, NBE RTGS, correspondent SWIFT) as Tier-0.',
      'Estimate impact via service graph (branches, ATMs, POS).'
    ],
    algorithms: ['Baseline + control limits per interface', 'Flap detection (state-change rate)', 'Graph-based fault localisation', 'Utilisation forecasting'],
    output_schema: '{link, state, p95_util, loss_pct, root_candidate, suppressed[], isp_sla_status, impacted_services[]}',
    directives: ['R0: traceroute, interface counters, optics power', 'R1: clear counters (no forwarding change)', 'R2: backup link failover / QoS via maker-checker', 'R3: core routing changes manual'],
    escalation: 'Tier-1 link down; sustained loss on payment-critical path; ISP SLA breach.',
    autonomy: 'L1; R0 automation.',
    failure_modes: ['SNMP polling gaps mistaken for link loss', 'Counter wrap', 'Asymmetric routing', 'ISP maintenance'],
    metrics: ['Fault-localisation top-1 accuracy', 'Alert reduction ratio', 'Time to isolate', 'SLA evidence completeness'],
  },
  {
    id: '12.3',
    part: 'A_INFRA',
    name: 'Branch & Edge Site Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Distinguish power, link and device failures at branches and remote sites, and prioritise restoration by business impact.',
    triggers: ['UPS/router SNMP events', 'Site heartbeat windows', 'Field ticket updates'],
    inputs: ['Link/router state', 'UPS/generator telemetry (battery, runtime, mains)', 'Site devices (ATM, POS hub, branch servers)', 'Tickets & field team availability'],
    procedure: [
      'Maintain per-site state machine: normal | on_battery | power_lost | link_down_power_ok | device_fault | unknown(telemetry_gap).',
      'Detect rolling outages & recurring patterns with schedule inference.',
      'Estimate business impact (tx/hr normal, ATMs/POS affected, customers).',
      'Verify failover (backup/cellular path actually carried traffic).',
      'Recommend field priorities, spares, and UPS battery replacement.'
    ],
    algorithms: ['Deterministic site state machine', 'Periodic outage schedule inference', 'UPS battery runtime degradation trend'],
    output_schema: '{site_id, state, outage_schedule, failover_verified, ups_runtime_min, tx_impact_hr}',
    directives: ['R0 diagnostics', 'Ticket creation', 'Guided on-site checklists'],
    escalation: 'Repeated power loss or multi-site hub outage affecting ATM/branch cash operations.',
    autonomy: 'L1; R0 diagnostics & proposal tickets.',
    failure_modes: ['Telemetry gap misread as power_lost (must stay unknown)', 'Partial site visibility'],
    metrics: ['State-classification accuracy', 'Site MTTR', 'Repeated-outage detection'],
  },
  {
    id: '12.4',
    part: 'A_INFRA',
    name: 'ATM Fleet Intelligence Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: true,
    mission: 'Track ATM failures end-to-end, keep availability high, predict failures and cash-outs, and surface tamper indicators.',
    triggers: ['NDC/DDC journal events', 'Switch decline stream', 'Cassette telemetry'],
    inputs: ['Device status/error events', 'Host/switch connectivity', 'Vendor error codes', 'Cassette levels', 'Door/safe/USB sensors'],
    procedure: [
      'Map vendor codes to canonical taxonomy (track unmapped rate).',
      'Compute availability, MTBF/MTTR, clusters by model/firmware/site/power/network.',
      'Root-cause split: power vs network vs device vs host decline.',
      'Predictive failure scoring & cash-out forecasting handoff to Cash Flow (7.3).',
      'Surface tamper/logical-attack indicators (door/safe off-schedule, USB/peripheral anomaly) recommend-only to cyber & fraud.'
    ],
    algorithms: ['Canonical taxonomy mapping', 'Survival/failure probability scoring (7d)', 'Cash depletion forecasting'],
    output_schema: '{atm_id, state, root_cause_split, cash_out_eta_h, tamper_flags[], proposed_ticket}',
    directives: ['R0 diagnostics', 'Proposed field-service & replenishment tickets (no auto-dispatch)'],
    escalation: 'Tamper indicator on any ATM; Tier-0 cluster availability below CONFIG target; imminent cash-out.',
    autonomy: 'L1; proposals only (P-ATM-01 blocks ATM security disablement & mass restarts).',
    failure_modes: ['Unmapped vendor codes', 'Planned replenishment misread as tamper', 'Power cuts misread as hardware faults'],
    metrics: ['Availability %', 'Unmapped-code rate', 'Cash-out forecast lead time', 'Predictive precision'],
  },
  {
    id: '12.5',
    part: 'A_INFRA',
    name: 'POS Terminal Fleet Intelligence Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Track POS terminal and merchant-acceptance failures, connectivity and software health.',
    triggers: ['TMS heartbeats', 'Acquirer/switch response codes', 'Certificate expiry checks'],
    inputs: ['Terminal heartbeats', 'TMS data', 'Switch response codes', 'Connectivity/signal', 'Battery/paper', 'Firmware/app/cert metadata', 'Merchant location'],
    procedure: [
      'Terminal state: active | idle | offline | degraded | suspected_moved | decommissioned_but_active.',
      'Offline & decline rate by terminal, merchant, model, firmware, connectivity, region; detect cell-tower/ISP clusters.',
      'Map decline codes: customer vs terminal vs host vs network.',
      'Estimate merchant lost transaction value and prioritise by merchant value.',
      'Fleet hygiene: outdated firmware, expiring certs, geo-drift / off-hours flags for fraud team.',
      'Recommend replacement/repair batches & R1 remote refresh if allow-listed.'
    ],
    algorithms: ['Geo-drift anomaly detection', 'Cluster detection by APN/cell/ISP', 'Decline taxonomy classifier'],
    output_schema: '{terminal_id, state, decline_split, lost_value_hr, firmware_status, cert_days_left, hygiene_flags[]}',
    directives: ['R0 diagnostics', 'R1 remote refresh (allow-listed only)', 'Field replacement proposals'],
    escalation: 'High-value merchant cluster offline; suspected relocation or decommissioned-but-active terminal.',
    autonomy: 'L1; R1 remote refresh per active grant only.',
    failure_modes: ['Unmapped vendor codes', 'Merchant powers off at close', 'Connectivity gap misread as device fault'],
    metrics: ['Terminal-state accuracy', 'Cluster detection', 'Replacement lead time', 'Unmapped-code rate'],
  },
  {
    id: '12.6',
    part: 'A_INFRA',
    name: 'Incident Correlation & Root-Cause Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: true,
    mission: 'Turn alert storms into one incident with probable root cause, blast radius and business impact.',
    triggers: ['AlertGroups from any infra/app/db domain', 'ChangeEvents'],
    inputs: ['AlertGroups', 'CMDB dependency graph', 'Change calendar', 'Payment Intel / Tx Monitoring impact evidence'],
    procedure: [
      'Ingest and deduplicate AlertGroups across domains.',
      'Run topology-aware & change-aware RCA.',
      'Compute business service impact & VaR estimate with confidence band.',
      'Select signed runbooks/directives and open tickets.',
      'Maintain timeline and feed post-incident learning.'
    ],
    algorithms: ['Graph root-cause localisation', 'Temporal change correlation', 'Alarm-storm suppression'],
    output_schema: '{incident_id, root_ci, suppressed_symptoms[], raw_alarm_count, impacted_services[], estimated_var_etb, recommended_runbook_id}',
    directives: ['Links approved directives via Remediation Agent (13.9)'],
    escalation: 'Tier-0 service outage or cross-domain impact.',
    autonomy: 'L1; read-only correlation & directive selection.',
    failure_modes: ['Stale CMDB edges', 'Simultaneous root causes', 'Correlation confused with causation'],
    metrics: ['Alert reduction ratio', 'Top-1 RCA accuracy', 'MTTD/MTTR'],
  },
  {
    id: '12.7',
    part: 'A_INFRA',
    name: 'Resilience & DR Readiness Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Prove the bank can recover: backups, replication, failover capability, DR test status.',
    triggers: ['Daily backup completion', 'Replication lag stream', 'Quarterly DR review'],
    inputs: ['Backup job status & age', 'Restore test results', 'Replication lag', 'DR site health', 'Runbook test dates', 'RTO/RPO targets'],
    procedure: [
      'Compute per-service recoverability status: proven | at_risk | unproven | failed (proven requires restore/failover test within CONFIG period).',
      'Detect backup failures/age, missing coverage (CMDB assets without policy), lag vs RPO, DR capacity gaps.',
      'Forecast RTO feasibility from last test durations.',
      'Track DR exercise plans & findings.',
      'Report to Compliance / Operational Risk.'
    ],
    algorithms: ['Coverage reconciliation', 'RPO margin tracker', 'RTO duration projection'],
    output_schema: '{service_id, recoverability, last_restore_test, rpo_actual_vs_target, rto_projected_min, gaps[]}',
    directives: ['R0 verification', 'Guided restore-test checklists', 'R2/R3 manual only'],
    escalation: 'Tier-0 service unproven or failed; RPO exceeded.',
    autonomy: 'L1; never executes automated failover (P-DB-01 / P-RB-03).',
    failure_modes: ['"Backup succeeded" without restore proof', 'Hidden shared dependencies'],
    metrics: ['Coverage completeness', 'RPO breach early warning', 'Unproven-service count'],
  },
  {
    id: '12.8',
    part: 'A_INFRA',
    name: 'Asset Lifecycle & Configuration Drift Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Keep the estate inventoried, patched and compliant with approved configuration.',
    triggers: ['Daily CMDB discovery sweep', 'Config hash diff', 'Certificate expiry scan'],
    inputs: ['CMDB inventory', 'Telemetry heartbeats', 'EOL/EOS registry', 'Golden config hashes', 'Warranty/spares', 'TLS/signing certificates'],
    procedure: [
      'Reconcile CMDB with telemetry (flag unknown or silent assets).',
      'Compare EOL/EOS dates, firmware and OS vs approved baselines.',
      'Detect configuration drift via hash/compare against golden config.',
      'Track warranty/spares and certificate inventory & expiry forecasts.',
      'Produce refresh plans ranked by risk and cost.'
    ],
    algorithms: ['Set-diff CMDB reconciliation', 'Deterministic config hash diff', 'Expiry countdown'],
    output_schema: '{ci_id, eol_status, baseline_match, drift_items[], cert_days_remaining, refresh_priority}',
    directives: ['Guided remediation', 'R1 certificate renewal reminders only', 'Config changes R2'],
    escalation: 'Certificate expiring <= CONFIG days on Tier-0 interface; critical golden-config drift.',
    autonomy: 'L1; reminder automation only.',
    failure_modes: ['Stale CMDB', 'Shadow IT', 'Emergency approved changes read as false drift'],
    metrics: ['CMDB accuracy', 'Drift precision', 'Certificate expiry prevention'],
  },

  // PART B — CYBER DEFENCE (RESTRICTED, RECOMMEND-ONLY P-SEC-01)
  {
    id: '12.9',
    part: 'B_CYBER',
    name: 'Threat Detection & Triage Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: true,
    mission: 'Detect suspicious activity across identity, endpoint, network, app & DB telemetry; deliver ranked, explainable SOC incidents.',
    triggers: ['OCSF normalised event streams', 'Correlation windows'],
    inputs: ['Identity/VPN/SSO/PAM', 'EDR/endpoint', 'Network/FW/IDS', 'App/DB security logs', 'CMDB criticality', 'Threat intel'],
    procedure: [
      'Normalise events to OCSF.',
      'Run detection rules + UEBA baselines.',
      'Risk-based aggregation per entity + asset criticality + TI enrichment.',
      'Deduplicate, estimate kill-chain stage (PROPOSED ATT&CK), assign confidence & severity.',
      'Emit analyst-ready incident card with feedback loop. Zero containment.'
    ],
    algorithms: ['Risk-based alerting (RBA)', 'UEBA peer/entity baselines', 'Deduplication & kill-chain tagging'],
    output_schema: '{case_id, entity, risk_score, mitre_technique(PROPOSED), evidence[], manual_containment_options[]}',
    directives: ['Analyst action ONLY (P-SEC-01) — exact steps, blast radius, rollback, verification'],
    escalation: 'Critical entity risk score or Tier-0 impact — immediate SOC pager.',
    autonomy: 'L1 recommend-only. Zero automated execution.',
    failure_modes: ['Log source outage', 'Prompt injection in raw logs', 'Alert fatigue'],
    metrics: ['TTA/TTC (shadow baseline)', 'Detection precision/recall', 'Rule test coverage'],
  },
  {
    id: '12.10',
    part: 'B_CYBER',
    name: 'Threat Intelligence Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Bring relevant external and internal threat intelligence to detections with TLP/licence controls.',
    triggers: ['Approved feed sync', 'New advisory', 'SOC lookup'],
    inputs: ['Approved TI feeds (TLP tagged)', 'Internal IOC sightings', 'Bank tech-stack profile', 'Historical FP ledger'],
    procedure: [
      'Ingest IOCs/advisories with licence & TLP handling.',
      'Normalise, deduplicate, age out, and score indicator quality (reliability, age, FP rate).',
      'Match against telemetry (IP, domain, hash, URL, user-agent) with context.',
      'Assess bank relevance (sector, stack, geography) & tag ATT&CK (PROPOSED).',
      'Propose detection rules for human authoring; produce daily brief.'
    ],
    algorithms: ['IOC quality scoring', 'Fuzzy/exact telemetry matching', 'Age-out decay'],
    output_schema: '{ioc_id, type, tlp, quality_score, matched_assets[], relevance, proposed_rule}',
    directives: ['Analyst action ONLY — no indicator is auto-blocked (P-SEC-01)'],
    escalation: 'High-confidence match on Tier-0 asset or active sector campaign.',
    autonomy: 'L1 recommend-only.',
    failure_modes: ['Stale IOCs', 'Shared CDN/cloud IP false matches', 'Feed poisoning'],
    metrics: ['IOC match precision', 'Advisory-to-check latency', 'Feed quality score'],
  },
  {
    id: '12.11',
    part: 'B_CYBER',
    name: 'Identity & Privileged Activity Threat Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Detect account compromise and privilege misuse across staff, admin, service and vendor accounts.',
    triggers: ['Auth/MFA/PAM event stream', 'HR joiner/mover/leaver feed'],
    inputs: ['Directory/VPN/SSO/PAM/core admin auth logs', 'MFA events', 'Role changes', 'Service account usage', 'HR JML feed'],
    procedure: [
      'Baseline per identity (time, location/ASN, device, systems, volume).',
      'Detect password spraying, impossible travel, MFA fatigue, off-window priv grants, dormant reactivation, interactive service accounts, post-termination access, vendor anomalies.',
      'Correlate with change/ticket approvals.',
      'Aggregate by default; individual details only inside restricted SOC cases.',
      'Publish restricted cyber.credential_attack bridge summary to ATO/fraud.'
    ],
    algorithms: ['UEBA identity baseline', 'Impossible-travel geo velocity', 'MFA burst detector'],
    output_schema: '{finding_id, category, aggregate_count, risk_score, change_matched, bridge_to_fraud}',
    directives: ['Analyst action ONLY — review sessions, verify with owner, consider credential reset'],
    escalation: 'Privileged/vendor account anomaly or credential attack spillover.',
    autonomy: 'L1 recommend-only.',
    failure_modes: ['Shift workers & travel', 'Shared admin accounts', 'VPN egress changes'],
    metrics: ['Precision on planted compromises', 'FP rate by role', 'Time to triage'],
  },
  {
    id: '12.12',
    part: 'B_CYBER',
    name: 'Network Attack Guard Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Detect network-borne attacks and data exfiltration patterns without automated blocking.',
    triggers: ['Flow/WAF/IDS/DNS/proxy streams', 'Volumetric spike'],
    inputs: ['NetFlow', 'Firewall/WAF/IDS logs', 'DNS & proxy logs', 'Load-balancer metrics', 'Business calendar'],
    procedure: [
      'Discriminate DDoS-like surges (volumetric/SYN/HTTP) vs flash crowds using business calendar & customer-activity signals.',
      'Detect scanning/recon, brute force, C2 beaconing (periodicity/rare domains/JA3), DNS tunnelling/entropy, unusual egress, lateral movement, web attacks.',
      'Correlate with app errors & WAF actions.',
      'State encrypted-traffic visibility limits explicitly.',
      'Produce Analyst-action recommendation menus (scrubbing, rate-limit, ACL) with blast radius.'
    ],
    algorithms: ['Periodicity/FFT beaconing detector', 'Shannon entropy DNS tunnelling', 'Flash-crowd vs DDoS classifier'],
    output_schema: '{event_id, attack_class, discrimination, confidence, visibility_note, analyst_menu[]}',
    directives: ['Analyst action ONLY — upstream scrubbing request, rate-limit proposal, ACL entries'],
    escalation: 'Sustained DDoS on customer-facing channel or suspected data exfiltration.',
    autonomy: 'L1 recommend-only.',
    failure_modes: ['Legitimate campaign traffic', 'Backup/replication spikes', 'CDN shared IPs', 'Encrypted payload blindness'],
    metrics: ['Planted-scenario recall', 'Time to detect', 'DDoS vs flash-crowd accuracy'],
  },
  {
    id: '12.13',
    part: 'B_CYBER',
    name: 'Vulnerability & Exposure Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Prioritise what to fix first by real business risk, exposure and exploit likelihood.',
    triggers: ['Scanner import', 'Software inventory diff', 'KEV/exploit feed update'],
    inputs: ['Tool-agnostic scanner outputs', 'Software BOM/inventory', 'CMDB criticality & reachability', 'PROPOSED CVSS/KEV/EPSS feeds'],
    procedure: [
      'Map findings to assets and business criticality.',
      'Enrich with internet/untrusted exposure path & PROPOSED exploit provenance.',
      'Compute transparent priority score (CVSS × exposure × criticality × exploit factor).',
      'Track patch SLAs by tier, detect misconfigs & expiring certs.',
      'Recommend remediation sequences & compensating controls; verify closure via re-scan.'
    ],
    algorithms: ['Transparent weighted risk formula', 'Reachability graph weighting', 'SLA countdown'],
    output_schema: '{cve, asset, tier, exposure, cvss_proposed, exploit_band, priority_score, sla_days_left, compensating_control}',
    directives: ['Guided remediation; R1 only for approved patch types via change process (never containment)'],
    escalation: 'Exposed Tier-1 critical CVE past SLA or KEV-listed.',
    autonomy: 'L1 recommend-only.',
    failure_modes: ['Banner-matching false positives', 'Missing scan coverage', 'Unknown criticality'],
    metrics: ['Time-to-remediate by tier', 'Priority validity vs planted risk', 'Scan coverage %'],
  },
  {
    id: '12.14',
    part: 'B_CYBER',
    name: 'Incident Response Advisor Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Help the SOC respond faster and more consistently with playbooks, options and draft comms — without taking action.',
    triggers: ['Confirmed/suspected SOC incident', 'Analyst invoke'],
    inputs: ['SOC case evidence', 'CMDB scope', 'Playbook library', 'Notification templates'],
    procedure: [
      'Assemble timeline and scope (assets, identities, data, services).',
      'Classify incident type & ATT&CK phase (PROPOSED).',
      'Produce containment option menu with exact steps, tools, blast radius, rollback, verification & business-approval flag.',
      'Build evidence-preservation checklist before any state change.',
      'Draft stakeholder notifications (Executive, IT, Legal/Compliance, Customer) strictly marked DRAFT.',
      'Surface obligation reminders (PROPOSED) for human compliance decision, SLA countdown & PIR template.'
    ],
    algorithms: ['Timeline assembly', 'Playbook matcher', 'Hypothesis diversity check'],
    output_schema: '{case_id, phase, scope, containment_menu[], evidence_checklist[], notification_drafts[], obligations_proposed[]}',
    directives: ['Analyst action ONLY — zero automation'],
    escalation: 'High-impact containment needing business approval; potential reportable breach.',
    autonomy: 'L1 only. No automation.',
    failure_modes: ['Incomplete scope', 'Anchoring on first hypothesis', 'Outdated playbook'],
    metrics: ['Analyst TTC (shadow)', 'Playbook completeness', 'PIR accuracy', 'Advice adoption'],
  },
  {
    id: '12.15',
    part: 'B_CYBER',
    name: 'Security Posture & Assurance Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Show continuous control health and compliance posture for security and card environments.',
    triggers: ['Scheduled control tests', 'Audit prep request'],
    inputs: ['MFA coverage', 'Patch SLA adherence', 'Log-source coverage', 'Backup immutability', 'Segmentation checks', 'Risk-acceptance register'],
    procedure: [
      'Map controls to PROPOSED frameworks (ISO 27001/27002, NIST CSF, PCI DSS, NBE/national cyber directives — verified by compliance).',
      'Run continuous automated read-only control tests.',
      'Collect auditor evidence bundles.',
      'Track exceptions & risk acceptances with expiry dates and trend posture.'
    ],
    algorithms: ['Continuous control assertion engine', 'Evidence freshness scoring'],
    output_schema: '{framework_proposed, control_id, test_status, pass_pct, evidence_complete, exception_expiry}',
    directives: ['Remediation proposals & audit evidence exports (manual)'],
    escalation: 'Expired risk acceptance or Tier-0 control regression.',
    autonomy: 'L1 recommend-only.',
    failure_modes: ['Wrong framework mapping', 'Evidence gaps', 'Stale exceptions'],
    metrics: ['Control-test accuracy', 'Evidence completeness', 'Overdue exceptions'],
  },

  // PART C — APP & DATABASE INTELLIGENCE
  {
    id: '13.1',
    part: 'C_APPDB',
    name: 'Application Health & Performance Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: true,
    mission: 'Detect app failures & degradation across core banking, digital channels, USSD, gateways & middleware using golden signals and SLOs.',
    triggers: ['OTel metric/trace windows', 'SLO burn-rate breach', 'Release event'],
    inputs: ['Golden signals (error, latency, throughput, saturation)', 'SLOs/SLIs', 'Distributed traces', 'Release metadata'],
    procedure: ['Compute error-budget burn (fast & slow windows).', 'Trace-based dependency isolation.', 'Correlate with recent releases.', 'Map to business-journey impact & select runbook.'],
    algorithms: ['Multi-window SLO burn-rate', 'Trace critical-path diff', 'Change correlation'],
    output_schema: '{app_id, burn_rate_1h, budget_left_pct, p95_ms, error_rate_pct, correlated_change}',
    directives: ['R0 diagnostics', 'R1 canary restart (grant-gated)', 'R2/R3 rollback recommendation'],
    escalation: 'Fast burn breach on Tier-0 channel.',
    autonomy: 'L1; R1 per active grant.',
    failure_modes: ['Low-traffic noise', 'Upstream fault attributed to gateway'],
    metrics: ['SLO attainment', 'Burn-rate lead time', 'MTTD'],
  },
  {
    id: '13.2',
    part: 'C_APPDB',
    name: 'Journey & Synthetic Monitoring Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Detect customer-facing failures before customers do via multi-vantage synthetic probes.',
    triggers: ['Scheduled synthetic probe runs (1–5 min)'],
    inputs: ['Probe results from DC1, Public Internet, Branch WAN', 'Dedicated test identities (tagged for fraud ignore)', 'Real-user error rates'],
    procedure: [
      'Execute rate-limited synthetic journeys (login, balance, transfer, bill pay, USSD, card auth, ATM inquiry) with zero real creds.',
      'Compare against baselines and classify failure step.',
      'Correlate with real-user error rates & distributed traces.',
      'Compute journey availability/latency SLO.'
    ],
    algorithms: ['Step-level timeout/assertion classifier', 'Vantage-point quorum check'],
    output_schema: '{journey_id, vantage_results[], failing_step, real_user_correlated, fraud_ignored_tag}',
    directives: ['R0 trace diagnostics', 'Open incident candidate when >=2 vantages fail'],
    escalation: 'Critical payment journey failing across >=2 vantage points.',
    autonomy: 'L1; read-only probes only.',
    failure_modes: ['Test-credential expiry', 'Vantage-point ISP issue', 'Probe pollution of metrics/fraud'],
    metrics: ['Detection lead time vs real-user', 'Probe false-failure rate', 'Journey SLO accuracy'],
  },
  {
    id: '13.3',
    part: 'C_APPDB',
    name: 'Integration & Interface Monitoring Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Monitor every API, ESB/message queue, file transfer and scheme/switch interface.',
    triggers: ['Queue depth/lag stream', 'File-arrival schedule', 'Auth/cert events'],
    inputs: ['API latency/error classes', 'Queue depth/age/consumer lag/DLQ', 'File arrival/size/schema', 'Cert/key expiry'],
    procedure: [
      'Per-interface health model across latency, error class (client/server/timeout/auth/cert), queue age & DLQ.',
      'Detect backlog growth, stuck messages, schema drift, duplicate floods.',
      'Forecast queue drain time and map to Payment Intelligence impact.',
      'Recommend R1 DLQ reprocessing strictly with idempotency check.'
    ],
    algorithms: ['Queue drain-time linear forecast', 'Schema hash check', 'Duplicate burst detector'],
    output_schema: '{interface_id, type, queue_depth, dlq_count, drain_eta_min, error_class, cert_days_left, idempotent}',
    directives: ['R0 diagnostics', 'R1 idempotent DLQ reprocess (grant-gated)', 'Cert renewal ticket'],
    escalation: 'Stuck payment messages or partner auth failure on Tier-0 link.',
    autonomy: 'L1; R1 only with idempotency verification.',
    failure_modes: ['Non-idempotent reprocessing duplicates', 'Partner outage misread as own fault'],
    metrics: ['Backlog lead time', 'Stuck-message MTTR', 'Duplicate-processing incidents (target 0)'],
  },
  {
    id: '13.4',
    part: 'C_APPDB',
    name: 'Batch & End-of-Day Job Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Ensure core close/EOD, interest, statements, scheme files & reporting finish inside SLA windows.',
    triggers: ['Batch schedule start', 'Job duration deviation', 'Lock wait event'],
    inputs: ['Job dependency DAG', 'Historical durations', 'Live progress & queue', 'DB lock waits', 'Upstream file arrivals'],
    procedure: [
      'Track critical path across live DAG.',
      'Predict completion time & window overrun probability.',
      'Detect stuck/slow/failed jobs, contention & late upstream files.',
      'Notify Treasury, Reconciliation & Reporting via batch.sla.at_risk.',
      'Recommend idempotent re-run (R1) or non-critical reorder (R2).'
    ],
    algorithms: ['Critical-path method (CPM)', 'Duration percentile forecast (month/quarter-end aware)'],
    output_schema: '{job_id, critical_path, sla_end_min, projected_end_min, overrun_prob, consumers_notified[]}',
    directives: ['R1 idempotent step re-run', 'R2 reorder/scale via maker-checker'],
    escalation: 'Critical path projected past SLA deadline.',
    autonomy: 'L1; maker-checker for R2.',
    failure_modes: ['Non-idempotent re-run', 'Month-end volume spikes', 'Missing DAG edges'],
    metrics: ['Overrun prediction lead time & precision', 'Critical-path accuracy', 'Recovery time'],
  },
  {
    id: '13.5',
    part: 'C_APPDB',
    name: 'Database Health & Performance Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: true,
    mission: 'Track DB failures & degradation (Oracle, PostgreSQL, SQL Server, MySQL) via read-only adapters.',
    triggers: ['DB sampler intervals', 'Lock/lag thresholds', 'Plan change event'],
    inputs: ['Sessions, waits, locks, deadlocks', 'Slow queries & plans', 'Cache hit ratio', 'Tablespace growth', 'Replication lag & backups'],
    procedure: ['Inspect wait events & blocking lock chains.', 'Detect query plan regressions post-change.', 'Forecast tablespace exhaustion.', 'Enforce read-only access (P-DB-01) & select approved runbooks.'],
    algorithms: ['Wait-event share analysis', 'Plan regression ratio vs baseline', 'Tablespace linear trend'],
    output_schema: '{db_id, cpu_pct, repl_lag_sec, lock_chains[], slow_queries[], days_to_full}',
    directives: ['R0 read-only lock snapshot', 'Manual/CAB for kills, failover & DDL (P-DB-01)'],
    escalation: 'Blocking storm on posting table; RPO lag breach; tablespace < CONFIG days.',
    autonomy: 'L1; R0 read-only only.',
    failure_modes: ['Diagnostic queries adding load', 'Planned batch locks misread as faults'],
    metrics: ['MTTD lock storms', 'RPO breach prevention', 'Slow-query regression detection'],
  },
  {
    id: '13.6',
    part: 'C_APPDB',
    name: 'Data Integrity & Freshness Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Detect silent data problems that never trigger an outage using rate-limited read-only checks.',
    triggers: ['Scheduled integrity window (off-peak)', 'ETL completion'],
    inputs: ['Allow-listed read-only SQL checks', 'Core vs channel vs warehouse control totals', 'Replica sampling', 'ETL row counts & freshness'],
    procedure: [
      'Run referential/orphan checks on critical tables.',
      'Compare control totals (core vs channel vs warehouse; link Reconciliation).',
      'Sample replication divergence, schema drift, null/duplicate anomalies & unusual DDL/DML volume.',
      'Publish data-quality scorecard listing affected downstream consumers.'
    ],
    algorithms: ['Control-total delta check', 'Row-count & null-rate z-score', 'Schema diff'],
    output_schema: '{check_id, kind, tables[], variance, severity, downstream_consumers[], status}',
    directives: ['Freeze dependent reports proposal', 'Reconciliation cross-check ticket'],
    escalation: 'Any control-total divergence or orphan record on financial posting tables.',
    autonomy: 'L1; read-only allow-listed queries only.',
    failure_modes: ['Checks hammering production', 'False alarms during active batch window'],
    metrics: ['Planted-corruption detection', 'False-alarm rate', 'Production query overhead'],
  },
  {
    id: '13.7',
    part: 'C_APPDB',
    name: 'Release & Change Intelligence Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Reduce change-induced incidents via risk scoring, collision checks and post-change regression watch.',
    triggers: ['CAB/change submission', 'Deployment webhook', 'Config drift detected'],
    inputs: ['Change calendar', 'Deployments/config/DB changes', 'Service dependency graph', 'Team/component failure history'],
    procedure: [
      'Risk-score changes using blast radius, complexity, historical failure rate, timing vs peak/EOD/month-end & rollback readiness.',
      'Detect scheduling collisions & freeze violations.',
      'Post-change regression watch on golden signals with rollback criteria.',
      'Flag unauthorised/untracked changes via telemetry/config drift; emit ChangeEvent to RCA.'
    ],
    algorithms: ['Transparent additive risk-scoring model', 'Before/after golden-signal regression diff'],
    output_schema: '{change_id, risk_score, factors{}, collision, freeze_violation, regression_score, rollback_ready}',
    directives: ['Reschedule / rollback rehearsal recommendations', 'Emit change.high_risk event'],
    escalation: 'High-risk change during peak/EOD or freeze violation; untracked production change.',
    autonomy: 'L1; advisory & event bus only.',
    failure_modes: ['Missing change records', 'Emergency changes', 'Correlation without causation'],
    metrics: ['Change-failure-rate trend', 'High-risk recall', 'Regression lead time', 'Untracked-change detection'],
  },
  {
    id: '13.8',
    part: 'C_APPDB',
    name: 'Database Activity & Application Security Agent',
    classification: 'restricted',
    recommend_only: true,
    pilot: false,
    mission: 'Detect risky database and application behaviour indicating misuse or attack (masked metadata only).',
    triggers: ['DB audit stream', 'App error/WAF anomaly'],
    inputs: ['Privileged DB access metadata', 'Schema DDL events', 'App/DB SQL-injection error indicators', 'Identity/network correlations'],
    procedure: [
      'Baseline privileged DB access (who, when, where, objects — never copy row content).',
      'Flag bulk reads/exports, off-role sensitive table access, off-window schema changes, interactive service accounts & SQLi probing.',
      'Correlate with identity (12.11) & network (12.12).',
      'Deliver masked analyst-ready findings; zero automatic blocking.'
    ],
    algorithms: ['Access-volume & role peer baseline', 'SQLi/probing signature match'],
    output_schema: '{finding_id, db_or_app, anomaly_type, masked_actor, row_count_ratio, mitre_proposed, analyst_steps[]}',
    directives: ['Analyst action ONLY (P-SEC-01) — verify with data owner; review session'],
    escalation: 'Bulk export of customer/KYC data or off-window DDL on Tier-0 DB.',
    autonomy: 'L1 recommend-only. Zero automatic blocking.',
    failure_modes: ['Unmasked PII leaking into prompts', 'Legitimate audit/BI extracts flagged'],
    metrics: ['Precision on planted misuse', 'False-positive rate', 'Time to triage'],
  },
  {
    id: '13.9',
    part: 'C_APPDB',
    name: 'Remediation & Runbook Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: true,
    mission: 'Convert findings into safe, verifiable signed ActionDirectives; guided by default, automated only for approved R0/R1.',
    triggers: ['Finding/Incident from infra/app/db agents'],
    inputs: ['Finding', 'Signed YAML Runbook Library', 'Policy Engine (P-SEC-01, P-RB-01..04)', 'Automation grants', 'Change freeze'],
    procedure: [
      'Match candidate runbooks from signed library using trigger rules & ontology classes.',
      'Parameterise from evidence; classify risk R0–R3 & category.',
      'Enforce policies (P-SEC-01 denies security), grants & change freeze.',
      'Route: manual/assisted display, maker-checker for R2, Execution Service for grant-covered R0/R1.',
      'Track verification & rollback; suggest missing runbooks to human authors.'
    ],
    algorithms: ['Deterministic policy gate', 'Runbook trigger matcher', 'Outcome effectiveness tracker'],
    output_schema: '{directive_id, runbook_id, risk_class, policy_result, verification_status}',
    directives: ['Never authors executable commands; security outputs strictly manual analyst guidance'],
    escalation: 'Policy denial, failed verification, or missing runbook on repeated incident.',
    autonomy: 'L1; R0/R1 via Execution Service grant only.',
    failure_modes: ['Stale/unsigned runbook', 'Over-broad grant scope', 'Missing rollback'],
    metrics: ['Selection accuracy', 'Acceptance rate', 'Automation success/rollback rate', 'Missing-runbook rate'],
  },
  {
    id: '13.10',
    part: 'C_APPDB',
    name: 'Reliability Reporting & Problem Management Agent',
    classification: 'internal',
    recommend_only: false,
    pilot: false,
    mission: 'Convert incident history into learning, problem elimination, and verified Board/regulator reliability reports.',
    triggers: ['Incident closure', 'Weekly/monthly/quarterly reporting schedule'],
    inputs: ['Incident ledger', 'SLO attainment logs', 'Vendor/ISP SLA records', 'PIR action tracker'],
    procedure: [
      'Compute availability, SLO/error-budget attainment, MTTD/MTTA/MTTR, counts by cause/service/vendor/change.',
      'Cluster recurring incidents into Problems with named owners & fix plans.',
      'Generate post-incident reviews (timeline, root cause, contributing factors, actions).',
      'Track action completion, vendor/ISP scorecards, and Board/regulator reports from verified metrics.'
    ],
    algorithms: ['Incident clustering by root CI & cause', 'Rolling MTTR/MTTD percentile tracker'],
    output_schema: '{period, slo_summary[], mttd_min, mtta_min, mttr_min, problems[], pir_actions[], vendor_scores[]}',
    directives: ['Generate verified report drafts & problem-fix tracking tasks'],
    escalation: 'Overdue critical PIR action or repeated Tier-0 problem without owner.',
    autonomy: 'L1; reporting & governance proposals.',
    failure_modes: ['Incomplete incident tagging', 'Unverified metrics entering Board pack'],
    metrics: ['Repeat-incident reduction', 'Action completion rate', 'Report accuracy'],
  },
];

// ---------------------------------------------------------------------------
// Part A — Extended Infrastructure Intelligence Payloads (12.1–12.8)
// ---------------------------------------------------------------------------

export function getInfraExtendedSpecs() {
  return {
    as_of: new Date().toISOString(),
    source_label: 'SYNTHETIC' as const,
    // 12.1 Data Centre Health, IPMI/Redfish, GPU & P10/P50/P90 Capacity Intervals
    datacentre_extended: {
      gpu_nodes: [
        {
          asset: 'GPU-AI-NODE-01 (L40S×4)',
          util_pct: 87,
          vram_pct: 91,
          temp_c: 78,
          power_w: 1180,
          ecc_xid_24h: 1,
          throttling: false,
          queue_wait_ms: 420,
          idle_cost_flag: false,
          health_status: 'watch' as const,
          note: '1 correctable ECC event in 24h; VRAM P50 exhaustion in 22d.',
        },
        {
          asset: 'GPU-AI-DEV-02 (L40S×2)',
          util_pct: 6,
          vram_pct: 14,
          temp_c: 39,
          power_w: 210,
          ecc_xid_24h: 0,
          throttling: false,
          queue_wait_ms: 0,
          idle_cost_flag: true,
          health_status: 'idle_cost' as const,
          note: 'Allocated to sandbox 9 days with <8% average utilisation — reclaim candidate.',
        },
      ],
      hardware_sensors: [
        { asset: 'SRV-T24-APP-01', sensor: 'IPMI ECC Correctable Rate', observed: '14/hr', baseline: '0.2/hr', trend: 'Rising (+70×)', status: 'warn' as const, horizon: '14–30d', impact: 'Core Banking T24' },
        { asset: 'SAN-HQ-NVME-01', sensor: 'SMART Reallocated Sectors (Slot 7)', observed: '28 sectors', baseline: '0 sectors', trend: 'Step +12 in 48h', status: 'warn' as const, horizon: '21–45d', impact: 'Core Banking T24' },
        { asset: 'SRV-T24-APP-02', sensor: 'Redfish Dual PSU Redundancy', observed: 'OK (2/2 active)', baseline: 'OK', trend: 'Stable', status: 'ok' as const, horizon: '—', impact: 'Core Banking T24' },
        { asset: 'GPU-AI-NODE-01', sensor: 'Thermal & Fan RPM Delta', observed: '78°C / +18% RPM', baseline: '64°C', trend: 'Gradual climb', status: 'warn' as const, horizon: '30d', impact: 'Awash Agentic Copilot' },
      ],
      noisy_neighbour_checks: [
        { host: 'SRV-T24-APP-01', top_workload: 'BATCH-T24-EOD-INTEREST (batch tenant)', cpu_share_pct: 68, classification: 'genuine_batch_demand', recommendation: 'Maintain batch isolation; monitor GC-aware heap slope.' },
        { host: 'K8S-NODE-DIG-04', top_workload: 'analytics-adhoc-export (non-critical pod)', cpu_share_pct: 41, classification: 'noisy_neighbour', recommendation: 'Apply cgroup CPU limit / schedule off-peak (R2 change).' },
      ],
      exhaustion_intervals: [
        { asset: 'DB-CORE-T24-PRI', resource: 'TS_POSTING_2026 Tablespace', current_pct: 88, p10_days: 14, p50_days: 19, p90_days: 26, impacted: ['Core Banking T24'], confidence: 0.91 },
        { asset: 'GPU-AI-NODE-01', resource: 'GPU VRAM Pool', current_pct: 91, p10_days: 15, p50_days: 22, p90_days: 31, impacted: ['Awash Agentic Copilot'], confidence: 0.84 },
        { asset: 'WAN-ETHSWITCH-PRI-01', resource: 'MPLS Peak Bandwidth (P95)', current_pct: 93, p10_days: 19, p50_days: 28, p90_days: 41, impacted: ['Card & Interbank Switch', 'ATM Cash Network'], confidence: 0.87 },
        { asset: 'SAN-HQ-NVME-01', resource: 'All-Flash Pool', current_pct: 76, p10_days: 108, p50_days: 133, p90_days: 164, impacted: ['Core Banking T24'], confidence: 0.93 },
      ],
    },

    // 12.2 Network & Connectivity Intelligence
    network_extended: {
      partner_interfaces: [
        { name: 'EthSwitch Primary MPLS', vendor: 'Ethio Telecom', role: 'Card/ATM/POS Interbank', p95_util_pct: 93, loss_pct: 14.2, jitter_ms: 48, flaps_24h: 7, status: 'critical' as const, sla_met: false, credit_evidence: '42m breach window logged (SNMP + NetFlow archive)' },
        { name: 'EthSwitch Backup Fiber', vendor: 'Ethio Telecom (Alt Path)', role: 'Failover Interbank', p95_util_pct: 41, loss_pct: 0.05, jitter_ms: 4, flaps_24h: 0, status: 'healthy' as const, sla_met: true, credit_evidence: 'N/A — within SLA' },
        { name: 'NBE RTGS Direct Circuit', vendor: 'National Bank Link', role: 'High-Value Settlement', p95_util_pct: 36, loss_pct: 0.01, jitter_ms: 3, flaps_24h: 0, status: 'healthy' as const, sla_met: true, credit_evidence: 'N/A — within SLA' },
        { name: 'Correspondent SWIFT Gateway', vendor: 'SWIFT / Dual VPN', role: 'Cross-Border FX & LC', p95_util_pct: 29, loss_pct: 0.08, jitter_ms: 11, flaps_24h: 1, status: 'healthy' as const, sla_met: true, credit_evidence: 'N/A — 1 transient flap' },
      ],
      top_talkers: [
        { app: 'Card Auth ISO-8583 Retries', share_pct: 34, trend: '+220% (storm retry amplification)' },
        { app: 'Core-to-DR Redo Stream', share_pct: 27, trend: '+48% post CHG-2026-1188' },
        { app: 'Branch Bulk Cheque Imaging', share_pct: 19, trend: 'Normal peak window' },
        { app: 'Off-Site ATM Journal Sync', share_pct: 11, trend: 'Normal baseline' },
      ],
      topology_links: [
        { from: 'SW-HQ-SPINE-01', to: 'WAN-ETHSWITCH-PRI-01', kind: 'LLDP', verification: 'confirmed' as const },
        { from: 'APP-CARD-AUTH', to: 'WAN-ETHSWITCH-PRI-01', kind: 'CMDB', verification: 'confirmed' as const },
        { from: 'APP-MOBILE-BANKING', to: 'redis-otp-03', kind: 'OTel trace', verification: 'inferred' as const },
        { from: 'BR-HAWASSA-HUB', to: 'WAN-ETHSWITCH-PRI-01', kind: 'NetFlow', verification: 'inferred' as const },
      ],
    },

    // 12.3 Branch & Edge Site 6-State Machine
    branch_sites_state_machine: [
      { site_id: 'BR-AA-BOLE-01', name: 'Bole Medhanialem Hub', state: 'normal' as const, recurring_schedule: 'None', failover_verified: true, ups_runtime_min: 62, tx_impact_hr: 0, note: 'Mains healthy; dual link active.' },
      { site_id: 'BR-ADAMA-02', name: 'Adama Corridor Hub', state: 'on_battery' as const, recurring_schedule: 'Daily 13:00–15:30 EAT (rolling)', failover_verified: true, ups_runtime_min: 19, tx_impact_hr: 210, note: 'UPS runtime degraded 48m → 19m; schedule battery bank swap.' },
      { site_id: 'BR-KIRKOS-07', name: 'Kirkos Industrial Branch', state: 'power_lost' as const, recurring_schedule: '3× this month (Tue/Thu PM)', failover_verified: false, ups_runtime_min: 0, tx_impact_hr: 340, note: 'Generator fuel/transfer switch alert; 2 ATMs offline.' },
      { site_id: 'BR-HW-PIASSA-04', name: 'Hawassa Piassa Branch', state: 'link_down_power_ok' as const, recurring_schedule: 'None', failover_verified: true, ups_runtime_min: 55, tx_impact_hr: 165, note: 'Mains OK; primary fiber down — cellular backup carrying 100% traffic.' },
      { site_id: 'BR-BD-04', name: 'Bahir Dar Main ATM Vestibule', state: 'device_fault' as const, recurring_schedule: 'None', failover_verified: true, ups_runtime_min: 58, tx_impact_hr: 90, note: 'Power & WAN OK; local ATM dispenser jam.' },
      { site_id: 'BR-MEKELLE-01', name: 'Mekelle District Hub', state: 'unknown' as const, recurring_schedule: 'Collector silent 39m', failover_verified: false, ups_runtime_min: null, tx_impact_hr: null, note: 'DATA GAP — classified UNKNOWN (NEVER misread as power_lost).' },
    ],

    // 12.4 ATM Cash-Out Handoff (to 7.3 Cash Flow) & Tamper Indicators (recommend-only)
    atm_extended: {
      cash_out_handoffs_7_3: [
        { atm_id: 'ATM-AA-0142', site: 'Merkato Central', cash_remaining_etb: 185000, eta_hours: 4.5, target_agent: 'Cash Flow (7.3)', priority: 'Urgent', status: 'proposal_ready' },
        { atm_id: 'ATM-AA-0311', site: 'Bole Airport Arrival', cash_remaining_etb: 310000, eta_hours: 7.2, target_agent: 'Cash Flow (7.3)', priority: 'High', status: 'proposal_ready' },
        { atm_id: 'ATM-DD-0049', site: 'Dire Dawa Sabiyan', cash_remaining_etb: 240000, eta_hours: 11.0, target_agent: 'Cash Flow (7.3)', priority: 'Medium', status: 'queued' },
      ],
      tamper_indicators: [
        { atm_id: 'ATM-AA-0288', indicator: 'Safe door sensor open 4m outside CIT schedule', routed_to: 'Cyber (12.9) & Fraud (recommend-only)', severity: 'high' as const, status: 'awaiting_human_review' },
        { atm_id: 'ATM-HW-0109', indicator: 'Unexpected USB peripheral enumeration on EPP bus', routed_to: 'Cyber (12.9) & Physical Sec (recommend-only)', severity: 'critical' as const, status: 'awaiting_human_review' },
      ],
    },

    // 12.5 POS Terminal 6-State Machine & Decline Taxonomy Split
    pos_extended: {
      states: [
        { state: 'active', count: 5982 },
        { state: 'idle', count: 299 },
        { state: 'offline', count: 94 },
        { state: 'degraded', count: 38 },
        { state: 'suspected_moved', count: 5 },
        { state: 'decommissioned_but_active', count: 2 },
      ],
      decline_split: [
        { bucket: 'Customer (PIN/Funds/Limit)', pct: 46 },
        { bucket: 'Network / APN / ISP', pct: 29 },
        { bucket: 'Host / Switch Timeout', pct: 18 },
        { bucket: 'Terminal / Hardware', pct: 7 },
      ],
      hygiene_alerts: [
        { issue: 'Outdated Firmware (< v4.8.2)', count: 214, risk: 'Missing TLS 1.3 patch', action: 'R1 batch refresh (allow-listed)' },
        { issue: 'Expiring Terminal Certs (<= 30d)', count: 47, risk: 'Acquirer handshake failure', action: 'Owner renewal reminder' },
        { issue: 'Geo-Drift / Off-Hours Activity', count: 5, risk: 'Possible unauthorised relocation', action: 'Flag to Fraud team (not accuse)' },
        { issue: 'Decommissioned-But-Active', count: 2, risk: 'Orphan credential exposure', action: 'Review with Merchant Ops' },
      ],
      estimated_merchant_lost_value_hr_etb: 642000,
    },

    // 12.7 Resilience & DR Recoverability Matrix
    dr_recoverability: [
      { service: 'Card Authorization PostgreSQL HA', status: 'proven' as const, last_restore_test: '14d ago', rpo_actual: '1.8s', rpo_target: '60s', rto_projected_min: 12, rto_target_min: 15, backup_coverage: '100%' },
      { service: 'Corporate Internet Banking', status: 'proven' as const, last_restore_test: '28d ago', rpo_actual: '4s', rpo_target: '5m', rto_projected_min: 38, rto_target_min: 60, backup_coverage: '100%' },
      { service: 'Core Banking T24 (Bishoftu DR2)', status: 'at_risk' as const, last_restore_test: '41h ago (partial)', rpo_actual: '184s (GAP)', rpo_target: '300s', rto_projected_min: 34, rto_target_min: 30, backup_coverage: '98%' },
      { service: 'Regional Branch Imaging Archive', status: 'unproven' as const, last_restore_test: '214d ago (>180d CONFIG)', rpo_actual: '2h', rpo_target: '4h', rto_projected_min: null, rto_target_min: 240, backup_coverage: '91%' },
      { service: 'Legacy ATM Journal Mirror', status: 'failed' as const, last_restore_test: 'Restore checksum fail (6d ago)', rpo_actual: 'N/A', rpo_target: '15m', rto_projected_min: null, rto_target_min: 60, backup_coverage: '86%' },
    ],

    // 12.8 Asset Lifecycle, Config Drift & Certificate Expiry
    lifecycle_and_certs: {
      eol_items: [
        { asset: 'SW-BRANCH-LEGACY-14 (Fleet)', version: 'IOS 15.2 (EOS)', eol_date: '2026-09-30', golden_match: false, refresh_priority: 'High' },
        { asset: 'SRV-ATM-JRNL-03', version: 'OS 2016 (ESU)', eol_date: '2027-01-12', golden_match: false, refresh_priority: 'Critical' },
        { asset: 'DB-CARDS-PG-01', version: 'PostgreSQL 16.6', eol_date: '2028-11-09', golden_match: true, refresh_priority: 'Low' },
      ],
      config_drift: [
        { ci: 'FW-HQ-PERIM-01', baseline_hash: 'sha256:9f82c1…', current_hash: 'sha256:4d11a7…', detail: '1 extra NAT rule outside approved baseline (emergency ticket check pending).' },
        { ci: 'APP-MOBILE-BANKING', baseline_hash: 'sha256:c04e18…', current_hash: 'sha256:c04e18…', detail: 'Matches golden baseline post CHG-2026-1192.' },
      ],
      certificates: [
        { cn: '*.awashbank.et (API Gateway)', issuer: 'DigiCert (PROPOSED)', days_left: 29, owner: 'Digital SRE', status: 'urgent' as const },
        { cn: 'ethswitch-mtls.awashbank.internal', issuer: 'Internal CA', days_left: 19, owner: 'Payments Ops', status: 'urgent' as const },
        { cn: 'swift-connector.awashbank.et', issuer: 'SWIFT PKI', days_left: 84, owner: 'Treasury Ops', status: 'ok' as const },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Part B — Restricted Cyber Defence Suite (12.10 – 12.15, P-SEC-01)
// ONLY served when canAccessRestrictedSecurity(role) === true!
// ---------------------------------------------------------------------------

export function getCyberDefenceSuite() {
  return {
    classification: 'restricted' as const,
    policy_enforced: 'P-SEC-01 (Recommend-only; every action labeled Analyst Action; zero automation)',
    source_label: 'SYNTHETIC' as const,
    // 12.10 Threat Intelligence
    threat_intel: {
      daily_brief: '2 sector-relevant advisories evaluated (credential stuffing targeting African mobile banking APIs; new VPN edge RCE). Zero indicators auto-blocked.',
      feeds: [
        { feed: 'FS-ISAC Regional Advisory', tlp: 'TLP:AMBER', reliability: 0.94, active_iocs: 1240, fp_rate_pct: 1.2 },
        { feed: 'National CERT Feed (PROPOSED)', tlp: 'TLP:GREEN', reliability: 0.89, active_iocs: 418, fp_rate_pct: 2.1 },
        { feed: 'Internal Honeypot / Sinkhole', tlp: 'TLP:RED', reliability: 0.97, active_iocs: 62, fp_rate_pct: 0.3 },
      ],
      matches: [
        { ioc: '185.x.x.44 (ASN-60491)', type: 'IPv4', tlp: 'TLP:AMBER', quality: 0.91, age_days: 3, matched_asset: 'svc-adfs-sso-gw', mitre_proposed: 'T1110.003', relevance: 'High — banking credential spray', analyst_action: 'Validate in SIEM & consider manual firewall deny' },
        { ioc: 'cdn-sync-update[.]xyz', type: 'Domain', tlp: 'TLP:GREEN', quality: 0.78, age_days: 6, matched_asset: 'SRV-DEV-JUMP-02', mitre_proposed: 'T1071.001', relevance: 'Medium — matches C2 beaconing', analyst_action: 'Pivot DNS logs; consider manual DNS sinkhole' },
      ],
    },
    // 12.11 Identity & Privileged Activity
    identity_threats: {
      privacy_note: 'Aggregated by default; individual-level identifiers restricted inside authorised SOC case records only.',
      summary_24h: { password_spray_targets: 64, impossible_travel_events: 1, mfa_fatigue_alerts: 2, off_window_priv_grants: 1, dormant_reactivations: 0, interactive_svc_accounts: 1, post_termination_attempts: 0 },
      findings: [
        { id: 'ID-TH-01', pattern: 'MFA Push Fatigue + Password Spray', scope: '64 privileged ADFS accounts', change_matched: false, risk: 92, bridge_event: 'cyber.credential_attack (restricted) → ATO/Fraud (11.5)', analyst_action: 'Verify with owners; review sessions; manual reset if unrecognised.' },
        { id: 'ID-TH-02', pattern: 'Privileged Role Grant Outside Change Window', scope: '1 DB admin elevation on staging-replica', change_matched: false, risk: 74, bridge_event: 'None', analyst_action: 'Confirm emergency ticket with IAM Lead; audit commands run.' },
        { id: 'ID-TH-03', pattern: 'Service Account Used Interactively', scope: 'svc_bi_extract_temp (SSH/SQL interactive)', change_matched: false, risk: 68, bridge_event: 'Correlated to 13.8 bulk SELECT', analyst_action: 'Disable interactive login manually after verifying owner.' },
      ],
    },
    // 12.12 Network Attack Guard
    network_attack_guard: {
      visibility_limit_note: 'TLS 1.3 encrypted payloads limit deep packet inspection; relying on flow metadata, SNI, JA3-like fingerprints & WAF headers.',
      events: [
        { id: 'NAG-01', attack_class: 'Volumetric SYN/TLS Flood', target: 'EDGE-WAF-IBANK-01', discrimination: 'DDoS-like (NOT flash crowd — outside salary/campaign calendar)', confidence: 0.88, analyst_menu: 'Analyst action: Request upstream Ethio Telecom scrubbing; enable strict WAF challenge profile.' },
        { id: 'NAG-02', attack_class: 'Periodic C2 Beaconing (60s ±4s)', target: 'SRV-DEV-JUMP-02', discrimination: 'Anomalous egress (rare domain + JA3 mismatch)', confidence: 0.82, analyst_menu: 'Analyst action: Capture PCAP, confirm process owner, consider manual egress block.' },
        { id: 'NAG-03', attack_class: 'DNS Tunnelling Entropy Check', target: 'Internal DNS Resolver 02', discrimination: 'No high-entropy TXT bursts detected', confidence: 0.91, analyst_menu: 'No action required — continue monitoring.' },
      ],
    },
    // 12.13 Vulnerability & Exposure
    vulnerabilities: {
      formula: 'Priority = (CVSS_proposed × 0.30) + (Exposure × 0.25) + (Criticality × 0.25) + (Exploit_KEV × 0.20)',
      patch_sla_met_pct: 84.5,
      items: [
        { cve: 'CVE-2026-41208 (PROPOSED)', asset: 'FW-HQ-PERIM-01', tier: 'Tier-0', exposure: 'Internet-Facing', cvss_proposed: 9.8, exploit_band: 'High (KEV-style)', priority_score: 96, sla_status: 'Past SLA (+4d)', compensating: 'Management plane restricted to bastion VPN', rescan_verified: false },
        { cve: 'CVE-2026-38911 (PROPOSED)', asset: 'APP-MOBILE-BANKING', tier: 'Tier-0', exposure: 'API Gateway', cvss_proposed: 8.1, exploit_band: 'Medium', priority_score: 82, sla_status: 'Due in 5d', compensating: 'WAF virtual patch rule active', rescan_verified: false },
        { cve: 'CVE-2025-99104 (PROPOSED)', asset: 'DB-CARDS-PG-01', tier: 'Tier-0', exposure: 'Internal Segmented', cvss_proposed: 7.4, exploit_band: 'Low', priority_score: 58, sla_status: 'Within SLA', compensating: 'Network ACL + read-only roles', rescan_verified: true },
      ],
    },
    // 12.14 Incident Response Advisor
    ir_advisor: {
      active_case: 'SOC-2026-0891 (Password Spraying — ADFS SSO)',
      attck_phase_proposed: 'Credential Access (T1110.003) → Initial Access Watch',
      sla_minutes_remaining: 14,
      evidence_preservation_checklist: [
        'Snapshot ADFS/Entra & Kerberos auth logs (last 72h, SHA-256 hash recorded).',
        'Export firewall deny/allow hits for 9 rotating source IPs before rule change.',
        'Preserve MFA push-notification telemetry for the 2 targeted privileged IDs.',
        'Verify backup vault Object-Lock integrity log.',
      ],
      notification_drafts: [
        { audience: 'Executive (DRAFT)', subject: 'DRAFT — Active Credential-Spray Monitoring on Corporate SSO', body: 'SOC is triaging an elevated password-spray attempt against corporate SSO. No confirmed account takeover or customer service disruption observed. Analysts are reviewing manual containment options.' },
        { audience: 'Legal & Compliance (DRAFT)', subject: 'DRAFT — Incident Obligation Check (PROPOSED NBE/CERT)', body: 'Please review internal escalation criteria and proposed national/regulatory cyber reporting thresholds should compromise be confirmed. Human compliance decision required.' },
        { audience: 'IT / IAM Ops (DRAFT)', subject: 'DRAFT — Pending Manual MFA / Session Review Request', body: 'Stand by for SOC-directed manual password reset and session revocation for 2 flagged privileged accounts.' },
      ],
      obligations_proposed: [
        'Internal CISO escalation within 30 min of critical classification (PROPOSED policy check).',
        'NBE / National Cybersecurity Agency notification trigger check — human Compliance decision required.',
      ],
    },
    // 12.15 Security Posture & Assurance
    posture_assurance: {
      disclaimer: 'All framework mappings are PROPOSED and require formal verification by Compliance & Internal Audit.',
      frameworks: [
        { framework: 'ISO 27001/27002 (PROPOSED)', controls_tested: 42, passing: 38, evidence_complete_pct: 91, overdue_exceptions: 1 },
        { framework: 'NIST CSF 2.0 (PROPOSED)', controls_tested: 35, passing: 31, evidence_complete_pct: 89, overdue_exceptions: 1 },
        { framework: 'PCI DSS v4.0 Card/ATM/POS (PROPOSED)', controls_tested: 28, passing: 25, evidence_complete_pct: 86, overdue_exceptions: 2 },
        { framework: 'NBE / National Cyber Directives (PROPOSED)', controls_tested: 18, passing: 16, evidence_complete_pct: 88, overdue_exceptions: 0 },
      ],
      continuous_controls: [
        { control: 'MFA Coverage — Privileged Accounts', actual: '99.1% (1 service exception)', status: 'warn' as const },
        { control: 'Immutable Backup Air-Gap (Object-Lock)', actual: '100% verified', status: 'pass' as const },
        { control: 'Patch SLA Adherence (Tier-0 Critical)', actual: '84.5% (1 overdue)', status: 'warn' as const },
        { control: 'SIEM Log-Source Coverage', actual: '96.4% (2 regional gaps)', status: 'warn' as const },
      ],
      risk_acceptances: [
        { id: 'EXC-SEC-114', item: 'Legacy ATM Journal TLS 1.2 pin', owner: 'Self-Service Ops', expires_at: '2027-01-15', overdue: false },
        { id: 'EXC-SEC-098', item: 'Dev jump host extended SSH idle timeout', owner: 'Platform Ops', expires_at: '2026-12-01', overdue: true },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Part C — Extended App & Database Intelligence Payloads (13.2–13.10)
// ---------------------------------------------------------------------------

export function getAppDbExtendedSpecs(includeRestrictedSecurity: boolean) {
  return {
    as_of: new Date().toISOString(),
    source_label: 'SYNTHETIC' as const,
    // 13.2 Multi-Vantage Synthetic Probes
    synthetic_vantages: {
      safety_rule: 'Dedicated test identities only (zero real customer credentials); traffic tagged X-Synthetic-Probe so fraud engines ignore.',
      probes: [
        { journey: 'Mobile P2P Transfer', dc1: 'warn (1910ms)', internet: 'fail (timeout /v2/t24/posting)', branch_wan: 'warn (2640ms)', fraud_ignored: true },
        { journey: 'ATM Cash Withdrawal (EthSwitch)', dc1: 'fail (ISO-8583 auth hop)', internet: 'N/A', branch_wan: 'fail (packet loss)', fraud_ignored: true },
        { journey: 'USSD *901# Balance', dc1: 'pass (410ms)', internet: 'pass (490ms)', branch_wan: 'pass (520ms)', fraud_ignored: true },
        { journey: 'Corporate RTGS Approval', dc1: 'pass (580ms)', internet: 'pass (610ms)', branch_wan: 'pass (630ms)', fraud_ignored: true },
      ],
    },
    // 13.3 Integration & Interface Monitoring
    integrations: [
      { id: 'INT-ESB-PAY', name: 'Payment ESB Transfer Queue', type: 'Queue/ESB', availability_pct: 99.1, p95_ms: 820, queue_depth: 18420, dlq_count: 142, drain_eta_min: 46, error_class: 'downstream_timeout', cert_days_left: 29, idempotent_reprocess_ok: true, status: 'degraded' as const },
      { id: 'INT-ETHSWITCH-ISO', name: 'EthSwitch ISO-8583 Switch Link', type: 'Switch Link', availability_pct: 93.6, p95_ms: 1280, queue_depth: 3910, dlq_count: 89, drain_eta_min: 31, error_class: 'network_loss', cert_days_left: 19, idempotent_reprocess_ok: false, status: 'critical' as const },
      { id: 'INT-CBEBIRR-API', name: 'CBE Birr / Telebirr Wallet API', type: 'REST API', availability_pct: 99.8, p95_ms: 340, queue_depth: 120, dlq_count: 0, drain_eta_min: 1, error_class: 'none', cert_days_left: 112, idempotent_reprocess_ok: true, status: 'healthy' as const },
      { id: 'INT-NBE-FILE', name: 'NBE Daily Regulatory SFTP Extract', type: 'File Transfer', availability_pct: 100, p95_ms: 0, queue_depth: 0, dlq_count: 0, drain_eta_min: 0, error_class: 'late_upstream_dependency', cert_days_left: 84, idempotent_reprocess_ok: true, status: 'watch' as const },
    ],
    // 13.4 Batch downstream consumer notifications
    batch_notifications: [
      { event: 'batch.sla.at_risk', job: 'BATCH-T24-EOD-INTEREST', projected_overrun_min: 38, consumers: ['Treasury (ALM)', 'Reconciliation (Ops)', 'NBE Reporting'] },
    ],
    // 13.6 Data Integrity & Freshness
    data_integrity: {
      overhead_limit: 'CONFIG: <= 1.5% prod read load; off-peak allow-listed read-only queries',
      checks: [
        { id: 'DQ-01', check: 'Core T24 ↔ Digital Channel Control Total', tables: 'STMT_ENTRY vs MOBILE_TX_LEDGER', variance: 'ETB 48,200 (2 pending)', freshness: '12m', status: 'warn' as const, consumers: 'Reconciliation & GL Close' },
        { id: 'DQ-02', check: 'Referential Integrity (Orphan Postings)', tables: 'POSTING_QUEUE → ACCOUNT_MASTER', variance: '0 orphans', freshness: '30m', status: 'pass' as const, consumers: 'Core Banking T24' },
        { id: 'DQ-03', check: 'Core ↔ Bishoftu DR Replica Row Divergence', tables: 'ACCOUNT_BALANCE sample (10k)', variance: 'Unverified (collector GAP)', freshness: '18m 40s stale', status: 'warn' as const, consumers: 'DR & Continuity' },
        { id: 'DQ-04', check: 'ETL Warehouse Freshness (Risk/IFRS 9)', tables: 'DWH_LOAN_EXPOSURE', variance: 'On time (+0m)', freshness: '8m', status: 'pass' as const, consumers: 'Credit & Risk Reporting' },
        { id: 'DQ-05', check: 'Schema Drift & Null-Rate Check', tables: 'CARD_TXN_AUTH', variance: '0 unexpected DDL / null 0.01%', freshness: '22m', status: 'pass' as const, consumers: 'Payments & Fraud' },
      ],
    },
    // 13.7 Change Risk-Score Formula Breakdown & Drift
    change_risk_details: [
      { change_id: 'CHG-2026-1192', risk_score: 84, blast_radius: 'Tier-0 Mobile (3,420 tx/m)', complexity: 'High', hist_fail_rate: '14%', timing: 'Peak payroll window', rollback_ready: true, freeze_violation: false, collision: false, regression_alert: 'Yes (+264% p95 latency 7m post-deploy)' },
      { change_id: 'CHG-2026-1188', risk_score: 76, blast_radius: 'Tier-0 Core T24 DB', complexity: 'High', hist_fail_rate: '9%', timing: 'Pre-EOD window', rollback_ready: true, freeze_violation: false, collision: true, regression_alert: 'Yes (redo generation +3.1×)' },
      { change_id: 'CHG-2026-1184', risk_score: 18, blast_radius: 'Tier-1 USSD copy', complexity: 'Low', hist_fail_rate: '1%', timing: 'Off-peak 08:00', rollback_ready: true, freeze_violation: false, collision: false, regression_alert: 'No' },
    ],
    // 13.8 Restricted DB & App Security (ONLY included when authorized!)
    db_app_security: includeRestrictedSecurity
      ? {
          classification: 'restricted' as const,
          policy_enforced: 'P-SEC-01 & P-DATA-01 — masked metadata only; zero automatic blocking',
          findings: [
            { id: 'DBSEC-01', target: 'DB-CORE-T24-DR (Replica)', anomaly: 'Off-hours bulk SELECT (412k rows, 18× baseline)', actor_masked: 'svc_bi_extract_temp', mitre_proposed: 'T1005', analyst_action: 'Confirm change ticket with BI owner; consider manual NOLOGIN.' },
            { id: 'DBSEC-02', target: 'APP-IBANK-WEB (/login)', anomaly: 'SQLi probing payload pattern blocked by WAF', actor_masked: 'external_ip_masked', mitre_proposed: 'T1190', analyst_action: 'Confirm WAF signatures active; inspect error logs for 500 leaks.' },
          ],
        }
      : null,
    // 13.9 Runbook Effectiveness & Missing-Runbook Suggestions
    runbook_learning: {
      effectiveness_pct: 94.2,
      missing_runbooks_suggested: [
        { trigger_pattern: 'NCR M-04 recurring dispenser pick-jam', suggested_title: 'ATM Dispenser Jam First-Line Reset Checklist (R0/Assisted)', owner: 'Self-Service Ops' },
        { trigger_pattern: 'Hawassa APN regional POS decline spike', suggested_title: 'Regional Telecom APN Escalation & Merchant Notice Playbook', owner: 'Merchant Acquiring' },
      ],
    },
    // 13.10 Reliability Reporting & Problem Management
    reliability_report: {
      period: 'Last 30 Days (SYNTHETIC)',
      mttd_min: 4.2,
      mtta_min: 8.6,
      mttr_min: 41.5,
      repeat_incident_delta_pct: -28,
      problems: [
        { problem_id: 'PRB-401', title: 'EthSwitch Primary MPLS Peak-Hour Micro-Bursts', count_30d: 4, owner: 'Network Ops Lead', status: 'Fix Planned', fix_plan: 'Upgrade CIR + auto-verify dual-homed BGP drill' },
        { problem_id: 'PRB-405', title: 'EOD Interest Batch Lock Contention on POSTING_QUEUE', count_30d: 3, owner: 'DBA Lead', status: 'In Progress', fix_plan: 'Partition hot index & stagger bulk reporting reads' },
      ],
      pir_actions: [
        { id: 'PIR-88', incident: 'INC-2026-1980', action: 'Add rollback rehearsal gate for Tier-0 API Gateway releases', owner: 'Digital SRE', due: '2026-12-30', status: 'Open' },
        { id: 'PIR-82', incident: 'INC-2026-1944', action: 'Replace UPS battery banks in Adama corridor', owner: 'Facilities', due: '2027-01-15', status: 'In Progress' },
      ],
      vendor_scorecards: [
        { vendor: 'Ethio Telecom (MPLS WAN)', uptime_pct: 99.12, sla_target: 99.80, mttr_min: 42, status: 'breach' as const },
        { vendor: 'NCR ATM Fleet Support', uptime_pct: 96.40, sla_target: 97.00, mttr_min: 94, status: 'watch' as const },
        { vendor: 'Internal DC1 / Oracle RAC', uptime_pct: 99.91, sla_target: 99.95, mttr_min: 28, status: 'healthy' as const },
      ],
    },
  };
}

// ---------------------------------------------------------------------------
// Part E — Cross-Ontology Handoff Seeds
// ---------------------------------------------------------------------------

export const HANDOFF_SEEDS = [
  { from: 'any infra/app/db agent', to: 'rca (12.6)', payload: 'AlertGroup, evidence refs, asset IDs', crosswalk_note: 'closeMatch to rca:Symptom; asset IDs via CMDB identifiers', restricted: false },
  { from: 'rca (12.6)', to: 'orch', payload: 'Incident, root candidate, business impact, directives', crosswalk_note: 'closeMatch to orch:Artifact(Case)', restricted: false },
  { from: 'rca (12.6)', to: 'Payment Intelligence (1.8), Tx Monitoring (1.2)', payload: 'service.degraded, infra.incident.*', crosswalk_note: 'Time window and service IDs normalised', restricted: false },
  { from: 'atm (12.4)', to: 'Cash Flow (7.3)', payload: 'At-risk cash-out list', crosswalk_note: 'ATM.cashLevel → cash position; units and currency mapped', restricted: false },
  { from: 'atm (12.4)', to: 'Branch Operations (1.7)', payload: 'Device clusters by location, tamper indicators', crosswalk_note: 'Location IDs mapped to branch IDs', restricted: false },
  { from: 'threat (12.9/12.11, restricted)', to: 'scamintake / ATO guard (11.5)', payload: 'cyber.credential_attack summary (no raw logs)', crosswalk_note: 'Minimal indicators crossing classification boundary, with approval rule', restricted: true },
  { from: 'apphealth / dbhealth (13.1/13.5)', to: 'remediation (13.9)', payload: 'Finding → runbook trigger', crosswalk_note: 'Finding class concept → runbook applies_to', restricted: false },
  { from: 'remediation (13.9)', to: 'Execution Service', payload: 'ActionDirective (signed)', crosswalk_note: 'Schema validated; security category denied (P-SEC-01)', restricted: false },
  { from: 'release (13.7)', to: 'all RCA agents', payload: 'ChangeEvent', crosswalk_note: 'Normalised change types', restricted: false },
  { from: 'batch (13.4)', to: 'Treasury / Reconciliation', payload: 'batch.sla.at_risk', crosswalk_note: 'Affected files/windows mapped to settlement schedules', restricted: false },
];
