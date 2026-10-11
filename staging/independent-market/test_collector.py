import unittest
from collector import connect, publish, read_page


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        self.db = connect(':memory:')
        self.rows = [dict(id=str(i), current_price=1) for i in range(4500)]

    def tearDown(self):
        self.db.close()

    def test_failed_refresh_preserves_snapshot(self):
        publish(self.db, self.rows, 1000)
        with self.assertRaises(ValueError):
            publish(self.db, self.rows[:10], 2000)
        self.assertEqual(read_page(self.db)['capturedAt'], 1000)

    def test_invalid_price_and_duplicate_rejected(self):
        self.rows[1]['current_price'] = float('nan')
        with self.assertRaises(ValueError):
            publish(self.db, self.rows, 1000)
        self.rows[1] = self.rows[0].copy()
        with self.assertRaises(ValueError):
            publish(self.db, self.rows, 1000)

    def test_freshness_and_pagination(self):
        publish(self.db, self.rows, 1000)
        page = read_page(self.db, 8, 500, now=902000)
        self.assertTrue(page['stale'])
        self.assertFalse(page['hasMore'])
        self.assertEqual(len(page['data']), 500)
        self.assertEqual(page['data'][0]['id'], '4000')

    def test_timestamp_regression_rejected(self):
        publish(self.db, self.rows, 2000)
        with self.assertRaises(ValueError):
            publish(self.db, self.rows, 1000)

    def test_empty_store_unavailable(self):
        with self.assertRaises(LookupError):
            read_page(self.db)


if __name__ == '__main__':
    unittest.main()
