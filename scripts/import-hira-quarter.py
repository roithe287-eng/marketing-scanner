"""Import the four public hospital fields from HIRA's licensed quarterly ZIP."""
import argparse
import csv
import gzip
import io
import json
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
parser.add_argument('quarter', help='Archive edition, e.g. 2026.9')
args = parser.parse_args()
with ZipFile(args.archive) as archive:
    member = next(item for item in archive.namelist() if item.startswith('1.병원정보서비스') and args.quarter in item and item.endswith('.csv'))
    with archive.open(member) as compressed, io.TextIOWrapper(compressed, encoding='cp949', newline='') as file:
        source = csv.DictReader(file)
        fields = ['요양기관명', '주소', '전화번호', '병원홈페이지']
        if not set(fields).issubset(source.fieldnames or []):
            raise ValueError('병원정보서비스 열 구성이 변경되었습니다.')
        rows = [[row[key].strip() for key in fields] for row in source if row['요양기관명'].strip()]
payload = json.dumps({'period': args.quarter, 'rows': rows}, ensure_ascii=False, separators=(',', ':')).encode()
target = Path(__file__).resolve().parents[1] / 'data/hira/hospitals.json.gz'
target.write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
print(f'{args.quarter} · {len(rows):,}개 의료기관 · {target.stat().st_size:,} bytes')
