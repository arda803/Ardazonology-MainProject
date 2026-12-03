"""Tiny local web server for the static website."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


if __name__ == "__main__":
    address = ("127.0.0.1", 8000)
    print(f"Website running at http://{address[0]}:{address[1]}")
    print("Press Ctrl+C to stop the server.")
    ThreadingHTTPServer(address, SimpleHTTPRequestHandler).serve_forever()
