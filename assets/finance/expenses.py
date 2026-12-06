"""Orbit daily expenses. Integer paise, standard-library only, offline.

Use in Python: calculate({"rows": [...], "visible_ids": [...]})
CLI: python expenses.py expenses.json --csv expenses.csv
Each row: id, name, date (YYYY-MM-DD), amount (integer paise), category,
scale ('small' or 'major'), method, memo. No banking connection is used.
"""
import csv
import json
from datetime import date


def summarize(rows):
    result = dict(total=0, count=len(rows), small=0, major=0,
                  days={}, months={}, categories={}, methods={})
    for row in rows:
        amount = row['amount']
        result['total'] += amount
        result[row['scale']] += amount
        for group, key in [('days', row['date']), ('months', row['date'][:7]),
                           ('categories', row['category']), ('methods', row.get('method', 'Other'))]:
            result[group][key] = result[group].get(key, 0) + amount
    result['average'] = result['total'] // max(1, len(result['days']))
    return result


def calculate(payload):
    rows = payload.get('rows')
    if not isinstance(rows, list) or len(rows) > 5000:
        raise ValueError('Calculate up to 5,000 active expenses at a time. Archive older entries first.')
    seen = set()
    for row in rows:
        if not isinstance(row, dict) or not isinstance(row.get('id'), str) or row['id'] in seen:
            raise ValueError('Every expense needs a unique ID.')
        seen.add(row['id'])
        if type(row.get('amount')) is not int or not 0 < row['amount'] <= 999999999999:
            raise ValueError('Invalid expense amount; use positive integer paise.')
        if row.get('scale') not in ('small', 'major'):
            raise ValueError('Choose small or major expense.')
        if not isinstance(row.get('date'), str) or date.fromisoformat(row['date']).isoformat() != row['date']:
            raise ValueError('Choose a valid expense date.')
        if not isinstance(row.get('name'), str) or not row['name'].strip() or len(row['name']) > 100:
            raise ValueError('Add an expense description (up to 100 characters).')
        if not isinstance(row.get('category'), str) or not row['category'].strip() or len(row['category']) > 80:
            raise ValueError('Choose an expense category.')
        if not isinstance(row.get('method', 'Other'), str) or len(row.get('method', 'Other')) > 40:
            raise ValueError('Invalid payment method.')
    visible = payload.get('visible_ids', list(seen))
    if not isinstance(visible, list) or any(not isinstance(key, str) or key not in seen for key in visible):
        raise ValueError('The expense selection changed. Refresh and retry.')
    ids = set(visible)
    return dict(all=summarize(rows), selection=summarize([row for row in rows if row['id'] in ids]))


def main():
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', help='JSON array of expense rows, or a calculate payload')
    parser.add_argument('--csv', help='Write individual entries as CSV')
    args = parser.parse_args()
    with open(args.input, encoding='utf-8-sig') as stream:
        payload = json.load(stream)
    if isinstance(payload, list):
        payload = {'rows': payload}
    result = calculate(payload)
    print(json.dumps(result, indent=2, ensure_ascii=False))
    if args.csv:
        with open(args.csv, 'w', newline='', encoding='utf-8-sig') as stream:
            writer = csv.writer(stream)
            writer.writerow(['Date', 'Description', 'Category', 'Size', 'Payment method', 'Amount (INR)'])
            for row in payload['rows']:
                safe = lambda text: "'" + text if text.lstrip().startswith(('=', '+', '-', '@')) else text
                writer.writerow([row['date'], safe(row['name']), safe(row['category']), row['scale'],
                                 safe(row.get('method', 'Other')), f"{row['amount']//100}.{row['amount']%100:02}"])


if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1:
        main()
