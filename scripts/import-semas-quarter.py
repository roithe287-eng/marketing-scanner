"""Build district search files from the official nationwide SEMAS quarterly release."""
import csv
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import urllib.request
import zipfile

PERIOD = "2026.09"
URL = "https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId=FILE_000000007751774&fileDetailSn=1"
REGIONS = {"11":"서울","26":"부산","27":"대구","28":"인천","29":"광주","30":"대전","31":"울산","36":"세종","41":"경기","42":"강원","51":"강원","43":"충북","44":"충남","45":"전북","52":"전북","46":"전남","47":"경북","48":"경남","50":"제주"}
EXPECTED_SHA256 = "c83b30e7a1d1144864a91d0e1818abf360f565972878d6e3c88d75ceafe2286a"
GWANGJU = {"동구","서구","남구","북구","광산구"}

def region(row):
    if "전남광주" in row["시도명"]:
        return "광주" if row["시군구명"] in GWANGJU else "전남"
    return REGIONS[row["시도코드"]]

def build(archive, dest):
    manifest = []
    with zipfile.ZipFile(archive) as source:
        for member in source.infolist():
            if not member.filename.lower().endswith(".csv"):
                continue
            groups = {}
            with source.open(member) as stream:
                for row in csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig", newline="")):
                    address = row["도로명주소"] or row["지번주소"]
                    if not row["상호명"] or not address:
                        continue
                    key = (region(row), row["시군구명"] or "세종", row["시군구코드"])
                    groups.setdefault(key, []).append([row["상가업소번호"], row["상호명"], row["지점명"], row["상권업종소분류명"], address])
            for (area, district, code), records in groups.items():
                file = f"{code}-{len(manifest)}.gz"
                with gzip.open(dest / file, "wt", encoding="utf8", compresslevel=5) as out:
                    json.dump(records, out, ensure_ascii=False, separators=(",", ":"))
                manifest.append(dict(region=area, district=district, file=file, count=len(records)))
    total = sum(item["count"] for item in manifest)
    if len({item["region"] for item in manifest}) != 17 or total < 1_000_000:
        raise ValueError("Incomplete nationwide SEMAS release")
    (dest / "manifest.json").write_text(json.dumps(dict(period=PERIOD, total=total, districts=manifest), ensure_ascii=False))
    print(f"SEMAS {PERIOD}: {total:,} stores in {len(manifest)} district files")

if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    dest = root / "data/semas"
    cache = root / ".next/cache/semas" / PERIOD
    if not (cache / "manifest.json").is_file():
        cache.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=cache.parent) as tmp:
            stage = Path(tmp)
            if len(sys.argv)>1:
                archive = Path(sys.argv[1])
            else:
                archive = stage / "download.zip"
                with urllib.request.urlopen(URL, timeout=180) as src, archive.open("wb") as out:
                    shutil.copyfileobj(src, out, 1024*1024)
            digest = hashlib.sha256()
            with archive.open("rb") as source:
                for block in iter(lambda: source.read(1024*1024), b""):
                    digest.update(block)
            if digest.hexdigest() != EXPECTED_SHA256:
                raise ValueError("SEMAS quarterly release checksum mismatch")
            folder=stage / "index"
            folder.mkdir()
            build(archive, folder)
            os.replace(folder, cache)
    shutil.copytree(cache, dest, dirs_exist_ok=True)
