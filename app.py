"""Tiny local web server that provides random eco tips to the website."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import random


ECO_TIPS = [
    "Take a reusable water bottle with you to avoid single-use plastic.",
    "Turn off lights when you leave a room to save electricity.",
    "Try walking, cycling, or taking public transport for a short trip.",
    "Use a reusable bag when you go shopping.",
    "Save water by turning off the tap while brushing your teeth.",
]


class WebsiteHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/api/tip":
            response = json.dumps({"tip": random.choice(ECO_TIPS)}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(response)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(response)
            return

        super().do_GET()


if __name__ == "__main__":
    address = ("127.0.0.1", 8000)
    print(f"Website running at http://{address[0]}:{address[1]}")
    print("Press Ctrl+C to stop the server.")
    ThreadingHTTPServer(address, WebsiteHandler).serve_forever()
