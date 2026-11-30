import collections
import importlib.util
import pathlib
import types
import unittest

path = pathlib.Path(__file__).with_name("run-match.py")
spec = importlib.util.spec_from_file_location("audit", path)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class AuditTests(unittest.TestCase):
    def inspect(self, line):
        owner = types.SimpleNamespace(QUEUED=16, counts=collections.Counter(), expect="action", expected_tick=7)
        queue = audit.AuditedQueue(owner)
        queue.put(line)
        self.assertEqual(queue.get(), line)
        return owner.counts

    def test_matching_tick(self):
        self.assertEqual(self.inspect(b'{"type":"action","tick":7,"moves":[]}'), {"echoed_action_ticks": 1})

    def test_schema_integer(self):
        self.assertEqual(self.inspect(b'{"type":"action","tick":7.0,"moves":[]}'), {"echoed_action_ticks": 1})

    def test_stale_tick(self):
        self.assertEqual(self.inspect(b'{"type":"action","tick":6}'), {"stale_tick": 1})

    def test_missing_tick(self):
        self.assertEqual(self.inspect(b'{"type":"action"}'), {"missing_integer_tick": 1})

    def test_boolean_tick(self):
        self.assertEqual(self.inspect(b'{"type":"action","tick":true}'), {"missing_integer_tick": 1})

    def test_wrong_type(self):
        self.assertEqual(self.inspect(b'{"type":"ready"}'), {"wrong_reply_type": 1})

    def test_malformed_json(self):
        self.assertEqual(self.inspect(b'{'), {"malformed_json": 1})

    def test_nonobject(self):
        self.assertEqual(self.inspect(b'[]'), {"nonobject_reply": 1})


if __name__ == "__main__":
    unittest.main()
