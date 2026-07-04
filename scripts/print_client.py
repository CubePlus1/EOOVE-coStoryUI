#!/usr/bin/env python3
import argparse
import json
import shlex
import subprocess
import sys
import time
from pathlib import Path
from urllib import error, parse, request


class PrintCommandError(RuntimeError):
    pass


class PrintAckError(RuntimeError):
    pass


def fetch_pending(base_url, limit=5):
    query = parse.urlencode({"limit": int(limit)})
    with request.urlopen(f"{base_url.rstrip('/')}/api/print/pending?{query}", timeout=10) as response:
        return json.loads(response.read().decode("utf-8"))


def ack_tickets(base_url, ticket_ids):
    if not ticket_ids:
        return {"acked": 0}
    body = json.dumps({"ticketIds": ticket_ids}).encode("utf-8")
    req = request.Request(
        f"{base_url.rstrip('/')}/api/print/ack",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with request.urlopen(req, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise PrintAckError(f"print ack failed: HTTP {exc.code} {detail}") from exc


def load_state(state_file):
    if not state_file.exists():
        return set()
    payload = json.loads(state_file.read_text(encoding="utf-8"))
    return {int(ticket_id) for ticket_id in payload.get("printedTicketIds", [])}


def save_state(state_file, printed_ticket_ids):
    state_file.parent.mkdir(parents=True, exist_ok=True)
    payload = {"printedTicketIds": sorted(int(ticket_id) for ticket_id in printed_ticket_ids)}
    tmp_file = state_file.with_suffix(f"{state_file.suffix}.tmp")
    tmp_file.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp_file.replace(state_file)


def render_ticket(ticket):
    payload = ticket.get("payload") or {}
    lines = [
        "EOOVE PRINT TICKET",
        f"Ticket ID: {ticket.get('ticketId')}",
        f"Kind: {ticket.get('kind', '')}",
        f"Receipt: {payload.get('receiptNo', payload.get('trackingId', ''))}",
        f"Idea: {payload.get('idea', '')}",
        f"Investor: {payload.get('investorName', '')}",
        f"QR URL: {payload.get('qrUrl', '')}",
        "",
        "Raw Payload:",
        json.dumps(ticket, ensure_ascii=False, indent=2),
        "",
    ]
    return "\n".join(lines)


def write_ticket(out_dir, ticket):
    out_dir.mkdir(parents=True, exist_ok=True)
    ticket_id = int(ticket["ticketId"])
    kind = safe_filename_part(str(ticket.get("kind") or "ticket"))
    path = out_dir / f"ticket-{ticket_id}-{kind}.txt"
    path.write_text(render_ticket(ticket), encoding="utf-8")
    return path


def safe_filename_part(value):
    cleaned = "".join(char if char.isalnum() or char in ("-", "_") else "-" for char in value)
    return cleaned.strip("-") or "ticket"


def run_print_command(command, ticket, ticket_path):
    if not command:
        return
    ticket_id = str(ticket["ticketId"])
    formatted = command.format(path=shlex.quote(str(ticket_path)), ticket_id=shlex.quote(ticket_id))
    completed = subprocess.run(shlex.split(formatted), check=False)
    if completed.returncode != 0:
        raise PrintCommandError(f"print command failed for ticket {ticket_id}: exit {completed.returncode}")


def process_once(base_url, out_dir, state_file, limit=5, command=None, dry_run=False):
    out_dir = Path(out_dir)
    state_file = Path(state_file)
    printed_ticket_ids = load_state(state_file)
    tickets = fetch_pending(base_url, limit=limit)
    processed = []
    skipped = []

    for ticket in tickets:
        ticket_id = int(ticket["ticketId"])
        if ticket_id in printed_ticket_ids:
            skipped.append(ticket_id)
            continue
        ticket_path = write_ticket(out_dir, ticket)
        if dry_run:
            print(ticket_path)
        else:
            run_print_command(command, ticket, ticket_path)
        printed_ticket_ids.add(ticket_id)
        processed.append(ticket_id)

    if processed:
        save_state(state_file, printed_ticket_ids)
    ack_ids = processed + skipped
    if ack_ids:
        ack_tickets(base_url, ack_ids)
    return {"processed": processed, "skipped": skipped}


def main():
    parser = argparse.ArgumentParser(
        description="Poll EOOVE print tickets and hand them to a local printer."
    )
    parser.add_argument(
        "--base-url",
        default="http://127.0.0.1:8000",
        help="EOOVE backend base URL.",
    )
    parser.add_argument("--interval", type=float, default=2.0, help="Polling interval seconds.")
    parser.add_argument("--limit", type=int, default=5, help="Max tickets fetched per poll.")
    parser.add_argument("--once", action="store_true", help="Run one poll and exit.")
    parser.add_argument(
        "--out-dir",
        default="./printed",
        help="Directory where printable ticket text files are written.",
    )
    parser.add_argument(
        "--state-file",
        default="./printed/state.json",
        help="Local printed-id state file used to suppress duplicate physical prints.",
    )
    parser.add_argument(
        "--command",
        default="",
        help="Optional local print command template, e.g. 'lp {path}'. Supports {path} and {ticket_id}.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Write ticket files and ack them without invoking --command.",
    )
    args = parser.parse_args()

    while True:
        try:
            result = process_once(
                base_url=args.base_url,
                out_dir=Path(args.out_dir),
                state_file=Path(args.state_file),
                limit=args.limit,
                command=args.command or None,
                dry_run=args.dry_run,
            )
            if result["processed"] or result["skipped"]:
                print(
                    f"[print] processed={result['processed']} skipped={result['skipped']}",
                    flush=True,
                )
            if args.once:
                return
            time.sleep(args.interval)
        except KeyboardInterrupt:
            print("\n[print] stopped")
            return
        except (
            error.URLError,
            TimeoutError,
            OSError,
            ValueError,
            PrintCommandError,
            PrintAckError,
        ) as exc:
            print(f"[warn] {exc}", file=sys.stderr, flush=True)
            if args.once:
                raise SystemExit(1)
            time.sleep(args.interval)


if __name__ == "__main__":
    main()
