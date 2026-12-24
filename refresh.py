"""Build a dated, reproducible release from two public Statistics Canada tables."""
import csv, hashlib, io, json, zipfile
from datetime import datetime, timezone
from pathlib import Path
import subprocess

def read(pid, period, dimension):
    url = f'https://www150.statcan.gc.ca/n1/tbl/csv/{pid}-eng.zip'
    raw = subprocess.check_output(['curl','-fsSL','--max-time','90','--retry','2','--proto','=https',url])
    archive = zipfile.ZipFile(io.BytesIO(raw))
    source = csv.DictReader(io.StringIO(archive.read(f'{pid}.csv').decode('utf-8-sig')))
    data = []
    keys = set()
    for row in source:
        if period == 'monthly' and row['Sex'] != 'Total, sex':
            continue
        measure = row[dimension]
        if not measure.endswith('actual-in count'):
            continue
        if row['UOM'] != 'Persons' or row['SCALAR_FACTOR'] != 'units':
            raise ValueError('Review units')
        key = row['REF_DATE'], row['GEO'], measure
        if key in keys or (row['VALUE'] and float(row['VALUE']) < 0):
            raise ValueError(key)
        keys.add(key)
        data.append(dict(table_id=pid, frequency=period, period=key[0], geography=key[1],
                         dguid=row['DGUID'], measure=measure, average_count=row['VALUE'],
                         missing=int(not row['VALUE']), status=row['STATUS'], symbol=row['SYMBOL'],
                         terminated=row['TERMINATED'], vector=row['VECTOR']))
    if len(data) < 2000 or len({r['measure'] for r in data}) != 4:
        raise ValueError('Review incomplete or changed table')
    info = dict(url=url, sha256=hashlib.sha256(raw).hexdigest(), count=len(data),
                first=min(r['period'] for r in data), last=max(r['period'] for r in data),
                missing=sum(r['missing'] for r in data))
    return data, info, archive.read(f'{pid}_MetaData.csv')

def main():
    entries = {}
    notes = {}
    rows = []
    for pid, freq, dim in [('35100154','fiscal_year','Custodial and community supervision'),
                           ('35100175','monthly','Custodial supervision')]:
        records, entries[pid], notes[pid] = read(pid, freq, dim)
        rows.extend(records)
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=list(rows[0]), lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
    payload = buffer.getvalue().encode()
    captured = datetime.now(timezone.utc).isoformat(timespec='seconds')
    digest = hashlib.sha256(payload + b''.join(notes.values())).hexdigest()
    out = Path(__file__).resolve().parent/'editions'/digest[:16]
    if out.exists():
        if (out/'counts.csv').read_bytes() != payload or any(
            (out/(k+'_MetaData.csv')).read_bytes()!=v for k,v in notes.items()):
            raise ValueError('Conflicting archive contents')
    else:
        out.mkdir(parents=True)
        (out/'counts.csv').write_bytes(payload)
        for pid, note in notes.items():
            (out/(pid+'_MetaData.csv')).write_bytes(note)
        (out/'sources.json').write_text(json.dumps(dict(captured_utc=captured,
            sha256=digest, sources=entries), indent=2)+'\n', encoding='utf-8')
    check = out.parent/'checks'
    check.mkdir(exist_ok=True)
    (check/(captured.replace(':','-')+'.json')).write_text(json.dumps(dict(captured_utc=captured, edition=out.name, sources=entries),indent=2)+'\n',encoding='utf8')
    print(captured, out.name, len(rows), 'rows')

if __name__ == '__main__':
    main()
