import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from collector import connect, publish


class HTTPTests(unittest.TestCase):
    def test_read_only_api_and_stale_health(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, 'snapshot.sqlite')
            db = connect(path)
            publish(db, [dict(id=str(i), current_price=1) for i in range(4500)], 1000)
            db.close()
            with socket.socket() as sock:
                sock.bind(('127.0.0.1', 0))
                port = sock.getsockname()[1]
            process = subprocess.Popen([sys.executable, str(Path(__file__).with_name('collector.py')), 'serve', '--db', path, '--port', str(port)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            base = f'http://127.0.0.1:{port}'
            try:
                for _ in range(100):
                    try:
                        with urllib.request.urlopen(base+'/api/market-snapshot-page?page=8&limit=500', timeout=1) as response:
                            page = json.load(response)
                            self.assertEqual(response.headers['Cache-Control'], 'no-store')
                        break
                    except urllib.error.URLError:
                        if process.poll() is not None:
                            self.fail('server exited')
                        time.sleep(0.02)
                else:
                    self.fail('server did not start')
                self.assertEqual(page['data'][0]['id'], '4000')
                self.assertTrue(page['stale'])
                for route, expected in [('/health',503),('/unknown',404),('/api/market-snapshot-page?page=bad',400)]:
                    with self.assertRaises(urllib.error.HTTPError) as error:
                        urllib.request.urlopen(base+route, timeout=1)
                    self.assertEqual(error.exception.code, expected)
                    error.exception.close()
                with self.assertRaises(urllib.error.HTTPError) as error:
                    urllib.request.urlopen(urllib.request.Request(base+'/api/market-snapshot-page', data=b'{}', method='POST'), timeout=1)
                self.assertEqual(error.exception.code, 501)
                error.exception.close()
                db = connect(path)
                self.assertEqual(db.execute('SELECT COUNT(*) FROM snapshots').fetchone()[0],1)
                db.close()
            finally:
                process.terminate()
                process.wait(timeout=5)


if __name__ == '__main__':
    unittest.main()
