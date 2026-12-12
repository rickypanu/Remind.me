"""One-off clean-up after removing Groups and Organizations (v46). Safe to run any time; optional.

The code no longer reads any of this, so leaving it does no harm. This only frees space and tidies the database:

* drops the collections ``groups``, ``group_members``, ``group_posts``, ``group_reports``, ``orgs``, ``org_members``
* removes the leftover fields ``group_post_id``, ``group_id``, ``org_id``, ``seen_at``, ``group_kind``, ``rsvp``
  from reminders. Reminders that people got from a group STAY in their list, as ordinary reminders.

    python -m scripts.remove_groups            # dry run: prints what would change, changes nothing
    python -m scripts.remove_groups --apply    # performs the changes
"""

import argparse
import asyncio
import sys

COLLECTIONS = ("groups", "group_members", "group_posts", "group_reports", "orgs", "org_members")
TASK_FIELDS = ("group_post_id", "group_id", "org_id", "seen_at", "group_kind", "rsvp")


async def main(do_apply: bool) -> int:
    from app.db.client import open_database  # imported late so `--help` works without a configured .env

    client, db = open_database()
    try:
        existing = set(await db.list_collection_names())
        for name in COLLECTIONS:
            if name in existing:
                print(f"collection {name}: {await db[name].count_documents({})} document(s)")
        query = {"$or": [{f: {"$exists": True}} for f in TASK_FIELDS]}
        print(f"reminders with leftover group fields: {await db['tasks'].count_documents(query)}")

        if not do_apply:
            print("\nDry run. Re-run with --apply to make these changes.")
            return 0
        for name in COLLECTIONS:
            if name in existing:
                await db[name].drop()
        await db["tasks"].update_many(query, {"$unset": {f: "" for f in TASK_FIELDS}})
        for index in ("ix_tasks_group_post",):
            try:
                await db["tasks"].drop_index(index)
            except Exception:  # noqa: BLE001 - not there: nothing to do
                pass
        print("\nApplied.")
        return 0
    finally:
        await client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="make the changes (default is a dry run)")
    sys.exit(asyncio.run(main(parser.parse_args().apply)))
