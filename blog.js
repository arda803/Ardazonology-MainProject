const form = document.querySelector("#new-blog-form");
const formButton = document.querySelector("#new-blog-button");
const blogList = document.querySelector("#blog-list");
const statusText = document.querySelector("#blog-form-status");
const submitButton = document.querySelector("#submit-blog-button");

formButton.addEventListener("click", () => {
  form.hidden = !form.hidden;
  if (!form.hidden) document.querySelector("#blog-title").focus();
});

function showBlog(blog) {
  // AynÄ± baÄŸlantÄ±nÄ±n listede iki kez gÃ¶rÃ¼nmesini engeller.
  if ([...blogList.querySelectorAll("a")].some((link) => link.getAttribute("href") === blog.url)) return;

  const card = document.createElement("article");
  card.className = "blog-card";

  const title = document.createElement("h2");
  title.className = "blog-title1";
  title.textContent = blog.title;

  const link = document.createElement("a");
  link.className = "blog-link1";
  link.href = blog.url;
  link.textContent = "Read the full article";

  card.append(title, link);
  blogList.prepend(card);
}

// Sunucudan daha Ã¶nce kaydedilen yazÄ±larÄ± getirir.
fetch("/api/blogs")
  .then((response) => {
    if (!response.ok) throw new Error("Could not fetch blogs. Make sure the server is running.");
    return response.json();
  })
  .then((blogs) => blogs.forEach(showBlog))
  .catch(() => {
    statusText.textContent = "GitHub Pages does not run app.py. Blog creation works only while the Python server is running.";
  });

// Formu Python sunucusuna gÃ¶nderir; sunucu HTML sayfasÄ±nÄ± diske kaydeder.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  statusText.textContent = "Text saving...";

  try {
    const response = await fetch("/api/blogs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.elements.title.value,
        content: form.elements.content.value,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Text could not be saved.");

    showBlog(result);
    form.reset();
    statusText.textContent = "Saved successfully!";
  } catch (error) {
    statusText.textContent = error.message || "Can't reach the server. Make sure the server is running.";
  } finally {
    submitButton.disabled = false;
  }
});
const searchInput = document.querySelector("#blog-search");

if (searchInput) searchInput.addEventListener("input", () => {
  const searchText = searchInput.value.toLowerCase();

  document.querySelectorAll(".blog-card").forEach((card) => {
    const cardText = card.textContent.toLowerCase();
    card.hidden = !cardText.includes(searchText);
  });
});
