#!/usr/bin/env python3
"""Merge authorized search-index text exports into cards.json; no site crawling.
Usage:
  python refresh-index.py --date 2026-12-31 --box BP01 --source https://dorasuta.jp/ultraman-cardgame/product-list?sid=9203 bp01-index.txt
Repeat for each box. Check the resulting diff before commit.
Supports the search index's numbered text output and explicit normal-price list entries.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlparse

BOX = re.compile(r'BP0[1-9]|EXB01|EXD02')
CARD = re.compile(r'(BP0[1-9]|EXB01|EXD02)-?(\d{3})$')
GRADE = {'EXP': 'ExP'}
BASE = {'C', 'U', 'R', 'RR', 'RRR', 'RRRR'}

def parse(text, box, source, date):
    lines = [re.sub(r'^L\d+: ?', '', x).strip() for x in text.splitlines()]
    lines = [x for x in lines if x]
    if not any('検索件数' in x for x in lines):
        raise ValueError('No indexed product-list count; refusing ambiguous input.')
    rows, excluded = {}, 0
    for i, line in enumerate(lines):
        m = re.fullmatch(r'\* 【\d+†(.+?(?:BP0[1-9]|EXB01|EXD02)-?\d{3}.*?)】', line)
        if not m or i+3 >= len(lines):
            continue
        name, rarity, sku, price = m[1], lines[i+1], lines[i+2], lines[i+3]
        prev = lines[max(0,i-2):i]
        if '特価' in name or 'プレイ用' in name or any(re.fullmatch(r'【\d+†Image: (特価|プレイ用)】', x) for x in prev):
            excluded += 1
            continue
        n = CARD.search(sku)
        amount = re.fullmatch(r'\* ([\d,]+)円', price)
        if not n or not amount or not re.fullmatch(r'[A-Za-z-]+', rarity):
            continue
        rarity = GRADE.get(rarity,rarity)
        number = n[1]+'-'+n[2]
        serial = re.search(r'[\[(](\d{2}/\d{2})[\])]', name)
        signed = '直筆サイン' in name
        parallel = ' · '.join(filter(None, [serial[1] if serial else '', '재수록' if n[1]!=box else '', '직필 사인' if signed else '']))
        clean = re.sub(r'\((?:(?:[A-Za-z]+)?[\[(]|(?:[A-Z0-9-]+)?(?:BP0[1-9]|EXB01|EXD02)-?\d{3}|[A-Za-z]+\s+(?:BP0[1-9]|EXB01|EXD02)-?\d{3}|BP0[1-9]-?Re).*$', '', name, flags=re.I).strip()
        row = {'set':box,'number':number,'rarity':rarity,'name':clean,'ja':clean,'yen':int(amount[1].replace(',','')),'stock':not any('†SOLDOUT】' in x for x in prev),'index':date+' 확인 · 검색 색인 (원문 확인 필요)','url':source,'sku':sku}
        if parallel: row['parallel']=parallel
        if parallel or rarity not in BASE: row['id']=box+'|'+sku+('|직필 사인' if signed else '')
        key=row.get('id',number)
        if key in rows and rows[key]['yen']!=row['yen']:
            raise ValueError('Conflicting price for '+key+'; inspect the indexed entries.')
        rows[key]=row
    if not rows: raise ValueError('No unambiguous regular-price items found; existing data unchanged.')
    return rows, excluded

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--date',required=True)
    ap.add_argument('--box',required=True)
    ap.add_argument('--source',required=True)
    ap.add_argument('--catalog',default='cards.json')
    ap.add_argument('snapshot',type=Path)
    args=ap.parse_args()
    url=urlparse(args.source)
    if url.scheme!='https' or url.hostname!='dorasuta.jp' or url.path!='/ultraman-cardgame/product-list' or not BOX.fullmatch(args.box) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',args.date):
        ap.error('Expected a Dragonstar sales-list source, valid box and date.')
    rows,excluded=parse(args.snapshot.read_text(encoding='utf-8'),args.box,args.source,args.date)
    path=Path(args.catalog)
    current=json.loads(path.read_text(encoding='utf-8')) if path.exists() else []
    merged={r.get('id',r['number']):r for r in current}
    for key,row in rows.items():
        existing=merged.get(key)
        if existing and existing.get('ja')==row['ja']:
            row['name']=existing.get('name',row['ja'])
            if existing.get('searchAliases'): row['searchAliases']=existing['searchAliases']
        merged[key]=row
    result=sorted(merged.values(),key=lambda r:(r['set'],r['number'],r['rarity'],r.get('parallel','')))
    temp=path.with_suffix('.tmp')
    temp.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    temp.replace(path)
    print(f'{args.box}: {len(rows)} regular entries, {excluded} discount/play-use excluded; catalog {len(result)} records.')
if __name__=='__main__': main()
