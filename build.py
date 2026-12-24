"""Build only from immutable local extracts. Source retrieval is a separate step."""
import csv, json, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
WEB=ROOT/'web' if (ROOT/'web').is_dir() else ROOT

def csvrows(p):
    with p.open(encoding='utf8',newline='') as f:
        return list(csv.DictReader(f))

def emit(payload):
    text=json.dumps(payload,ensure_ascii=False,separators=(',',':'),allow_nan=False).replace('<','\\u003c')
    (WEB/'data.js').write_text('"use strict";\nconst DATA='+text+';\n',encoding='utf8')

def archive(folder):
    root=ROOT/folder
    saves={p.parent.name:json.loads(p.read_text()) for p in root.glob('*/sources.json')}
    times=[(m['captured_utc'],k)for k,m in saves.items()]
    for p in (root/'checks').glob('*.json'):
        c=json.loads(p.read_text())
        times.append((c['captured_utc'],c['edition']))
    for date,key in sorted(times):
        folderpath=root/key
        f=folderpath/'counts.csv'
        materials=f.read_bytes()+b''.join(p.read_bytes()for p in sorted(folderpath.glob('*_MetaData.csv')))
        if not key==hashlib.sha256(materials).hexdigest()[:16] or key not in saves:
            raise ValueError('Archive mismatch')
        yield date[:10],key,csvrows(f)
def build():
    checked,key,rows=list(archive('editions'))[-1]
    data={'checked':checked,'edition':key,'monthly':{},'fiscal_year':{},'local':{}}
    fields={'Total':0,'Remand,':1,'Sentenced,':2,'Sentenced':2,'Other':3}
    for r in rows:
        area=r['geography'].replace('Provinces and Territories','Provinces and territories')
        if area in ['Federal jurisdiction','Canada, total']:continue
        group=data[r['frequency']].setdefault(area,{})
        line=group.setdefault(r['period'],[None]*4)
        slot=fields[r['measure'].split(' ')[0]]
        if r['average_count']:
            line[slot]=float(r['average_count'])
    for freq in ['monthly','fiscal_year']:
        if len(data[freq])<14:raise ValueError('Unexpected coverage')
        for rows in data[freq].values():
            for total,remand,*_ in rows.values():
                if total is not None and remand is not None and (remand<0 or remand>total):
                    raise ValueError('Out-of-range average')
    for pop in ['adult','youth']:
        merged={'quarterly':{},'annual':{}}
        folder='manitoba' if pop=='adult' else 'manitoba-youth'
        for date,k,local in archive(folder):
            for r in local:
                label=(r['fiscal_year']+' '+r['quarter']).strip()
                merged[r['frequency']][label]=[int(r[f'average_{pop}_remand']),int(r['reported_percent'])]
        data['local'][pop]=dict(**merged,checked=date,edition=k)
    emit(data)
if __name__=='__main__':build()
