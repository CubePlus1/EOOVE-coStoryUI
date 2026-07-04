import json
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from scripts import print_client


class FakePrintApi:
    def __init__(self, pending, fail_ack=False):
        self.pending = pending
        self.fail_ack = fail_ack
        self.acks = []
        self.pending_limits = []
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), self._handler())
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)

    @property
    def base_url(self):
        host, port = self.server.server_address
        return f"http://{host}:{port}"

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, exc_type, exc, tb):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)

    def _handler(self):
        api = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, format, *args):
                return

            def do_GET(self):
                if not self.path.startswith("/api/print/pending"):
                    self.send_error(404)
                    return
                limit = 5
                if "limit=" in self.path:
                    limit = int(self.path.rsplit("limit=", 1)[1].split("&", 1)[0])
                api.pending_limits.append(limit)
                self._send_json(api.pending[:limit])

            def do_POST(self):
                if self.path != "/api/print/ack":
                    self.send_error(404)
                    return
                length = int(self.headers.get("Content-Length", "0"))
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
                api.acks.append(payload["ticketIds"])
                if api.fail_ack:
                    self.send_error(503)
                    return
                self._send_json({"acked": len(payload["ticketIds"])})

            def _send_json(self, payload):
                body = json.dumps(payload).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        return Handler


class PrintClientTest(unittest.TestCase):
    def test_process_once_writes_receipt_and_acks_successful_ticket(self):
        tickets = [
            {
                "ticketId": 41,
                "kind": "receipt",
                "payload": {
                    "receiptNo": "E01-I0041",
                    "idea": "给猫做相亲App",
                    "investorName": "七色",
                    "qrUrl": "https://eoove.tianmiao.fun/idea/41",
                },
            }
        ]
        with tempfile.TemporaryDirectory() as tmp, FakePrintApi(tickets) as api:
            out_dir = Path(tmp) / "printed"
            state_file = Path(tmp) / "state.json"

            result = print_client.process_once(
                base_url=api.base_url,
                out_dir=out_dir,
                state_file=state_file,
                limit=3,
                command=None,
                dry_run=False,
            )

            receipt_path = out_dir / "ticket-41-receipt.txt"
            self.assertEqual({"processed": [41], "skipped": []}, result)
            self.assertEqual([[41]], api.acks)
            self.assertEqual([3], api.pending_limits)
            self.assertIn("E01-I0041", receipt_path.read_text(encoding="utf-8"))
            self.assertIn("给猫做相亲App", receipt_path.read_text(encoding="utf-8"))
            self.assertEqual({"printedTicketIds": [41]}, json.loads(state_file.read_text()))

    def test_process_once_does_not_ack_or_mark_state_when_command_fails(self):
        tickets = [
            {
                "ticketId": 42,
                "kind": "receipt",
                "payload": {"receiptNo": "E01-I0042", "idea": "坏打印机"},
            }
        ]
        with tempfile.TemporaryDirectory() as tmp, FakePrintApi(tickets) as api:
            state_file = Path(tmp) / "state.json"

            with self.assertRaises(print_client.PrintCommandError):
                print_client.process_once(
                    base_url=api.base_url,
                    out_dir=Path(tmp) / "printed",
                    state_file=state_file,
                    limit=5,
                    command="python3 -c 'import sys; sys.exit(7)'",
                    dry_run=False,
                )

            self.assertEqual([], api.acks)
            self.assertFalse(state_file.exists())

    def test_process_once_skips_ticket_ids_already_in_local_state(self):
        tickets = [
            {
                "ticketId": 43,
                "kind": "receipt",
                "payload": {"receiptNo": "E01-I0043", "idea": "重复票据"},
            }
        ]
        with tempfile.TemporaryDirectory() as tmp, FakePrintApi(tickets) as api:
            state_file = Path(tmp) / "state.json"
            state_file.write_text(json.dumps({"printedTicketIds": [43]}), encoding="utf-8")

            result = print_client.process_once(
                base_url=api.base_url,
                out_dir=Path(tmp) / "printed",
                state_file=state_file,
                limit=5,
                command=None,
                dry_run=False,
            )

            self.assertEqual({"processed": [], "skipped": [43]}, result)
            self.assertEqual([[43]], api.acks)
            self.assertFalse((Path(tmp) / "printed").exists())

    def test_process_once_saves_local_state_before_ack_can_fail(self):
        tickets = [
            {
                "ticketId": 44,
                "kind": "receipt",
                "payload": {"receiptNo": "E01-I0044", "idea": "网络断开"},
            }
        ]
        with tempfile.TemporaryDirectory() as tmp, FakePrintApi(tickets, fail_ack=True) as api:
            state_file = Path(tmp) / "state.json"

            with self.assertRaises(print_client.PrintAckError):
                print_client.process_once(
                    base_url=api.base_url,
                    out_dir=Path(tmp) / "printed",
                    state_file=state_file,
                    limit=5,
                    command=None,
                    dry_run=False,
                )

            self.assertEqual([[44]], api.acks)
            self.assertEqual({"printedTicketIds": [44]}, json.loads(state_file.read_text()))

    def test_process_once_print_command_handles_ticket_paths_with_spaces(self):
        tickets = [
            {
                "ticketId": 45,
                "kind": "receipt",
                "payload": {"receiptNo": "E01-I0045", "idea": "路径空格"},
            }
        ]
        with tempfile.TemporaryDirectory(prefix="print client ") as tmp, FakePrintApi(tickets) as api:
            state_file = Path(tmp) / "state.json"
            command = (
                f"{sys.executable} -c "
                "\"import pathlib, sys; pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')\" "
                "{path}"
            )

            result = print_client.process_once(
                base_url=api.base_url,
                out_dir=Path(tmp) / "printed tickets",
                state_file=state_file,
                limit=5,
                command=command,
                dry_run=False,
            )

            self.assertEqual({"processed": [45], "skipped": []}, result)
            self.assertEqual([[45]], api.acks)


if __name__ == "__main__":
    unittest.main()
