"""Retain a few factual fields from explicitly selected operator passports.

This does not infer entrances' positions, metric heights or renovation dates.
HTML stays in the ignored HTTP cache; only attributed facts are distributed.
"""
import hashlib
import json
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from client import Collector, ROOT

PAGES = {
    'osm-way-40478057': 58827,
    'osm-way-44104661': 58852,
    'osm-way-44104663': 58856,
    'osm-way-44104672': 58823,
    'osm-way-44104673': 58833,
    'osm-way-44104674': 58861,
    'osm-way-44104676': 58830,
}


class Text(HTMLParser):
    def __init__(self):
        super().__init__(); self.parts = []; self.heading = []; self.in_heading = False

    def handle_starttag(self, tag, attrs):
        if tag == 'h1': self.in_heading = True

    def handle_endtag(self, tag):
        if tag == 'h1': self.in_heading = False

    def handle_data(self, value):
        value = value.strip()
        if value:
            self.parts.append(value)
            if self.in_heading: self.heading.append(value)


def main():
    target = ROOT/'data/raw/housing-passports-2026-11-28.json'
    result = json.loads(target.read_text()) if target.exists() else {'records': [], 'failures': []}
    known = {r['building'] for r in result['records']}; client = Collector(delay=1.5)
    for building, page in PAGES.items():
        if building in known: continue
        url = f'https://ooo-tallion.ru/gis/houses/details/{page}'
        try:
            body = client.get(url, 'Selected operator building passport', 'Reference facts only; no source imagery redistributed', robots=True)
            parser = Text(); parser.feed(body.decode('utf-8')); text = ' '.join(parser.parts)
            title = ' '.join(parser.heading)
            if 'Троицк' not in title: raise ValueError('Unexpected address: '+title)
            values = lambda pattern: sorted(set(int(v) for v in re.findall(pattern, text)))
            completion = values(r'Год (?:постройки|ввода в эксплуатацию)\s+(\d{4})')
            floors = values(r'Количество этажей\s+(\d+)')
            entrances = values(r'Количество подъездов(?: в многоквартирном доме)?\s+(\d+)')
            series = re.search(r'Серия, тип проекта здания\s+(.+?)\s+Количество подъездов', text)
            if len(completion) != 1 or len(floors) != 1: raise ValueError('Ambiguous/missing date or floor count')
            record = dict(building=building, url=url, title=title, accessed=datetime.now(timezone.utc).isoformat(), sha256=hashlib.sha256(body).hexdigest(), completed=completion[0], floors=floors[0], entranceCounts=entrances, series=series.group(1) if series else None)
            result['records'].append(record); print(building, record['completed'], record['floors'], entrances, record['series'], flush=True)
        except Exception as error:
            result['failures'].append(dict(building=building, url=url, error=str(error))); print(building, str(error), flush=True)
        target.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__': main()
