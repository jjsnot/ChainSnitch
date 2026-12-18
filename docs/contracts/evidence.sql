-- ChainSnitch v1 reference DDL for a new SQLite database (3.38+ with JSON).
-- Run connection PRAGMAs on each connection. Use a single local writer.
PRAGMA foreign_keys = ON;
PRAGMA recursive_triggers = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 2000;

CREATE TABLE IF NOT EXISTS cases (
    case_id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    mode TEXT NOT NULL CHECK(mode IN ('live','cached','replay')),
    status TEXT NOT NULL CHECK(status IN ('running','paused','blocked','partial','completed','stopped')),
    revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
    snapshot TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(snapshot)),
    limits_used TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(limits_used))
) STRICT;

CREATE TABLE IF NOT EXISTS events (
    case_id TEXT NOT NULL REFERENCES cases,
    seq INTEGER NOT NULL CHECK(seq > 0),
    actor_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    payload TEXT NOT NULL CHECK(json_valid(payload)),
    utc TEXT NOT NULL,
    PRIMARY KEY(case_id,seq)
) STRICT;

CREATE TABLE IF NOT EXISTS api_cache (
    case_id TEXT NOT NULL REFERENCES cases,
    request_key TEXT NOT NULL,
    provider TEXT NOT NULL,
    fetched_utc TEXT NOT NULL,
    expires_utc TEXT,
    body_sha256 TEXT NOT NULL CHECK(length(body_sha256)=64 AND body_sha256 NOT GLOB '*[^0-9a-f]*'),
    body BLOB NOT NULL,
    PRIMARY KEY(case_id,request_key,body_sha256)
) STRICT;

CREATE TABLE IF NOT EXISTS nodes (
    case_id TEXT NOT NULL REFERENCES cases,
    node_id TEXT NOT NULL,
    chain TEXT NOT NULL CHECK(chain IN ('bitcoin','ethereum','avalanche_c')),
    locator TEXT NOT NULL,
    PRIMARY KEY(case_id,node_id),
    UNIQUE(case_id,chain,locator)
) STRICT;

-- One immutable source observation per EV. Facts may reference several observations.
CREATE TABLE IF NOT EXISTS evidence (
    case_id TEXT NOT NULL,
    ev TEXT NOT NULL,
    request_key TEXT NOT NULL,
    body_sha256 TEXT NOT NULL,
    pointer TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('tx','movement','bridge','label','report','price','input')),
    details TEXT NOT NULL CHECK(json_valid(details)),
    PRIMARY KEY(case_id,ev),
    UNIQUE(case_id,request_key,body_sha256,pointer,kind),
    FOREIGN KEY(case_id,request_key,body_sha256) REFERENCES api_cache
) STRICT;

-- Integer base units as canonical text. Validate asset-specific bounds in Python.
-- Grains: native / log:<i>:<sub> / trace:<path> / vout:<n>.
CREATE TABLE IF NOT EXISTS movements (
    case_id TEXT NOT NULL,
    movement_id TEXT NOT NULL,
    chain TEXT NOT NULL CHECK(chain IN ('bitcoin','ethereum','avalanche_c')),
    tx TEXT NOT NULL,
    block_hash TEXT NOT NULL,
    position TEXT NOT NULL,
    asset TEXT NOT NULL,
    amount_raw TEXT NOT NULL CHECK(length(amount_raw) BETWEEN 1 AND 78
        AND amount_raw NOT GLOB '*[^0-9]*' AND (amount_raw='0' OR substr(amount_raw,1,1)<>'0')),
    decimals INTEGER NOT NULL CHECK(decimals BETWEEN 0 AND 255),
    src TEXT NOT NULL,
    dst TEXT NOT NULL,
    ev TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('tentative','confirmed','orphaned','reverted','conflict')),
    PRIMARY KEY(case_id,movement_id),
    UNIQUE(case_id,chain,tx,block_hash,position),
    FOREIGN KEY(case_id,src) REFERENCES nodes,
    FOREIGN KEY(case_id,dst) REFERENCES nodes,
    FOREIGN KEY(case_id,ev) REFERENCES evidence
) STRICT;

CREATE TABLE IF NOT EXISTS bridge_legs (
    case_id TEXT NOT NULL,
    protocol TEXT NOT NULL,
    message_id TEXT NOT NULL,
    leg_index INTEGER NOT NULL CHECK(leg_index >= 0),
    source_id TEXT NOT NULL,
    payout_id TEXT,
    ev TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('pending','delivered','partial','refunded','failed','unknown','conflict')),
    CHECK(status NOT IN ('delivered','refunded') OR payout_id IS NOT NULL),
    PRIMARY KEY(case_id,protocol,message_id,leg_index),
    FOREIGN KEY(case_id,source_id) REFERENCES movements,
    FOREIGN KEY(case_id,payout_id) REFERENCES movements,
    FOREIGN KEY(case_id,ev) REFERENCES evidence
) STRICT;

-- Current disjoint frontier per source lot. Event history retains previous versions.
CREATE TABLE IF NOT EXISTS allocations (
    case_id TEXT NOT NULL,
    root_id TEXT NOT NULL,
    slice_id TEXT NOT NULL,
    current_id TEXT NOT NULL,
    bucket TEXT NOT NULL CHECK(bucket IN
      ('verified_terminal','open','dust','blocked','unresolved','fee','loss_unknown')),
    share_num TEXT NOT NULL CHECK(length(share_num)>0 AND share_num NOT GLOB '*[^0-9]*' AND substr(share_num,1,1)<>'0'),
    share_den TEXT NOT NULL CHECK(length(share_den)>0 AND share_den NOT GLOB '*[^0-9]*' AND substr(share_den,1,1)<>'0'),
    PRIMARY KEY(case_id,root_id,slice_id),
    FOREIGN KEY(case_id,root_id) REFERENCES movements,
    FOREIGN KEY(case_id,current_id) REFERENCES movements
) STRICT;

-- Only the deterministic engine inserts rows. A proposed hypothesis is never observed.
CREATE TABLE IF NOT EXISTS claims (
    case_id TEXT NOT NULL,
    claim_id TEXT NOT NULL,
    revision INTEGER NOT NULL CHECK(revision >= 0),
    confidence TEXT NOT NULL CHECK(confidence IN ('observed','inferred')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','blocked','rejected')),
    predicate TEXT NOT NULL,
    fields TEXT NOT NULL CHECK(json_valid(fields)),
    primary_ev TEXT NOT NULL,
    PRIMARY KEY(case_id,claim_id),
    FOREIGN KEY(case_id,primary_ev) REFERENCES evidence
) STRICT;

CREATE TABLE IF NOT EXISTS claim_support (
    case_id TEXT NOT NULL,
    claim_id TEXT NOT NULL,
    ev TEXT NOT NULL,
    PRIMARY KEY(case_id,claim_id,ev),
    FOREIGN KEY(case_id,claim_id) REFERENCES claims,
    FOREIGN KEY(case_id,ev) REFERENCES evidence
) STRICT;

-- Falsifiable investigative hypotheses proposed and resolved by Grok against hard tool EVs.
-- Hypotheses never mutate movements or allocations directly; only deterministic predicates mint observed claims.
CREATE TABLE IF NOT EXISTS hypotheses (
    case_id TEXT NOT NULL,
    hypothesis_id TEXT NOT NULL,
    node_id TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN (
      'router_passthrough','service_association','possible_link',
      'uncertain_route','contract_interpretation','onward_continuation','mixer_correlation')),
    status TEXT NOT NULL CHECK(status IN ('open','testing','supported','refuted','inconclusive','blocked')),
    test_tool TEXT NOT NULL CHECK(test_tool IN (
      'explore_node','inspect_complex_tx','score_mixer_exits','osint_investigate','none_available')),
    rationale TEXT NOT NULL,
    alternative TEXT NOT NULL,
    falsification_criteria TEXT NOT NULL,
    outcome_rationale TEXT,
    created_revision INTEGER NOT NULL CHECK(created_revision >= 0),
    updated_revision INTEGER NOT NULL CHECK(updated_revision >= created_revision),
    CHECK(status NOT IN ('supported','refuted','inconclusive') OR outcome_rationale IS NOT NULL),
    PRIMARY KEY(case_id,hypothesis_id),
    FOREIGN KEY(case_id,node_id) REFERENCES nodes
) STRICT;

-- Append-only link between hypotheses and immutable hard tool evidence (premise -> test_result -> resolution).
CREATE TABLE IF NOT EXISTS hypothesis_evidence (
    case_id TEXT NOT NULL,
    hypothesis_id TEXT NOT NULL,
    ev TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('premise','test_result','resolution')),
    PRIMARY KEY(case_id,hypothesis_id,ev,role),
    FOREIGN KEY(case_id,hypothesis_id) REFERENCES hypotheses,
    FOREIGN KEY(case_id,ev) REFERENCES evidence
) STRICT;

CREATE TABLE IF NOT EXISTS tasks (
    case_id TEXT NOT NULL REFERENCES cases,
    dedup_key TEXT NOT NULL,
    mandate TEXT NOT NULL CHECK(json_valid(mandate)),
    status TEXT NOT NULL CHECK(status IN ('open','running','done','paused','blocked','stopped')),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
    result TEXT CHECK(json_valid(result)),
    PRIMARY KEY(case_id,dedup_key)
) STRICT;

CREATE TRIGGER IF NOT EXISTS cache_source_immutable
BEFORE UPDATE OF case_id, request_key, provider, fetched_utc, body_sha256, body ON api_cache
BEGIN SELECT RAISE(ABORT,'immutable source'); END;
CREATE TRIGGER IF NOT EXISTS cache_referenced_no_delete BEFORE DELETE ON api_cache
WHEN EXISTS (SELECT 1 FROM evidence WHERE case_id=OLD.case_id
    AND request_key=OLD.request_key AND body_sha256=OLD.body_sha256)
BEGIN SELECT RAISE(ABORT,'referenced source'); END;
CREATE TRIGGER IF NOT EXISTS evidence_no_update BEFORE UPDATE ON evidence
BEGIN SELECT RAISE(ABORT,'immutable evidence'); END;
CREATE TRIGGER IF NOT EXISTS evidence_no_delete BEFORE DELETE ON evidence
BEGIN SELECT RAISE(ABORT,'immutable evidence'); END;
CREATE TRIGGER IF NOT EXISTS events_no_update BEFORE UPDATE ON events
BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TRIGGER IF NOT EXISTS events_no_delete BEFORE DELETE ON events
BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TRIGGER IF NOT EXISTS hypothesis_evidence_no_update BEFORE UPDATE ON hypothesis_evidence
BEGIN SELECT RAISE(ABORT,'immutable hypothesis evidence'); END;
CREATE TRIGGER IF NOT EXISTS hypothesis_evidence_no_delete BEFORE DELETE ON hypothesis_evidence
BEGIN SELECT RAISE(ABORT,'immutable hypothesis evidence'); END;
