-- ============================================================================
-- VOLUME 7: AGENTIC BANK ONTOLOGY & KNOWLEDGE GRAPH SCHEMA (PostgreSQL DDL)
-- Migration: 001_ontology_schema.sql
-- Status: READY FOR CLOUD SQL / POSTGRES PROVISIONING
-- Current runtime uses file-backed YAML release loader (data/ontology-state.json)
-- mirroring these exact tables and constraints so migration to PostgreSQL is 1:1.
-- ============================================================================

create extension if not exists pg_trgm;
create extension if not exists vector;
create extension if not exists ltree;

create table if not exists ont_namespace (
  ns_id uuid primary key,
  prefix text unique not null,
  agent_id text not null,
  base_iri text not null,
  owner text not null,
  technical_owner text,
  status text not null check (status in ('draft','active','retired')),
  tenant_id text not null default 'default',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ont_release (
  release_id uuid primary key,
  ns_id uuid not null references ont_namespace(ns_id),
  version int not null,
  content_hash text not null,
  released_at timestamptz not null default now(),
  approved_by text not null,
  change_note text,
  unique (ns_id, version)
);

create table if not exists ont_concept (
  concept_id uuid primary key,
  ns_id uuid not null references ont_namespace(ns_id),
  local_name text not null,
  kind text not null check (kind in ('class','object_property','data_property','individual','enum_value','rule')),
  path ltree,
  status text not null check (status in ('proposed','active','deprecated','retired')),
  valid_from date not null,
  valid_to date,
  introduced_in uuid references ont_release(release_id),
  deprecated_in uuid references ont_release(release_id),
  replaced_by uuid references ont_concept(concept_id),
  attrs jsonb not null default '{}',
  unique (ns_id, local_name)
);
create index if not exists idx_ont_concept_path on ont_concept using gist (path);

create table if not exists ont_label (
  concept_id uuid not null references ont_concept(concept_id),
  lang text not null,                 -- ISO 639: am, om, ti, so, en
  script text,                        -- ISO 15924: Ethi, Latn
  label_type text not null check (label_type in ('pref','alt','hidden')),
  text text not null,
  review_status text not null check (review_status in ('machine_draft','reviewed','approved')),
  reviewer text,
  reviewed_on date,
  embedding vector(1024),
  primary key (concept_id, lang, label_type, text)
);
create index if not exists idx_ont_label_trgm on ont_label using gin (text gin_trgm_ops);

create table if not exists ont_definition (
  concept_id uuid not null references ont_concept(concept_id),
  lang text not null,
  text text not null,
  source text,
  not_confused_with jsonb not null default '[]',
  primary key (concept_id, lang)
);

create table if not exists ont_edge (
  edge_id uuid primary key,
  ns_id uuid not null references ont_namespace(ns_id),
  subject_id uuid not null references ont_concept(concept_id),
  predicate_id uuid not null references ont_concept(concept_id),
  object_id uuid references ont_concept(concept_id),
  literal jsonb,
  confidence numeric(3,2) default 1.0,
  valid_from date not null,
  valid_to date,
  provenance text not null,
  introduced_in uuid references ont_release(release_id),
  check ((object_id is not null) <> (literal is not null))
);
create index if not exists idx_ont_edge_subj_pred on ont_edge (subject_id, predicate_id);
create index if not exists idx_ont_edge_obj_pred on ont_edge (object_id, predicate_id);

create table if not exists ont_constraint (
  constraint_id uuid primary key,
  ns_id uuid not null references ont_namespace(ns_id),
  concept_id uuid not null references ont_concept(concept_id),
  kind text not null check (kind in (
    'cardinality','domain_range','enum','unit','pattern',
    'mutual_exclusion','requires_evidence','state_transition','negative','dependency'
  )),
  spec jsonb not null,
  severity text not null check (severity in ('block','warn')),
  message_key text not null,
  introduced_in uuid references ont_release(release_id)
);

create table if not exists ont_standard_ref (
  concept_id uuid not null references ont_concept(concept_id),
  standard text not null,             -- BIAN, FIBO, ISO20022, ISO4217, ISO639, ISO15924, FATF, NBE, IFRS9, BASEL
  ref_id text not null,
  standard_version text,
  match_type text not null,
  verification text not null check (verification in ('proposed','verified','rejected')),
  verified_by text,
  verified_on date,
  primary key (concept_id, standard, ref_id)
);

create table if not exists ont_interface (
  interface_id uuid primary key,
  ns_id uuid not null references ont_namespace(ns_id),
  direction text not null check (direction in ('export','import')),
  concept_id uuid not null references ont_concept(concept_id),
  handoff_field text not null,
  counterpart_agent text,
  required boolean not null default true
);

create table if not exists ont_crosswalk (
  crosswalk_id uuid primary key,
  source_concept uuid not null references ont_concept(concept_id),
  target_concept uuid not null references ont_concept(concept_id),
  relation text not null check (relation in ('exactMatch','closeMatch','broadMatch','narrowMatch','relatedMatch')),
  transform jsonb,
  status text not null check (status in ('proposed','approved','rejected')),
  approved_by text,
  approved_on date,
  unique (source_concept, target_concept)
);

create table if not exists ont_competency_question (
  cq_id uuid primary key,
  ns_id uuid not null references ont_namespace(ns_id),
  text text not null,
  query_spec jsonb not null,
  expected jsonb not null
);

create table if not exists ont_usage_event (
  event_id uuid primary key,
  execution_id text not null,
  release_id uuid not null references ont_release(release_id),
  concept_id uuid not null references ont_concept(concept_id),
  use_type text not null,
  at timestamptz not null default now()
);
create index if not exists idx_ont_usage_exec on ont_usage_event (execution_id);

-- ============================================================================
-- PER-NAMESPACE ROW-LEVEL SECURITY (RLS)
-- Agents can read only their own namespace plus approved crosswalk targets
-- declared in their interface.
-- ============================================================================
alter table ont_concept enable row level security;
alter table ont_edge enable row level security;

-- Example policy (bind app.current_ns via SET LOCAL in transaction):
-- create policy ont_concept_isolation on ont_concept
--   for select using (
--     ns_id in (select ns_id from ont_namespace where prefix = current_setting('app.current_ns', true))
--     or current_setting('app.current_ns', true) = 'orch'
--     or concept_id in (
--       select cw.target_concept from ont_crosswalk cw
--       join ont_concept sc on sc.concept_id = cw.source_concept
--       join ont_namespace sn on sn.ns_id = sc.ns_id
--       where sn.prefix = current_setting('app.current_ns', true)
--         and cw.status = 'approved'
--     )
--   );
