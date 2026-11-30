import json
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from bench import summarize

class BenchTest(unittest.TestCase):
    def rows(self,folder,latency=1):
        rows=[]
        for candidate in [True,False]:
            for side in ['elf','goblin']:
                rows.append(dict(bot=str(folder/'source/bot.ts') if candidate else '/other/kit-fox/bot.ts',side=side,seed=0,
                    counts={'observations':10,'echoed_action_ticks':10},max_response_ms={'action':latency if candidate else 1},
                    forfeit=False,stderr_tail=[],result={'score':6 if candidate else 5,'n_gifts':10}))
        return rows
    def run_summary(self,latency):
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp);(folder/'protocol-audit.json').write_text(json.dumps(self.rows(folder,latency)))
            return summarize(folder)
    def test_identity_uses_entry_path_not_fox_name(self):
        s=self.run_summary(1)
        self.assertEqual((s['wins'],s['candidate_delivered'],s['opponent_delivered']),(1,6,5))
        self.assertTrue(s['valid'])
    def test_elapsed_overrun_is_not_qualified_even_if_runner_accepted_reply(self):
        s=self.run_summary(150)
        self.assertFalse(s['valid'])
        self.assertTrue(s['runner_valid'])
        self.assertEqual(s['protocol']['candidate']['deadline_overruns'],{'action':150})

if __name__=='__main__':unittest.main()
