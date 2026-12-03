const form = document.querySelector("#new-blog-form");
const formButton = document.querySelector("#new-blog-button");
const blogList = document.querySelector("#blog-list");
const statusText = document.querySelector("#blog-form-status");
const submitButton = document.querySelector("#submit-blog-button");
const cancelEditButton = document.querySelector("#cancel-edit-button");
const coverInput = document.querySelector("#blog-cover");
const coverPreview = document.querySelector("#blog-cover-preview");
const editingUrl = document.querySelector("#editing-blog-url");
let selectedCover = "";

formButton.addEventListener("click", () => {
  form.hidden = !form.hidden;
  if (!form.hidden) document.querySelector("#blog-title").focus();
});

function readCover(file) {
  if (!file) return Promise.resolve("");
  if (!file.type.startsWith("image/") || file.size > 4 * 1024 * 1024) {
    return Promise.reject(new Error("Please choose an image smaller than 4 MB."));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("The cover image could not be read."));
    reader.readAsDataURL(file);
  });
}

function setCoverPreview(source) {
  selectedCover = source || "";
  coverPreview.src = selectedCover;
  coverPreview.hidden = !selectedCover;
}

function resetForm() {
  form.reset();
  editingUrl.value = "";
  selectedCover = "";
  coverPreview.hidden = true;
  submitButton.textContent = "Save Blog";
  cancelEditButton.hidden = true;
}

function showBlog(blog) {
  const existing = [...blogList.querySelectorAll(".blog-card")].find((card) => card.dataset.url === blog.url);
  if (existing) existing.remove();
  const card = document.createElement("article");
  card.className = "blog-card";
  card.dataset.url = blog.url || "";
  if (blog.coverImage) {
    const image = document.createElement("img");
    image.className = "blog-card-cover";
    image.src = blog.coverImage;
    image.alt = `${blog.title} cover image`;
    card.append(image);
  }
  const title = document.createElement("h2");
  title.className = "blog-title1";
  title.textContent = blog.title;
  const link = document.createElement("a");
  link.className = "blog-link1";
  link.href = blog.url;
  link.textContent = "Read the full article";
  card.append(title, link);
  if (blog.editable) {
    const edit = document.createElement("button");
    edit.className = "blog-edit-button";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => startEditing(blog));
    card.append(edit);
  }
  blogList.prepend(card);
}

function startEditing(blog) {
  form.hidden = false;
  editingUrl.value = blog.url;
  form.elements.title.value = blog.title;
  form.elements.content.value = blog.content || "";
  setCoverPreview(blog.coverImage);
  submitButton.textContent = "Update Blog";
  cancelEditButton.hidden = false;
  document.querySelector("#blog-title").focus();
}

cancelEditButton.addEventListener("click", () => {
  resetForm();
  form.hidden = true;
  statusText.textContent = "";
});

coverInput.addEventListener("change", async () => {
  try {
    setCoverPreview(await readCover(coverInput.files[0]));
  } catch (error) {
    coverInput.value = "";
    statusText.textContent = error.message;
  }
});

fetch("/api/blogs")
  .then((response) => {
    if (!response.ok) throw new Error("Could not fetch blogs. Make sure the server is running.");
    return response.json();
  })
  .then((blogs) => blogs.forEach(showBlog))
  .catch(() => {
    statusText.textContent = "Blog editing and creation work while the Python server is running.";
  });

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  statusText.textContent = "Saving...";
  try {
    if (coverInput.files[0]) selectedCover = await readCover(coverInput.files[0]);
    const isEditing = Boolean(editingUrl.value);
    const response = await fetch("/api/blogs", {
      method: isEditing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: editingUrl.value,
        title: form.elements.title.value,
        content: form.elements.content.value,
        coverImage: selectedCover,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Blog could not be saved.");
    showBlog(result);
    resetForm();
    form.hidden = true;
    statusText.textContent = isEditing ? "Blog updated successfully!" : "Blog saved successfully!";
  } catch (error) {
    statusText.textContent = error.message || "Could not reach the server.";
  } finally {
    submitButton.disabled = false;
  }
});

const searchInput = document.querySelector("#blog-search");
if (searchInput) searchInput.addEventListener("input", () => {
  const searchText = searchInput.value.toLowerCase();
  document.querySelectorAll(".blog-card").forEach((card) => {
    card.hidden = !card.textContent.toLowerCase().includes(searchText);
  });
});
