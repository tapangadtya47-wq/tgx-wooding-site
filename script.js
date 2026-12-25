const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
const categoryGrid = document.getElementById("category-grid");
const productFilters = document.getElementById("product-filters");
const productGrid = document.getElementById("product-grid");
const supabaseClient = window.tgxSupabaseClient;
const siteBaseUrl = new URL(".", window.location.href);

menuToggle.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

document.querySelectorAll(".nav-links a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

function publicImageUrl(imagePath) {
  if (imagePath.startsWith("storage:")) {
    const storagePath = imagePath.slice("storage:".length);
    if (!supabaseClient) throw new Error("Supabase is required to load this product photo.");
    return supabaseClient.storage.from("tgx-products").getPublicUrl(storagePath).data.publicUrl;
  }
  const image = new URL(imagePath, siteBaseUrl);
  if (image.protocol !== "http:" && image.protocol !== "https:") {
    throw new Error("A product photo has an unsupported address.");
  }
  return image.href;
}

function createFilterButton(name, isActive) {
  const button = document.createElement("button");
  button.className = `filter${isActive ? " active" : ""}`;
  button.type = "button";
  button.dataset.filter = name;
  button.textContent = name;
  button.addEventListener("click", () => {
    selectedCategory = name;
    renderCatalog();
  });
  return button;
}

function createCategoryCard(category, product, index) {
  const card = document.createElement("a");
  card.className = `category-card${index === 0 ? " category-card-large" : ""}`;
  card.href = "#products";
  card.addEventListener("click", () => {
    selectedCategory = category;
    renderCatalog();
  });

  const image = document.createElement("img");
  image.src = publicImageUrl(product.image_path);
  image.alt = product.name;
  card.append(image);

  const overlay = document.createElement("div");
  overlay.className = "category-overlay";

  const number = document.createElement("span");
  number.textContent = String(index + 1).padStart(2, "0");

  const title = document.createElement("h3");
  title.textContent = category;

  const arrow = document.createElement("b");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";
  overlay.append(number, title, arrow);
  card.append(overlay);
  return card;
}

function formatPrice(price) {
  if (price === "" || price === null || price === undefined) return "";
  return `₹${Number(price).toLocaleString("en-IN")}`;
}

function formatDimensions(product) {
  const dimensions = [
    ["W", product.width_mm],
    ["D", product.depth_mm],
    ["H", product.height_mm]
  ].filter(([, value]) => value !== "" && value !== null && value !== undefined);
  if (dimensions.length === 0) return "";
  return `${dimensions.map(([label, value]) => `${label} ${value}`).join(" · ")} mm`;
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const imageWrap = document.createElement("div");
  imageWrap.className = "product-image";

  const tag = document.createElement("span");
  tag.className = "product-tag";
  tag.textContent = product.category;

  const image = document.createElement("img");
  image.src = publicImageUrl(product.image_path);
  image.alt = product.name;

  const enquire = document.createElement("a");
  enquire.href = "#contact";
  enquire.className = "product-enquire";
  enquire.setAttribute("aria-label", `Enquire about ${product.name}`);
  const enquireText = document.createElement("span");
  enquireText.textContent = "Enquire";
  const arrow = document.createElement("span");
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "↗";
  enquire.append(enquireText, arrow);
  imageWrap.append(tag, image, enquire);

  const info = document.createElement("div");
  info.className = "product-info";
  const titleLine = document.createElement("div");
  titleLine.className = "product-title-line";

  const title = document.createElement("h3");
  title.textContent = product.name;
  const category = document.createElement("span");
  category.className = "product-category";
  category.textContent = product.category;
  titleLine.append(title, category);
  info.append(titleLine);

  const details = [product.material, formatDimensions(product), formatPrice(product.price)]
    .filter(Boolean)
    .join(" · ");
  if (details) {
    const detailLine = document.createElement("p");
    detailLine.className = "product-details";
    detailLine.textContent = details;
    info.append(detailLine);
  }
  if (product.description) {
    const description = document.createElement("p");
    description.className = "product-details";
    description.textContent = product.description;
    info.append(description);
  }

  card.append(imageWrap, info);
  return card;
}

let products = [];
let selectedCategory = "All";

function renderCatalog() {
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))];
  const preferredOrder = ["Living", "Bedroom", "Storage"];
  categories.sort((left, right) => {
    const leftIndex = preferredOrder.indexOf(left);
    const rightIndex = preferredOrder.indexOf(right);
    if (leftIndex !== -1 || rightIndex !== -1) {
      return (leftIndex === -1 ? preferredOrder.length : leftIndex)
        - (rightIndex === -1 ? preferredOrder.length : rightIndex);
    }
    return left.localeCompare(right);
  });
  if (selectedCategory !== "All" && !categories.includes(selectedCategory)) {
    selectedCategory = "All";
  }

  productFilters.replaceChildren(
    createFilterButton("All", selectedCategory === "All"),
    ...categories.map((category) => createFilterButton(category, selectedCategory === category))
  );
  categoryGrid.replaceChildren(
    ...categories.map((category, index) => {
      const firstProduct = products.find((product) => product.category === category);
      return createCategoryCard(category, firstProduct, index);
    })
  );
  productGrid.replaceChildren(
    ...products
      .filter((product) => selectedCategory === "All" || product.category === selectedCategory)
      .map(createProductCard)
  );
}

function addContactLink(container, label, href) {
  if (!href) return;
  const link = document.createElement("a");
  link.href = href;
  link.textContent = label;
  if (href.startsWith("http")) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  container.append(link);
}

function renderSettings(settings) {
  const businessName = settings.business_name || "TGX Wooding";
  document.getElementById("business-name").textContent = businessName;
  document.title = `${businessName} | Crafted for Living`;
  document.getElementById("hero-heading").textContent = settings.hero_heading || "Furniture that feels like home.";
  document.getElementById("hero-subtitle").textContent = settings.hero_subtitle || "";
  const heroImage = document.getElementById("hero-image");
  heroImage.src = publicImageUrl(settings.hero_image_path);
  heroImage.alt = `${businessName} showroom`;

  const contactLinks = document.getElementById("contact-links");
  contactLinks.replaceChildren();
  const phone = (settings.contact_phone || "").trim();
  const whatsapp = (settings.contact_whatsapp || "").replace(/\D/g, "");
  const email = (settings.contact_email || "").trim();
  addContactLink(contactLinks, phone, phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : "");
  addContactLink(contactLinks, "Chat on WhatsApp", whatsapp ? `https://wa.me/${whatsapp}` : "");
  addContactLink(contactLinks, email, email ? `mailto:${email}` : "");
  if (settings.contact_address) {
    const address = document.createElement("p");
    address.textContent = settings.contact_address;
    contactLinks.append(address);
  }
  const instagramUrl = (settings.instagram_url || "").trim();
  if (instagramUrl) {
    try {
      const parsed = new URL(instagramUrl);
      if (
        parsed.protocol === "https:"
        && (parsed.hostname === "www.instagram.com" || parsed.hostname === "instagram.com")
      ) {
        addContactLink(contactLinks, "Instagram", parsed.href);
      }
    } catch (error) {
      console.error("The configured Instagram URL is invalid:", error);
    }
  }
  if (contactLinks.childElementCount === 0) {
    const message = document.createElement("p");
    message.textContent = "Contact details will be added soon.";
    contactLinks.append(message);
  }
}

async function loadStore() {
  const config = window.TGX_SUPABASE_CONFIG;
  let settings;
  if (config && (config.url || config.anonKey) && (!config.url || !config.anonKey)) {
    throw new Error("Supabase configuration is incomplete. Check supabase-config.js.");
  }
  if (config && config.url && config.anonKey) {
    if (!supabaseClient) throw new Error(window.tgxSupabaseError || "Supabase is not configured correctly.");
    const [productsResult, settingsResult] = await Promise.all([
      supabaseClient.from("tgx_products").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
      supabaseClient.from("tgx_settings").select("*").eq("id", "main").single()
    ]);
    if (productsResult.error) throw productsResult.error;
    if (settingsResult.error) throw settingsResult.error;
    products = productsResult.data;
    settings = settingsResult.data;
  } else {
    const [productsResponse, settingsResponse] = await Promise.all([
      fetch("products.json"),
      fetch("site-settings.json")
    ]);
    if (!productsResponse.ok) throw new Error(`Local product catalog returned ${productsResponse.status}.`);
    if (!settingsResponse.ok) throw new Error(`Local site settings returned ${settingsResponse.status}.`);
    const localProducts = await productsResponse.json();
    products = localProducts.map((product) => ({
      ...product,
      image_path: product.image_path || product.image,
      width_mm: product.width_mm ?? product.widthMm,
      depth_mm: product.depth_mm ?? product.depthMm,
      height_mm: product.height_mm ?? product.heightMm
    }));
    settings = await settingsResponse.json();
  }
  if (!Array.isArray(products)) throw new Error("The product catalog format is invalid.");
  window.tgxSiteSettings = settings;
  renderSettings(settings);
  renderCatalog();
  return settings;
}

if (["127.0.0.1", "localhost"].includes(window.location.hostname)) {
  const managerLink = document.createElement("a");
  managerLink.href = new URL("admin.html", siteBaseUrl).href;
  managerLink.textContent = "TGX DEPARTMENT";
  document.querySelector(".footer-links").append(managerLink);
}

document.getElementById("contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const settings = window.tgxSiteSettings;
  const data = new FormData(event.currentTarget);
  const message = [
    "Hello TGX Wooding,",
    `My name is ${data.get("name")}.`,
    `I am looking for: ${data.get("interest")}.`,
    `My phone number is ${data.get("phone")}.`
  ].join("\n");
  const whatsapp = settings && (settings.contact_whatsapp || "").replace(/\D/g, "");
  const email = settings && (settings.contact_email || "").trim();
  const status = document.getElementById("contact-status");

  if (whatsapp) {
    window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    status.textContent = "WhatsApp enquiry opened in a new tab.";
    status.className = "contact-status success";
  } else if (email) {
    window.location.href = `mailto:${email}?subject=${encodeURIComponent("TGX Wooding product enquiry")}&body=${encodeURIComponent(message)}`;
    status.textContent = "Email app opened for your enquiry.";
    status.className = "contact-status success";
  } else {
    status.textContent = "The owner has not added a WhatsApp number or email yet.";
    status.className = "contact-status error";
  }
});

document.getElementById("year").textContent = new Date().getFullYear();

loadStore().catch((error) => {
  console.error("Could not load the website content:", error);
  const message = document.createElement("p");
  message.className = "catalog-message";
  message.textContent = "Product collection is temporarily unavailable. Please try again later.";
  productGrid.replaceChildren(message);
  const contactLinks = document.getElementById("contact-links");
  contactLinks.textContent = "Contact details are temporarily unavailable.";
});
