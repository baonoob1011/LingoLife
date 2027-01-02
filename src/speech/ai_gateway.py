"""Private, bounded Ollama relay. Bind only to loopback."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.client import HTTPConnection, HTTPException
from threading import BoundedSemaphore
from time import monotonic
from urllib.parse import urlsplit

model = os.environ["NPC_OLLAMA_MODEL"]
target = urlsplit(os.environ["OLLAMA_UPSTREAM"])
if target.scheme != "http" or target.hostname not in ("localhost", "127.0.0.1", "::1"):
    raise ValueError("Use a loopback Ollama endpoint")
slots = BoundedSemaphore(int(os.getenv("NPC_CONCURRENCY", "1")))
maximum = int(os.getenv("AI_MAX_BYTES", "32768"))


class Gateway(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != "/api/chat" or self.headers.get("Origin"):
            return self.send_error(403)
        if not slots.acquire(False):
            return self.send_error(429)
        start = monotonic()
        upstream = HTTPConnection(target.hostname, target.port, timeout=25)
        try:
            self.connection.settimeout(5)
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= maximum:
                return self.send_error(413)
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict) or data.get("model") != model or data.get("stream") is not False:
                return self.send_error(400)
            options = data["options"]
            if not 1 <= options["num_predict"] <= 128 or not 1 <= options["num_ctx"] <= 4096:
                return self.send_error(400)
            allowed = ("model", "messages", "options", "think", "format", "keep_alive", "stream")
            body = json.dumps({k: data[k] for k in allowed if k in data})
            upstream.request("POST", "/api/chat", body, {"Content-Type": "application/json"})
            response = upstream.getresponse()
            raw = response.read(maximum + 1)
            if response.status != 200 or len(raw) > maximum:
                return self.send_error(429 if response.status == 429 else 502)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
        except (ValueError, KeyError, TypeError, RecursionError):
            self.send_error(400)
        except (OSError, HTTPException):
            self.send_error(502)
        finally:
            upstream.close()
            slots.release()
            print(f"stage=ollama elapsedMs={(monotonic()-start)*1000:.1f}", flush=True)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(os.environ["AI_GATEWAY_PORT"])), Gateway).serve_forever()
