import unittest,before as bench
class Delivery(unittest.TestCase):
    def test_reconcile(self):
        for count in [1,4,8]:
            r=bench.measure(count,'probe')
            self.assertEqual(r['digest'],bench.digest)
            self.assertEqual(r['repeated'],0)
    def test_interrupted(self):
        self.assertEqual(bench.measure(4,'queue')['repeated'],bench.CHUNK)
