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
  // Aynı bağlantının listede iki kez görünmesini engeller.
  if ([...blogList.querySelectorAll("a")].some((link) => link.getAttribute("href") === blog.url)) return;

  const card = document.createElement("article");
  card.className = "blog-card";

  const title = document.createElement("h2");
  title.className = "blog-title1";
  title.textContent = blog.title;

  const link = document.createElement("a");
  link.className = "blog-link1";
  link.href = blog.url;
  link.textContent = "Yazıyı oku";

  card.append(title, link);
  blogList.prepend(card);
}

// Sunucudan daha önce kaydedilen yazıları getirir.
fetch("/api/blogs")
  .then((response) => {
    if (!response.ok) throw new Error("Blog listesi yüklenemedi.");
    return response.json();
  })
  .then((blogs) => blogs.forEach(showBlog))
  .catch(() => {
    statusText.textContent = "Kayıtlı yazıları görmek için siteyi Python sunucusu üzerinden aç.";
  });

// Formu Python sunucusuna gönderir; sunucu HTML sayfasını diske kaydeder.
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  statusText.textContent = "Yazı kaydediliyor…";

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
    if (!response.ok) throw new Error(result.error || "Yazı kaydedilemedi.");

    showBlog(result);
    form.reset();
    statusText.textContent = "Kaydedildi. Sayfa artık listede ve disk üzerinde kalıcı.";
  } catch (error) {
    statusText.textContent = error.message || "Sunucuya ulaşılamadı. Siteyi app.py ile başlat.";
  } finally {
    submitButton.disabled = false;
  }
});
