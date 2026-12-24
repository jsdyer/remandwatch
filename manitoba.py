"""Save Manitoba Justice's rolling fiscal-quarter series and annual supplements."""
import csv, datetime, hashlib, io, json, re, subprocess
from pathlib import Path

def collect(pop):
    records, sources = [], {}
    for term, minimum in [('quarterly', 8), ('annual', 5)]:
        url = f'https://www.gov.mb.ca/justice/cjsm/pubs/{pop}_remand-{term}.pdf'
        data = subprocess.check_output(['curl','-fsSL','--max-time','90','--retry','2','--proto','=https',url])
        if not data.startswith(b'%PDF-'):
            raise ValueError('Review the new file links at https://www.gov.mb.ca/justice/cjsm/remand.html')
        text = subprocess.check_output(['pdftotext','-layout','-','-'],input=data).decode()
        pattern = r'(?m)^\s*(\d{4}/\d{4})(?:\s+(Q[1-4]))?\s+([\d,]+)\s+(\d+)%'
        matches = re.findall(pattern,text)
        if (len(matches)<minimum or f'{pop.title()} remand population' not in text
                or len(matches)!=len(re.findall(r'\d{4}/\d{4}',text))):
            raise ValueError('Review layout')
        keys = set()
        for fiscal, quarter, avg, percent in matches:
            if (bool(quarter)!=(term=='quarterly') or (fiscal,quarter) in keys
                    or not 0<=int(percent)<=100):
                raise ValueError('Unexpected data')
            keys.add((fiscal,quarter))
            records.append([term,fiscal,quarter,int(avg.replace(',','')),int(percent)])
        sources[term] = dict(url=url, sha256=hashlib.sha256(data).hexdigest(), rows=len(matches))
    buf = io.StringIO()
    csv.writer(buf,lineterminator='\n').writerows([
        ['frequency','fiscal_year','quarter',f'average_{pop}_remand','reported_percent'],*records])
    payload = buf.getvalue().encode()
    digest = hashlib.sha256(payload).hexdigest()
    out = Path(__file__).resolve().parent/('manitoba' if pop=='adult' else 'manitoba-youth')/digest[:16]
    now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
    if not out.exists():
        out.mkdir(parents=True)
        (out/'counts.csv').write_bytes(payload)
        (out/'sources.json').write_text(json.dumps(dict(captured_utc=now,sha256=digest,
            sources=sources),indent=2)+'\n',encoding='utf-8')
    elif (out/'counts.csv').read_bytes()!=payload:
        raise ValueError('Conflicting archive contents')
    check = out.parent/'checks'
    check.mkdir(exist_ok=True)
    (check/(now.replace(':','-')+'.json')).write_text(json.dumps(dict(captured_utc=now, edition=out.name, sources=sources),indent=2)+'\n',encoding='utf8')
    print(now, out.name, len(records), 'rows')

if __name__ == '__main__':
    collect('adult')
    collect('youth')
