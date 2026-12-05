import urllib.request
import urllib.error
import sys

url = "https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=test_id&app_key=test_key&what=developer"
print(f"Connecting to Adzuna India endpoint: {url}")
try:
    req = urllib.request.Request(url, headers={"User-Agent": "StartupAtlas-India/1.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        print(f"Response status: {resp.status}")
        data = resp.read().decode("utf-8")
        print(f"Data: {data[:300]}")
except urllib.error.HTTPError as e:
    err_body = e.read().decode("utf-8")
    print(f"HTTPError: {e.code} - {err_body[:300]}")
except Exception as e:
    print(f"Connection error: {e}")
