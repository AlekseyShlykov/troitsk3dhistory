"""Small resumable, attributed HTTP client. Python 3.8+, standard library only."""
import hashlib
import json
import time
import urllib.error
import urllib.request
import urllib.robotparser
import ssl
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[2]
USER_AGENT = 'SolnechnayaResearch/0.1 (noncommercial historical reconstruction; cached requests)'


class Collector:
    def __init__(self, delay=2.0):
        self.cache = ROOT / '.cache/http'
        self.cache.mkdir(parents=True, exist_ok=True)
        self.log = ROOT / 'data/raw/requests.jsonl'
        self.delay = delay
        self.last = 0
        self.robots = {}

    def get(self, url, source, license, timeout=45, robots=False, cache=True):
        key = hashlib.sha256(url.encode()).hexdigest()
        path = self.cache / key
        if cache and path.exists():
            return path.read_bytes()
        context = ssl.create_default_context(cafile='/etc/ssl/cert.pem') if Path('/etc/ssl/cert.pem').exists() else ssl.create_default_context()
        if robots:
            from urllib.parse import urlsplit
            parts = urlsplit(url)
            origin = parts.scheme + '://' + parts.netloc
            robot = self.robots.get(origin)
            if robot is None:
                robot = urllib.robotparser.RobotFileParser(origin + '/robots.txt')
                # Use the same verified CA store for robots and page requests.
                # RobotFileParser.read() otherwise uses macOS Python's missing
                # default CA bundle, stopping before the actual source request.
                try:
                    request = urllib.request.Request(robot.url, headers={'User-Agent': USER_AGENT})
                    with urllib.request.urlopen(request, timeout=timeout, context=context) as response:
                        robot.parse(response.read().decode('utf-8', errors='replace').splitlines())
                except urllib.error.HTTPError as error:
                    if error.code == 404: robot.allow_all = True
                    else: raise
                self.robots[origin] = robot
            # Fail closed for crawlers; use documented public APIs separately.
            if not robot.can_fetch(USER_AGENT, url):
                raise PermissionError('robots.txt does not permit ' + url)
        for attempt in range(3):
            time.sleep(max(0, self.delay - (time.monotonic() - self.last)))
            self.last = time.monotonic()
            entry = dict(url=url, source=source, license=license,
                         collected_at=datetime.now(timezone.utc).isoformat(), attempt=attempt + 1)
            try:
                req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept': '*/*'})
                with urllib.request.urlopen(req, timeout=timeout, context=context) as response:
                    body = response.read()
                    entry.update(status=response.status, sha256=hashlib.sha256(body).hexdigest(), bytes=len(body))
                if cache:
                    path.write_bytes(body)
                self._log(entry)
                return body
            except Exception as error:
                entry.update(error=str(error))
                self._log(entry)
                if isinstance(error, urllib.error.HTTPError) and error.code in (401, 403, 404):
                    raise
                if attempt == 2:
                    raise
                time.sleep(2 ** (attempt + 1))

    def _log(self, entry):
        self.log.parent.mkdir(parents=True, exist_ok=True)
        with self.log.open('a') as stream:
            stream.write(json.dumps(entry, ensure_ascii=False) + '\n')
