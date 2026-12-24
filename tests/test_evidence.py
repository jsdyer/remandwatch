"""Independent checks on the scope and units of the published data."""
from pathlib import Path
import json,unittest
class Data(unittest.TestCase):
    def test_published_values(self):
        text=(Path(__file__).resolve().parents[1]/'web/data.js').read_text()
        data=json.loads(text.split('=',1)[1].strip().removesuffix(';'))
        self.assertTrue(data)
        for freq in ('monthly','fiscal_year'):
            for area,series in data[freq].items():
                for key,values in series.items():
                    total,remand=values[:2]
                    if total is not None and remand is not None:
                        assert 0<=remand<=total,(area,key,values)
