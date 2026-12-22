const tg = window.Telegram?.WebApp;
tg?.ready();
tg?.expand();
const textPrompt = document.getElementById("text-prompt");
const generateText = document.getElementById("generate-text");

if (textPrompt && generateText) {
  textPrompt.addEventListener("input", () => {
    generateText.disabled = !textPrompt.value.trim();
  });

  generateText.addEventListener("click", async () => {
    const prompt = textPrompt.value.trim();

    if (!prompt) return;

    generateText.disabled = true;
    generateText.textContent = "Generating...";

    try {
      const data = await apiRequest("/api/generate/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          template: "Text to Video"
        })
      });

      statusText.textContent =
        `Text video job #${data.job_id} queued. 1 credit charged.`;
      trackVideoJob(data.job_id);
    } catch (error) {
      statusText.textContent = "Generation failed: " + error.message;
    } finally {
      generateText.textContent = "Generate with LTX";
      generateText.disabled = !textPrompt.value.trim();
    }
  });
}


const API_BASE = window.MY_VIDEO_AI_API_BASE || "";

document.getElementById("download-video")?.addEventListener("click", (event) => {
  const videoUrl = window.currentVideoObjectUrl;
  if (!videoUrl) {
    event.preventDefault();
    statusText.textContent = "Video is not ready.";
    return;
  }

  const link = event.currentTarget;
  link.href = videoUrl;
  link.download = "my-video-ai.mp4";
  statusText.textContent = "Opening video download...";
});

async function trackVideoJob(jobId) {
  const videoResult = document.getElementById("video-result");
  const videoPlayer = document.getElementById("generated-video");
  const downloadLink = document.getElementById("download-video");

  statusText.textContent = `Video job #${jobId} is queued...`;

  for (let attempt = 0; attempt < 120; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 5000));

    try {
      const data = await apiRequest(`/api/jobs/${jobId}`);
      const job = data.job;

      if (job.status === "completed") {
        const response = await fetch(`${API_BASE}/api/video/${jobId}`, {
          headers: {
            "X-Telegram-Init-Data": tg.initData
          }
        });

        if (!response.ok) {
          let errorData = {};
          try { errorData = await response.json(); } catch (_) {}
          throw new Error(errorData.error || "Could not load video.");
        }

        const videoBlob = await response.blob();

        if (window.currentVideoObjectUrl) {
          URL.revokeObjectURL(window.currentVideoObjectUrl);
        }

        window.currentVideoObjectUrl = URL.createObjectURL(videoBlob);
        videoPlayer.src = window.currentVideoObjectUrl;
        downloadLink.href = window.currentVideoObjectUrl;
        videoResult.hidden = false;
        statusText.textContent = `Video job #${jobId} completed!`;
        return;
      }

      if (job.status === "failed") {
        statusText.textContent =
          `Video job #${jobId} failed: ${job.error || "Generation failed"}`;
        return;
      }

      statusText.textContent =
        `Video job #${jobId}: ${job.status}...`;
    } catch (error) {
      statusText.textContent =
        `Checking video job #${jobId}: ${error.message}`;
    }
  }

  statusText.textContent =
    `Job #${jobId} is taking longer. Check History later.`;
}

async function apiRequest(path, options = {}) {
  if (!API_BASE) {
    throw new Error("Backend URL is not configured yet.");
  }

  if (!tg?.initData) {
    throw new Error("Please open My Video AI inside Telegram.");
  }

  const response = await fetch(API_BASE + path, {
    ...options,
    headers: {
      "X-Telegram-Init-Data": tg.initData,
      ...(options.headers || {})
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "API request failed.");
  }

  return data;
}


const templates = {
  anime: [
    "Magic Awakening", "Fantasy Warrior", "Anime Transformation",
    "Dragon Power", "Magic Aura", "Anime Hero", "Mystic World",
    "Cyber Anime", "Fantasy Princess", "Anime Cinematic"
  ],
  movie: [
    "Hollywood Intro", "Epic Hero Scene", "Slow Motion Movie",
    "Cinematic Portrait", "Action Movie Style", "Golden Hour",
    "Dark Cinematic", "Movie Trailer", "Epic Journey", "Film Look"
  ],
  real: [
    "Natural Head Movement", "Gentle Smile", "Hair Breeze",
    "Walking Motion", "Camera Zoom", "Portrait Animation",
    "Wind Effect", "Natural Blink", "Soft Camera Move",
    "Realistic Cinematic"
  ],
  dance: [
    "Dance Motion", "Music Video", "Stage Performance",
    "Neon Dance", "Slow Dance", "Rhythm Motion",
    "Concert Lights", "Street Dance", "Pop Music Style",
    "Cinematic Dance"
  ],
  nature: [
    "Forest Adventure", "Ocean Breeze", "Waterfall Scene",
    "Mountain Journey", "Sunset Travel", "Rainy Day",
    "Flower Breeze", "Magical Forest", "Beach Cinematic",
    "Nature Documentary"
  ]
};

const categoryNames = {
  anime: "Anime / Fantasy",
  movie: "Cinematic / Movie",
  real: "Realistic Motion",
  dance: "Dance / Music",
  nature: "Nature / Travel"
};

const icons = {
  anime: "✨",
  movie: "🎬",
  real: "📸",
  dance: "🎵",
  nature: "🌿"
};

let activeCategory = "anime";
let selectedTemplate = null;

const categoryBox = document.getElementById("categories");
const gallery = document.getElementById("gallery");
const photo = document.getElementById("photo");
const generate = document.getElementById("generate");
const statusText = document.getElementById("status");

function renderCategories() {
  const fragment = document.createDocumentFragment();

  Object.entries(categoryNames).forEach(([key, name]) => {
    const button = document.createElement("button");
    button.className = "category-btn";
    button.textContent = name;

    if (key === activeCategory) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => {
      if (activeCategory === key) return;
      activeCategory = key;
      renderCategories();
      renderGallery();
    });

    fragment.appendChild(button);
  });

  categoryBox.replaceChildren(fragment);
}

function renderGallery() {
  const fragment = document.createDocumentFragment();
  const names = templates[activeCategory];

  document.getElementById("template-count").textContent =
    `${names.length} Styles`;

  names.forEach((name, index) => {
    const card = document.createElement("article");
    card.className = "template-card";

    if (selectedTemplate === `${activeCategory}:${index}`) {
      card.classList.add("selected");
    }

    const art = document.createElement("div");
    art.className = "template-art";
    art.textContent = icons[activeCategory];

    const info = document.createElement("div");
    info.className = "template-info";

    const heading = document.createElement("h3");
    heading.textContent = name;

    const button = document.createElement("button");
    button.className = "select-btn";
    button.textContent =
      selectedTemplate === `${activeCategory}:${index}`
        ? "Selected ✓"
        : "Select Template";

    button.addEventListener("click", () => {
      selectedTemplate = `${activeCategory}:${index}`;
      statusText.textContent = `Selected: ${name}`;
      renderGallery();
      updateGenerateButton();

      document.getElementById("upload-section")
        .scrollIntoView({ behavior: "auto" });
    });

    info.append(heading, button);
    card.append(art, info);
    fragment.appendChild(card);
  });

  gallery.replaceChildren(fragment);
}

function updateGenerateButton() {
  if (!selectedTemplate) {
    generate.disabled = true;
    generate.textContent = "Choose a Template First";
  } else if (!photo.files.length) {
    generate.disabled = true;
    generate.textContent = "Upload Your Portrait";
  } else {
    generate.disabled = false;
    generate.textContent = "Continue to My Video AI Bot";
  }
}

photo.addEventListener("change", updateGenerateButton);

generate.addEventListener("click", async () => {
  if (!selectedTemplate || !photo.files.length) return;

  const [category, index] = selectedTemplate.split(":");
  const template = templates[category]?.[Number(index)];

  if (!template) {
    statusText.textContent = "Please select a valid template.";
    return;
  }

  const formData = new FormData();
  formData.append("image", photo.files[0]);
  formData.append("template", template);

  generate.disabled = true;
  generate.textContent = "Uploading...";

  try {
    const data = await apiRequest("/api/generate/image", {
      method: "POST",
      body: formData
    });

    statusText.textContent =
      `Image video job #${data.job_id} queued. 1 credit charged.`;
    trackVideoJob(data.job_id);
  } catch (error) {
    statusText.textContent = "Generation failed: " + error.message;
  } finally {
    updateGenerateButton();
  }
});

renderCategories();
renderGallery();
updateGenerateButton();

// My Video AI Premium Dashboard
document.body.id = "top";

document.getElementById("image-tool")?.addEventListener("click", () => {
  document.getElementById("upload-section").scrollIntoView({
    behavior: "auto"
  });
});

document.getElementById("text-tool")?.addEventListener("click", () => {
  statusText.textContent =
    "Text to Video: Connect your LTX Video backend to enable generation.";
  document.getElementById("upload-section").scrollIntoView({
    behavior: "auto"
  });
});

document.getElementById("outfit-tool")?.addEventListener("click", () => {
  statusText.textContent =
    "AI Outfit Changer: Feature is coming soon.";
  document.getElementById("upload-section").scrollIntoView({
    behavior: "auto"
  });
});

document.getElementById("history-tool")?.addEventListener("click", async () => {
  statusText.textContent = "Loading your video history...";

  try {
    const data = await apiRequest("/api/history");
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];

    if (!jobs.length) {
      statusText.textContent = "No video jobs found yet.";
      return;
    }

    statusText.textContent = "";

    const historyBox = document.createElement("div");
    historyBox.style.whiteSpace = "pre-wrap";

    for (const job of jobs) {
      const item = document.createElement("div");
      item.style.padding = "12px";
      item.style.margin = "8px 0";
      item.style.border = "1px solid #888";
      item.style.borderRadius = "10px";

      const title = document.createElement("p");
      title.textContent =
        `#${job.id} | ${job.template || job.job_type || "Video"} | ${job.status}`;
      item.appendChild(title);

      if (["completed", "wan_success", "ltx_success"].includes(job.status)) {
        const play = document.createElement("button");
        play.textContent = "Play Video";
        play.addEventListener("click", async () => {
          play.disabled = true;
          play.textContent = "Loading video...";

          try {
            const response = await fetch(`${API_BASE}/api/video/${job.id}`, {
              headers: {
                "X-Telegram-Init-Data": tg.initData
              }
            });

            if (!response.ok) {
              let err = {};
              try { err = await response.json(); } catch (_) {}
              throw new Error(err.error || "Could not load video.");
            }

            const blob = await response.blob();

            if (window.currentVideoObjectUrl) {
              URL.revokeObjectURL(window.currentVideoObjectUrl);
            }

            window.currentVideoObjectUrl = URL.createObjectURL(blob);

            const videoResult = document.getElementById("video-result");
            const videoPlayer = document.getElementById("generated-video");
            videoPlayer.src = window.currentVideoObjectUrl;
            document.getElementById("download-video").href = window.currentVideoObjectUrl;
            videoResult.hidden = false;
            videoResult.scrollIntoView({ behavior: "smooth", block: "center" });
            videoPlayer.play().catch(() => {});
            statusText.textContent = `Playing history video #${job.id}`;
          } catch (error) {
            statusText.textContent = "History video error: " + error.message;
          } finally {
            play.disabled = false;
            play.textContent = "Play Video";
          }
        });
        item.appendChild(play);
      }

      historyBox.appendChild(item);
    }

    document.getElementById("upload-section").appendChild(historyBox);
  } catch (error) {
    statusText.textContent = "History unavailable: " + error.message;
  }
});

document.getElementById("balance-tool")?.addEventListener("click", async () => {
  statusText.textContent = "Loading your credits...";

  try {
    const data = await apiRequest("/api/balance");
    statusText.textContent = `Your current balance: ${data.credits} credits.`;

    const creditsDisplay = document.getElementById("credits");
    if (creditsDisplay) creditsDisplay.textContent = data.credits;
  } catch (error) {
    statusText.textContent = "Balance unavailable: " + error.message;
  }
});

document.getElementById("profile-tool")?.addEventListener("click", async () => {
  statusText.textContent = "Loading your profile...";

  try {
    const data = await apiRequest("/api/me");
    const user = data.user || {};

    statusText.textContent =
      `Profile\\nName: ${user.first_name || "Telegram User"}\\nUsername: ${user.username ? "@" + user.username : "Not set"}\\nUser ID: ${user.id || "Unavailable"}`;
  } catch (error) {
    statusText.textContent = "Profile unavailable: " + error.message;
  }
});
