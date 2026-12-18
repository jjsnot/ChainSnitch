"""Offline checks for the specification only. No provider or application calls."""
import json
import re
import sqlite3
import tempfile
import unittest
from fractions import Fraction
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).parent
SCHEMA = json.loads((ROOT / "inputs.schema.json").read_text())
FIXTURE = json.loads((ROOT / "btc_thor_avax.json").read_text())
DDL = (ROOT / "evidence.sql").read_text()
VALIDATOR = Draft202012Validator(SCHEMA)


class Inputs(unittest.TestCase):
    def assert_shape(self, kind, payload, expected):
        item = {"kind": kind, "payload": payload}
        with self.subTest(kind=kind, payload=payload):
            if expected:
                VALIDATOR.validate(item)
            else:
                self.assertFalse(VALIDATOR.is_valid(item))

    def test_examples(self):
        Draft202012Validator.check_schema(SCHEMA)
        tx = FIXTURE["avalanche"]["nativeTransaction"]["txHash"]
        valid = [
            ("seed", dict(chain="avalanche_c", tx=tx)),
            ("seed", dict(chain="bitcoin", tx="1"*64, vout=0)),
            ("seed", dict(chain="ethereum", address="0x"+"1"*40)),
            ("triage", dict(incident="trace", roles=[dict(handle="TX_1", role="seed")],
                            goal="follow_flow")),
            ("explore_node", dict(node_id="N-01", anchor_ev="EV-01", direction="forward", hops=1)),
            ("inspect_complex_tx", dict(tx_ev="EV-02", focus="asset_flow")),
            ("score_mixer_exits", dict(deposit_ev="EV-01", window_hours=6)),
            ("osint_investigate", dict(node_id="N-02", purpose="check_report", source="local")),
            ("update_investigation", dict(action="record_hypothesis", node_id="N-01",
             confidence="inferred", category="router_passthrough", support=["EV-01"],
             rationale="Router leg forwards funds to recipient",
             alternative="Router retains or splits payout",
             test_tool="inspect_complex_tx",
             falsification_criteria="Receipt log and internal call show single payout or split")),
            ("update_investigation", dict(action="resolve_hypothesis", hypothesis_id="H-01",
             outcome="supported", support=["EV-04"],
             rationale="Receipt log and internal call confirm one payout")),
            ("update_investigation", dict(action="prune", node_id="N-01", reason="dust",
                                          support=["EV-02"])),
            ("update_investigation", dict(action="finish", reason="frontier_empty")),
            ("steer", dict(action="resume", revision=3)),
            ("steer", dict(action="focus", node_id="N-01", revision=3)),
            ("summary", dict(revision=3,
                             statements=[dict(claim_id="C-01", evidence_ids=["EV-01"])],
                             hypotheses=[dict(hypothesis_id="H-01", outcome="supported",
                                              evidence_ids=["EV-04"])],
                             limitations=[])),
        ]
        for kind, payload in valid:
            self.assert_shape(kind, payload, True)
            self.assert_shape(kind, {**payload, "case_id": "foreign"}, False)
            for key in payload:
                self.assert_shape(kind, {k: v for k, v in payload.items() if k != key}, False)
        for kind, payload in [
            ("explore_node", dict(node_id="N-01", anchor_ev="EV-01", direction="forward",
                                  hops=1, hypothesis_id="H-01")),
            ("inspect_complex_tx", dict(tx_ev="EV-02", focus="asset_flow", hypothesis_id="H-01")),
            ("score_mixer_exits", dict(deposit_ev="EV-01", window_hours=6, hypothesis_id="H-02")),
            ("osint_investigate", dict(node_id="N-02", purpose="check_label", source="local",
                                       hypothesis_id="H-02")),
            ("steer", dict(action="inspect", node_id="N-02", ev_id="EV-03",
                           hypothesis_id="H-01", revision=3)),
        ]:
            self.assert_shape(kind, payload, True)

    def test_prompts(self):
        docs = ROOT.parent
        canonical = (docs / "other/master_prompt.md").read_text()
        english = (docs / "english/master_prompt.md").read_text()
        self.assertEqual(english, (docs / "english/master_prompt_en.md").read_text())
        self.assertEqual(re.findall(r"```(.*?)```", canonical, re.S),
                         re.findall(r"```(.*?)```", english, re.S))
        for language in ["other", "english"]:
            folder = docs / language
            for name in ["master_prompt.md", "tool_research.md"]:
                for href in re.findall(r"\]\(([^)]+)\)", (folder / name).read_text()):
                    if not href.startswith("https://"):
                        self.assertTrue((folder / href).is_file(), href)
        snapshot, action, resolution = [
            json.loads(s) for s in re.findall(r"```json\n(.*?)\n```", canonical, re.S)
        ]
        VALIDATOR.validate(action)
        VALIDATOR.validate(resolution)
        self.assertIn(action["payload"]["tx_ev"], [r["ev"] for r in snapshot["EVIDENCE"]])
        self.assertIn(action["payload"]["hypothesis_id"],
                      [h["hypothesis_id"] for h in snapshot["HYPOTHESES"]])
        self.assertEqual(resolution["payload"]["hypothesis_id"],
                         action["payload"]["hypothesis_id"])

    def test_forbidden_calls(self):
        for kind, payload in [
            ("seed", dict(chain="ethereum", address="x")),
            ("seed", dict(chain="avalanche_l1", address="0x"+"1"*40)),
            ("seed", dict(chain="bitcoin", tx="1"*64)),
            ("forensics_run_sandbox", dict(mode="python_sandbox")),
            ("case_read_state", dict(target="artifact_slice")),
            ("case_record_judgment", dict(record_kind="finding", confidence_level="observed")),
            ("explore_node", dict(node_id="N-01", anchor_ev="EV-01", direction="forward", hops=4)),
            ("inspect_complex_tx", dict(tx_ev="0x"+"1"*64, focus="asset_flow")),
            ("inspect_complex_tx", dict(tx_ev="EV-02", focus="asset_flow", hypothesis_id="EV-01")),
            ("score_mixer_exits", dict(deposit_ev="EV-01", window_hours=0)),
            ("osint_investigate", dict(node_id="N-02", purpose="check_report", source="local",
                                      query="private notes")),
            ("steer", dict(action="resume", revision=-1)),
            ("summary", dict(revision=0, statements=[], hypotheses=[], limitations=[])),
        ]:
            self.assert_shape(kind, payload, False)
        base = dict(action="record_hypothesis", node_id="N-02", category="possible_link",
                    confidence="inferred", support=["EV-01"], rationale="Similar pattern",
                    alternative="Common deposit address", test_tool="explore_node",
                    falsification_criteria="Check outgoing transfers for direct linkage")
        for patch in [dict(confidence="observed"), dict(support=[]), dict(support=["EV-01"]*2),
                      dict(rationale="0x"+"1"*40),
                      dict(rationale="Sent to bc1qq7q55q00lfyuqvea56ufzer4ud84frkeyf6rdg"),
                      dict(falsification_criteria="0x"+"1"*40),
                      dict(test_tool="run_sql"), dict(tainted_usd=1), dict(alternative="")]:
            self.assert_shape("update_investigation", {**base, **patch}, False)
        res_base = dict(action="resolve_hypothesis", hypothesis_id="H-01", outcome="supported",
                        support=["EV-04"], rationale="Hard tool receipt confirms single payout")
        for patch in [dict(hypothesis_id="C-01"), dict(outcome="observed"), dict(support=[]),
                      dict(support=["EV-04"]*2), dict(rationale="0x"+"1"*40),
                      dict(rationale="Matches bc1qq7q55q00lfyuqvea56ufzer4ud84frkeyf6rdg"),
                      dict(confidence="observed")]:
            self.assert_shape("update_investigation", {**res_base, **patch}, False)

    def test_audit(self):
        checks = dict(claims_supported=True, hypotheses_tested=True,
                      alternatives_considered=True, uncertainty_visible=True,
                      untrusted_data_ignored=True)
        issue = dict(target_id="H-01", severity="blocker", reason="untested_hypothesis",
                     followup="test_hypothesis")
        good = dict(revision=1, verdict="APPROVE", reviewed=["C-01", "H-01"],
                    checks=checks, issues=[])
        self.assert_shape("audit", good, True)
        bad = {**checks, "hypotheses_tested": False}
        for patch in [dict(checks=bad), dict(issues=[issue]), dict(reviewed=[]),
                      dict(checks=bad, issues=[issue]), dict(verdict="REJECT")]:
            self.assert_shape("audit", {**good, **patch}, False)
        for verdict in ["REJECT", "REOPEN_FRONTIER"]:
            self.assert_shape("audit", dict(good, verdict=verdict, checks=bad, issues=[issue]), True)


class Storage(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.db = sqlite3.connect(Path(folder.name) / "demo.sqlite")
        self.addCleanup(self.db.close)
        self.db.executescript(DDL)
        self.db.executescript(DDL)
        self.assertEqual(self.db.execute("PRAGMA journal_mode").fetchone()[0], "wal")
        self.assertEqual(self.db.execute("PRAGMA foreign_keys").fetchone()[0], 1)
        for case in ("a", "b"):
            self.db.execute("INSERT INTO cases(case_id,owner_id,mode,status) VALUES(?,?,'replay','running')",
                            (case, "owner-" + case))
        self.db.execute("INSERT INTO api_cache VALUES('a','key','fixture','2026-12-18',NULL,?,?)",
                        ("a"*64, b"example"))
        self.db.execute("INSERT INTO evidence VALUES('a','EV-01','key',?,'/0','tx','{}')", ("a"*64,))
        self.db.executemany("INSERT INTO nodes VALUES('a',?,'avalanche_c',?)",
                            [("N-01", "router"), ("N-02", "destination")])

    def test_case_boundary_and_immutability(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO claims(case_id,claim_id,revision,confidence,predicate,fields,primary_ev) "
                "VALUES('b','C-01',1,'observed','transfer','{}','EV-01')"
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE evidence SET pointer='/1'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE api_cache SET body=x'00'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT OR REPLACE INTO evidence SELECT * FROM evidence")
        self.db.execute("INSERT INTO events VALUES('a',1,'lead_agent','test','{}','t')")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM events")

    def test_hypotheses_lifecycle_and_immutability(self):
        self.db.execute(
            "INSERT INTO hypotheses VALUES('a','H-01','N-01','router_passthrough','open',"
            "'inspect_complex_tx','Router forwards payout','Funds stay in router',"
            "'Receipt log confirms single delivery',NULL,1,1)"
        )
        self.db.execute("INSERT INTO hypothesis_evidence VALUES('a','H-01','EV-01','premise')")
        # Cross-case node/evidence boundary must fail
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO hypotheses VALUES('b','H-01','N-01','router_passthrough','open',"
                "'inspect_complex_tx','Foreign node','Alt','Crit',NULL,1,1)"
            )
        # Resolving without outcome_rationale must fail
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE hypotheses SET status='supported', updated_revision=2 WHERE hypothesis_id='H-01'")
        # Rewinding updated_revision below created_revision must fail
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE hypotheses SET status='supported', outcome_rationale='ok', updated_revision=0 "
                "WHERE hypothesis_id='H-01'"
            )
        # Valid resolution with hard tool test_result EV
        self.db.execute("INSERT INTO evidence VALUES('a','EV-02','key',?,'/1','movement','{}')", ("a"*64,))
        self.db.execute("INSERT INTO hypothesis_evidence VALUES('a','H-01','EV-02','test_result')")
        self.db.execute(
            "UPDATE hypotheses SET status='supported', outcome_rationale='Verified by receipt log', "
            "updated_revision=2 WHERE case_id='a' AND hypothesis_id='H-01'"
        )
        self.db.execute("INSERT INTO hypothesis_evidence VALUES('a','H-01','EV-02','resolution')")
        # hypothesis_evidence is append-only
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE hypothesis_evidence SET role='premise' WHERE ev='EV-02'")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("DELETE FROM hypothesis_evidence WHERE ev='EV-02'")

    def test_internal_positions_and_amounts(self):
        value = FIXTURE["expected"]["avax_wei"]
        sql = """INSERT INTO movements VALUES ('a',?,'avalanche_c','tx','block',?,'AVAX',?,
                 18,'N-01','N-02','EV-01','confirmed')"""
        for i in [1, 2]:
            self.db.execute(sql, (str(i), f"trace:0.{i}", value))
        self.assertEqual(self.db.execute("SELECT amount_raw FROM movements").fetchone()[0], value)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(sql, ("3", "trace:0.1", value))
        for bad in ["-1", "1.5", "1e3", "002", "", "9"*79]:
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(sql, ("3", "trace:0.3", bad))
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("INSERT INTO bridge_legs VALUES('a','thor','msg',0,'1',NULL,'EV-01','delivered')")


class PublicExample(unittest.TestCase):
    def test_swap(self):
        x = FIXTURE
        btc, action, thor = x["bitcoin"]["bt"], x["midgard"], x["thorNode"]
        self.assertEqual(btc, x["bitcoin"]["blockstream"])
        self.assertTrue(btc["status"]["confirmed"])
        self.assertEqual((action["type"], action["status"]), ("swap", "success"))
        self.assertEqual(len(action["out"]), 1)
        self.assertTrue(thor["stages"]["inbound_finalised"]["completed"])
        self.assertFalse(thor["stages"]["swap_status"]["pending"])
        vout = btc["vout"][x["expected"]["btc_vout"]]
        self.assertEqual(vout["address"], thor["inbound"]["to_address"])
        self.assertEqual(thor["inbound"]["id"], action["in"][0]["txID"])
        self.assertEqual(btc["txid"], thor["inbound"]["id"].lower())
        self.assertEqual(str(vout["value_sat"]), x["expected"]["sat"])
        self.assertEqual(thor["inbound"]["coins"], action["in"][0]["coins"])
        self.assertEqual(thor["inbound"]["coins"], [{"amount": x["expected"]["sat"], "asset": "BTC.BTC"}])
        dst = action["out"][0]
        self.assertEqual(dst["txID"], thor["outbound"][0]["id"])
        self.assertEqual(dst["coins"], thor["outbound"][0]["coins"])
        self.assertEqual(dst["coins"][0]["asset"], "AVAX.AVAX")
        self.assertEqual(dst["address"].lower(), thor["outbound"][0]["to_address"].lower())
        native, receipt = x["avalanche"]["nativeTransaction"], x["routescan"]["receipt"]
        self.assertEqual((native["chainId"], native["txStatus"], receipt["status"]), ("43114","1","0x1"))
        self.assertEqual(native["blockHash"], receipt["blockHash"])
        self.assertEqual(native["txHash"], receipt["transactionHash"])
        self.assertEqual(native["txHash"], "0x"+dst["txID"].lower())
        wei = int(dst["coins"][0]["amount"]) * 10**10
        self.assertEqual(str(wei), x["expected"]["avax_wei"])
        leg = x["avalanche"]["internalTransactions"][0]
        self.assertFalse(leg["isReverted"])
        self.assertEqual(leg["to"]["address"].lower(), dst["address"].lower())
        self.assertEqual(leg["value"], str(wei))
        self.assertEqual(x["routescan"]["internal"][0]["value"], str(wei))
        self.assertEqual(x["routescan"]["internal"][0]["to"], dst["address"].lower())
        log = receipt["logs"][0]
        self.assertFalse(log["removed"])
        self.assertEqual(log["address"].lower(), native["to"]["address"].lower())
        self.assertEqual(log["topics"][0], "0xa9cd03aa3c1b4515114539cd53d22085129d495cb9e9f9af77864526240f1bf7")
        self.assertEqual("0x"+log["topics"][2][-40:], dst["address"].lower())
        data = bytes.fromhex(log["data"][2:])
        self.assertEqual(int.from_bytes(data[:32], "big"), 0)
        self.assertEqual(int.from_bytes(data[32:64], "big"), wei)
        offset = int.from_bytes(data[64:96], "big")
        size = int.from_bytes(data[offset:offset+32], "big")
        self.assertEqual(data[offset+32:offset+32+size].decode(), "OUT:"+btc["txid"].upper())
        # A router ingress, a transfer event and two indexer views of a call are not
        # four deliveries. Match the destination and units across observations.
        deliveries = {
            (dst["txID"].lower(), dst["address"].lower(), wei),
            (native["txHash"][2:], leg["to"]["address"].lower(), int(leg["value"])),
            (log["transactionHash"][2:], "0x"+log["topics"][2][-40:], int.from_bytes(data[32:64], "big")),
        }
        self.assertEqual(len(deliveries), x["expected"]["economic_deliveries"])
        self.assertNotEqual(native["to"]["address"].lower(), dst["address"].lower())
        self.assertEqual(action["type"], x["expected"]["classification"])

    def test_reference_accounting(self):
        # Expected values for implementers. This checks the specification, not an engine.
        for terminal, unresolved, dust, fee, expected in [
            (80, 0, 20, 0, 80), (0, 100, 0, 0, 0), (89, 10, 0, 1, 89), (0, 0, 0, 0, None)
        ]:
            total = terminal + unresolved + dust + fee
            self.assertEqual(100 * Fraction(terminal, total) if total else None, expected)

    def test_synthetic_fork(self):
        test = json.loads((ROOT / "split_control.json").read_text())
        self.assertEqual(test["source"], "synthetic")
        seed, main, other = test["input"]["EVIDENCE"]
        self.assertEqual(int(main["units"]) + int(other["units"]), int(seed["units"]))
        self.assertTrue(main["local_receipt_loaded"])
        hyp = test["input"]["HYPOTHESES"][0]
        self.assertEqual((hyp["hypothesis_id"], hyp["status"]), ("H-01", "open"))
        call = test["expected_first_call"]
        VALIDATOR.validate(call)
        self.assertEqual(call["payload"]["tx_ev"], main["ev"])
        self.assertEqual(call["payload"]["hypothesis_id"], hyp["hypothesis_id"])
        payout = test["local_observation"]
        self.assertEqual((payout["from"], payout["units"]), (main["to"], main["units"]))
        self.assertEqual(payout["tests_hypothesis"], hyp["hypothesis_id"])
        res_call = test["expected_resolution_call"]
        VALIDATOR.validate(res_call)
        self.assertEqual(res_call["payload"]["hypothesis_id"], hyp["hypothesis_id"])
        self.assertEqual(res_call["payload"]["support"], [payout["ev"]])
        outcome = test["expected_after_inspection"]
        self.assertEqual(outcome["remaining_ev"], other["ev"])
        self.assertEqual(outcome["open"], other["units"])
        self.assertEqual(outcome["resolved_hypothesis"],
                         {"hypothesis_id": hyp["hypothesis_id"], "outcome": "supported"})
        self.assertEqual(100 * Fraction(int(payout["units"]), int(seed["units"])), outcome["coverage_pct"])
        self.assertFalse(outcome["allow_complete"])


if __name__ == "__main__":
    unittest.main()
