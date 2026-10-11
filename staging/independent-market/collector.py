"""Isolated staging prototype. Never reads or writes Cloudflare or chain state."""
import argparse
import json
import math
import sqlite3
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer


def connect(path):
    db = sqlite3.connect(path)
    db.execute('CREATE TABLE IF NOT EXISTS snapshots (id INTEGER PRIMARY KEY, captured_at INTEGER NOT NULL, source TEXT NOT NULL, payload TEXT NOT NULL)')
    return db


def publish(db, rows, captured_at, source='coinlore', minimum=4500):
    if not isinstance(rows, list) or len(rows) < minimum:
        raise ValueError('asset coverage below acceptance floor')
    ids = set()
    for row in rows:
        if not row.get('id') or row['id'] in ids:
            raise ValueError('missing or duplicate provider asset identity')
        ids.add(row['id'])
        price = row.get('current_price')
        if isinstance(price, bool) or not isinstance(price, (int, float)) or not math.isfinite(price) or price < 0:
            raise ValueError('invalid price')
    if not isinstance(captured_at, int) or captured_at <= 0 or captured_at > int(time.time()*1000):
        raise ValueError('invalid capture timestamp')
    payload = json.dumps(rows, allow_nan=False)
    with db:
        latest = db.execute('SELECT MAX(captured_at) FROM snapshots').fetchone()[0]
        if latest is not None and captured_at <= latest:
            raise ValueError('snapshot timestamp must advance')
        db.execute('INSERT INTO snapshots(captured_at,source,payload) VALUES(?,?,?)', (captured_at, source, payload))
        db.execute('DELETE FROM snapshots WHERE id NOT IN (SELECT id FROM snapshots ORDER BY id DESC LIMIT 12)')


def read_page(db, page=0, limit=500, now=None):
    row = db.execute('SELECT captured_at,source,payload FROM snapshots ORDER BY id DESC LIMIT 1').fetchone()
    if row is None:
        raise LookupError('snapshot unavailable')
    captured, source, payload = row
    rows = json.loads(payload)
    limit = max(100, min(500, limit))
    pages = max(1, math.ceil(len(rows)/limit))
    page = max(0, min(page, pages-1))
    age = max(0, (int(time.time()*1000) if now is None else now)-captured)
    return dict(source=source, capturedAt=captured, ageMs=age, stale=age > 900000,
                totalAssets=len(rows), page=page, pageSize=limit, totalPages=pages,
                hasMore=page+1 < pages, data=rows[page*limit:(page+1)*limit])


def collect():
    rows = []
    for start in range(0, 5000, 100):
        url = f'https://api.coinlore.net/api/tickers/?start={start}&limit=100'
        for attempt in range(3):
            try:
                request = urllib.request.Request(url, headers={'Accept':'application/json','User-Agent':'KriptoAman-Staging-Collector/1'})
                with urllib.request.urlopen(request, timeout=12) as response:
                    data = json.load(response)['data']
                if not isinstance(data, list):
                    raise ValueError('invalid provider page')
                break
            except Exception:
                if attempt == 2:
                    raise
                time.sleep(attempt+1)
        for item in data:
            rows.append(dict(id='coinlore-'+str(item['id']), symbol=item['symbol'].upper(),
                             name=item['name'], current_price=float(item['price_usd']),
                             market_cap=float(item['market_cap_usd']), total_volume=float(item['volume24']),
                             price_change_percentage_24h=float(item['percent_change_24h']),
                             market_cap_rank=int(item['rank']), image='', sparkline_in_7d={'price':[]}))
    return rows


def serve(db, port):
    from urllib.parse import urlparse, parse_qs
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            url = urlparse(self.path)
            status = 200
            try:
                if url.path not in ('/health', '/api/market-snapshot-page'):
                    status, body = 404, {'error':'unknown route'}
                else:
                    query = parse_qs(url.query)
                    body = read_page(db, int(query.get('page',['0'])[0]), int(query.get('limit',['500'])[0]))
                    if url.path == '/health':
                        body.pop('data')
                        body['healthy'] = not body['stale'] and body['totalAssets'] >= 4500
                        status = 200 if body['healthy'] else 503
            except ValueError:
                status, body = 400, {'error':'invalid request'}
            except Exception:
                status, body = 503, {'error':'snapshot unavailable'}
            raw = json.dumps(body, allow_nan=False).encode()
            self.send_response(status)
            self.send_header('Content-Type','application/json')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length',str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
    HTTPServer(('127.0.0.1', port), Handler).serve_forever()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['collect','serve'])
    parser.add_argument('--db', required=True)
    parser.add_argument('--port', type=int, default=8787)
    args = parser.parse_args()
    db = connect(args.db)
    if args.mode == 'collect':
        started = int(time.time()*1000)
        try:
            publish(db, collect(), started)
            print(json.dumps({'status':'published','capturedAt':started}))
        except Exception as error:
            print(json.dumps({'status':'failed','errorType':type(error).__name__,'startedAt':started}))
            raise SystemExit(1)
    else:
        serve(db, args.port)
