"""Tiny local web server for the site and its editable blog posts."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import random
import re
from html import escape, unescape
from pathlib import Path
from urllib.parse import unquote, urlsplit

ECO_TIPS = [
    "Plant native plants in your garden to support local wildlife.",
    "Use energy-efficient light bulbs to reduce energy consumption.",
    "Buy second-hand items or donate items you no longer need.",
    "Support local farmers and buy seasonal produce to reduce your carbon footprint.",
    "Reduce meat consumption and try plant-based meals to lower your environmental impact.",
    "Use a clothesline or drying rack instead of a dryer to save energy.",
    "Educate yourself and others about environmental issues and sustainable practices.",
    "Participate in local clean-up events to help keep your community clean.",
    "Advocate for policies that protect the environment and promote sustainability.",
    "Use natural cleaning products instead of harsh chemicals to reduce pollution.",
    "Install a rain barrel to collect rainwater for your garden.",
    "Use a programmable thermostat to optimize heating and cooling in your home.",
    "Choose products with minimal packaging to reduce waste.",
    "Support renewable energy sources by choosing green energy providers.",
]

class WebsiteHandler(SimpleHTTPRequestHandler):
    def send_json(self, status, data):
        response = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(response)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(response)

    def do_GET(self):
        route = urlsplit(self.path).path
        if route == "/api/tip":
            self.send_json(200, {"tip": random.choice(ECO_TIPS)})
            return
        if route == "/api/blogs":
            blogs = []
            for file_path in Path(self.directory).glob("*.html"):
                try:
                    page = file_path.read_text(encoding="utf-8")
                except OSError:
                    continue
                if 'name="generated-blog"' not in page:
                    continue
                title = re.search(r"<h1[^>]*>(.*?)</h1>", page, re.S)
                if title:
                    clean_title = unescape(re.sub(r"<[^>]+>", "", title.group(1)))
                    paragraphs = re.findall(r'<p class="generated-blog-paragraph">(.*?)</p>', page, re.S)
                    if not paragraphs:
                        main = re.search(r'<main[^>]*>(.*?)</main>', page, re.S)
                        paragraphs = re.findall(r'<p[^>]*>(.*?)</p>', main.group(1), re.S) if main else []
                    cover = re.search(r'<img class="generated-blog-cover" src="(data:image/[^"]+)"', page)
                    blogs.append({"title": clean_title, "url": file_path.name,
                                  "content": "\n".join(unescape(item) for item in paragraphs),
                                  "coverImage": cover.group(1) if cover else "", "editable": True})
            blogs.sort(key=lambda blog: blog["url"], reverse=True)
            self.send_json(200, blogs)
            return
        super().do_GET()

    def read_blog_data(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 6_000_000:
            raise ValueError("The blog data is empty or too large.")
        return json.loads(self.rfile.read(length).decode("utf-8"))

    @staticmethod
    def validate_blog_data(data):
        title = str(data.get("title", "")).strip()
        content = str(data.get("content", "")).strip()
        cover = str(data.get("coverImage", "")).strip()
        if not title or len(title) > 120 or not content:
            raise ValueError("Title (max 120 characters) and content are required.")
        if cover and not re.fullmatch(r"data:image/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+", cover):
            raise ValueError("The cover image is invalid.")
        return title, content, cover

    @staticmethod
    def render_blog_page(title, content, cover):
        paragraphs = "\n".join(f'    <p class="generated-blog-paragraph">{escape(line)}</p>' for line in content.splitlines() if line.strip())
        image = f'    <img class="generated-blog-cover" src="{cover}" alt="{escape(title)} cover image">\n' if cover else ""
        return f'''<!DOCTYPE html>
<html lang="tr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="generated-blog" content="true"><title>{escape(title)}</title><link rel="stylesheet" href="style.css"></head>
<body><div class="navbar"><a class="nav-link" href="index.html">Ana Sayfa</a> <a class="nav-link" href="blog.html">Bloglar</a></div>
<main class="new-blog-page"><h1 class="title">{escape(title)}</h1>
{image}{paragraphs}
</main></body></html>
'''

    def do_POST(self):
        if urlsplit(self.path).path != "/api/blogs":
            self.send_json(404, {"error": "Unknown address."})
            return
        try:
            data = self.read_blog_data()
            title, content, cover = self.validate_blog_data(data)
        except ValueError as error:
            self.send_json(413 if "too large" in str(error) else 400, {"error": str(error)})
            return
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"error": "Could not read the submitted data."})
            return
        normalized = title.lower().translate(str.maketrans({"ı": "i", "ğ": "g", "ü": "u", "ş": "s", "ö": "o", "ç": "c"}))
        slug = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-") or "new-blog"
        directory = Path(self.directory)
        filename, suffix = slug, 2
        while (directory / f"{filename}.html").exists():
            filename, suffix = f"{slug}-{suffix}", suffix + 1
        (directory / f"{filename}.html").write_text(self.render_blog_page(title, content, cover), encoding="utf-8")
        self.send_json(201, {"title": title, "url": f"{filename}.html", "content": content, "coverImage": cover, "editable": True})

    def do_PUT(self):
        if urlsplit(self.path).path != "/api/blogs":
            self.send_json(404, {"error": "Unknown address."})
            return
        try:
            data = self.read_blog_data()
            title, content, cover = self.validate_blog_data(data)
            filename = Path(unquote(str(data.get("url", "")))).name
            target = Path(self.directory) / filename
            if not filename.endswith(".html") or not target.exists():
                raise FileNotFoundError
            if 'name="generated-blog"' not in target.read_text(encoding="utf-8"):
                raise PermissionError
            target.write_text(self.render_blog_page(title, content, cover), encoding="utf-8")
        except FileNotFoundError:
            self.send_json(404, {"error": "Blog not found."})
            return
        except PermissionError:
            self.send_json(403, {"error": "This blog cannot be edited."})
            return
        except ValueError as error:
            self.send_json(413 if "too large" in str(error) else 400, {"error": str(error)})
            return
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"error": "Could not read the submitted data."})
            return
        self.send_json(200, {"title": title, "url": filename, "content": content, "coverImage": cover, "editable": True})

if __name__ == "__main__":
    address = ("127.0.0.1", 8000)
    print(f"Website running at http://{address[0]}:{address[1]}")
    print("Press Ctrl+C to stop the server.")
    ThreadingHTTPServer(address, WebsiteHandler).serve_forever()
