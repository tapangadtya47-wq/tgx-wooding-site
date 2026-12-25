const supabaseClient = window.tgxSupabaseClient;
const setupPanel = document.getElementById("setup-panel");
const loginPanel = document.getElementById("login-panel");
const deniedPanel = document.getElementById("denied-panel");
const dashboard = document.getElementById("dashboard");
const loginMessage = document.getElementById("login-message");
const deniedMessage = document.getElementById("denied-message");
const signedInEmail = document.getElementById("signed-in-email");
const productForm = document.getElementById("product-form");
const productImageInput = document.getElementById("product-image");
const productPreviewWrap = document.getElementById("image-preview-wrap");
const productPreview = document.getElementById("image-preview");
const productFormMessage = document.getElementById("form-message");
const productListMessage = document.getElementById("list-message");
const productList = document.getElementById("admin-product-list");
const productCount = document.getElementById("product-count");
const productFormHeading = document.getElementById("form-heading");
const productSaveButton = document.getElementById("save-button");
const cancelEditButton = document.getElementById("cancel-edit");
const categoryOptions = document.getElementById("category-options");
const settingsForm = document.getElementById("site-settings-form");
const settingsMessage = document.getElementById("settings-message");
const heroImageInput = document.getElementById("hero-image");
const heroPreviewWrap = document.getElementById("hero-preview-wrap");
const heroPreview = document.getElementById("hero-preview");
const siteBaseUrl = new URL(".", window.location.href);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_BUCKET = "tgx-products";
let products = [];
let editingProduct = null;
let productPreviewUrl = "";
let heroPreviewUrl = "";
let sessionVersion = 0;

function showMessage(element, message, type) {
  element.textContent = message;
  element.className = `form-message${type ? ` ${type}` : ""}`;
}

function imageUrl(imagePath) {
  if (imagePath.startsWith("storage:")) {
    const storagePath = imagePath.slice("storage:".length);
    return supabaseClient.storage.from(IMAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl;
  }
  const image = new URL(imagePath, siteBaseUrl);
  if (image.protocol !== "http:" && image.protocol !== "https:") {
    throw new Error("A product photo has an unsupported address.");
  }
  return image.href;
}

function formatDimensions(product) {
  const values = [
    ["W", product.width_mm],
    ["D", product.depth_mm],
    ["H", product.height_mm]
  ].filter(([, value]) => value !== null && value !== undefined && value !== "");
  return values.length ? `${values.map(([label, value]) => `${label} ${value}`).join(" · ")} mm` : "";
}

function productDetails(product) {
  const details = [product.category, product.material, formatDimensions(product)];
  if (product.price !== null && product.price !== undefined && product.price !== "") {
    details.push(`₹${Number(product.price).toLocaleString("en-IN")}`);
  }
  return details.filter(Boolean).join(" · ");
}

function createProductRow(product) {
  const row = document.createElement("article");
  row.className = "admin-product";

  const image = document.createElement("img");
  image.src = imageUrl(product.image_path);
  image.alt = product.name;

  const info = document.createElement("div");
  const name = document.createElement("h3");
  name.textContent = product.name;
  const meta = document.createElement("p");
  meta.textContent = productDetails(product);
  info.append(name, meta);

  const actions = document.createElement("div");
  actions.className = "product-actions";
  const edit = document.createElement("button");
  edit.type = "button";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => beginEdit(product));
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete-button";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => removeProduct(product));
  actions.append(edit, remove);

  row.append(image, info, actions);
  return row;
}

function renderProducts() {
  productCount.textContent = `(${products.length})`;
  productList.replaceChildren(...products.map(createProductRow));
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))];
  categoryOptions.replaceChildren(
    ...categories.map((category) => {
      const option = document.createElement("option");
      option.value = category;
      return option;
    })
  );
  if (products.length === 0) {
    const emptyState = document.createElement("p");
    emptyState.className = "form-message";
    emptyState.textContent = "No products yet. Add your first product using the form.";
    productList.append(emptyState);
  }
}

async function loadProducts() {
  const { data, error } = await supabaseClient
    .from("tgx_products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  products = data;
  renderProducts();
}

function showPreview(wrap, image, source, currentUrl) {
  if (currentUrl && currentUrl.startsWith("blob:")) URL.revokeObjectURL(currentUrl);
  image.src = source;
  wrap.hidden = false;
  return source;
}

function clearProductForm() {
  productForm.reset();
  editingProduct = null;
  productImageInput.required = true;
  productPreviewWrap.hidden = true;
  productPreview.removeAttribute("src");
  if (productPreviewUrl.startsWith("blob:")) URL.revokeObjectURL(productPreviewUrl);
  productPreviewUrl = "";
  productFormHeading.textContent = "Add a product";
  productSaveButton.innerHTML = "Add Product <span>→</span>";
  cancelEditButton.hidden = true;
  showMessage(productFormMessage, "", "");
}

function beginEdit(product) {
  editingProduct = product;
  for (const [field, column] of [
    ["name", "name"],
    ["category", "category"],
    ["material", "material"],
    ["widthMm", "width_mm"],
    ["depthMm", "depth_mm"],
    ["heightMm", "height_mm"],
    ["price", "price"],
    ["sortOrder", "sort_order"],
    ["description", "description"]
  ]) {
    productForm.elements[field].value = product[column] ?? "";
  }
  productImageInput.required = false;
  productPreviewUrl = showPreview(
    productPreviewWrap,
    productPreview,
    imageUrl(product.image_path),
    productPreviewUrl
  );
  productFormHeading.textContent = "Edit product";
  productSaveButton.innerHTML = "Save Changes <span>→</span>";
  cancelEditButton.hidden = false;
  showMessage(productFormMessage, "Choose a new photo only if you want to replace the current one.", "");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function extensionFor(file) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error("Choose a JPG, PNG, or WebP image.");
  if (file.size === 0) throw new Error("The selected image is empty.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Image must be smaller than 10 MB.");
  return extension;
}

async function uploadImage(file) {
  const extension = extensionFor(file);
  const storagePath = `products/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabaseClient.storage
    .from(IMAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
  if (error) throw error;
  return `storage:${storagePath}`;
}

async function removeStoredImage(imagePath) {
  if (!imagePath || !imagePath.startsWith("storage:")) return;
  const storagePath = imagePath.slice("storage:".length);
  const { error } = await supabaseClient.storage.from(IMAGE_BUCKET).remove([storagePath]);
  if (error) throw error;
}

function optionalNumber(value) {
  return value === "" ? null : Number(value);
}

function formProductFields(formData, sortOrder) {
  return {
    name: String(formData.get("name")).trim(),
    category: String(formData.get("category")).trim(),
    material: String(formData.get("material")).trim(),
    width_mm: optionalNumber(String(formData.get("widthMm"))),
    depth_mm: optionalNumber(String(formData.get("depthMm"))),
    height_mm: optionalNumber(String(formData.get("heightMm"))),
    price: optionalNumber(String(formData.get("price"))),
    sort_order: sortOrder,
    description: String(formData.get("description")).trim()
  };
}

async function saveProduct(event) {
  event.preventDefault();
  productSaveButton.disabled = true;
  showMessage(productFormMessage, "Saving product…", "");
  let uploadedImage = "";
  let saved = false;
  let warning = "";

  try {
    const formData = new FormData(productForm);
    const file = productImageInput.files[0];
    if (file) uploadedImage = await uploadImage(file);
    const orderValue = String(formData.get("sortOrder")).trim();
    const fields = formProductFields(
      formData,
      orderValue === "" ? (editingProduct ? editingProduct.sort_order : products.length + 1) : Number(orderValue)
    );
    const values = {
      ...fields,
      image_path: uploadedImage || (editingProduct && editingProduct.image_path)
    };

    if (editingProduct) {
      const { error } = await supabaseClient
        .from("tgx_products")
        .update(values)
        .eq("id", editingProduct.id)
        .select("id")
        .single();
      if (error) throw error;
      saved = true;
      if (uploadedImage) {
        try {
          await removeStoredImage(editingProduct.image_path);
        } catch (cleanupError) {
          console.error("New photo saved, but old photo cleanup failed:", cleanupError);
          warning = "Product saved, but the previous photo could not be removed from storage.";
        }
      }
    } else {
      const { error } = await supabaseClient.from("tgx_products").insert(values).select("id").single();
      if (error) throw error;
      saved = true;
    }

    clearProductForm();
    try {
      await loadProducts();
    } catch (error) {
      throw new Error(`Product was saved, but the collection could not refresh: ${error.message}`);
    }
    showMessage(productFormMessage, warning || "Product saved.", warning ? "error" : "success");
  } catch (error) {
    if (uploadedImage && !saved) {
      try {
        await removeStoredImage(uploadedImage);
      } catch (cleanupError) {
        console.error("Could not remove an image after a failed product save:", cleanupError);
      }
    }
    showMessage(
      productFormMessage,
      saved ? `Product saved, but the page could not refresh: ${error.message}` : error.message || "Product could not be saved.",
      "error"
    );
  } finally {
    productSaveButton.disabled = false;
  }
}

async function removeProduct(product) {
  if (!window.confirm(`Remove "${product.name}" from the collection?`)) return;
  let deleted = false;
  let warning = "";
  try {
    const { error } = await supabaseClient.from("tgx_products").delete().eq("id", product.id).select("id").single();
    if (error) throw error;
    deleted = true;
    try {
      await removeStoredImage(product.image_path);
    } catch (cleanupError) {
      console.error("Product was removed, but its stored image could not be deleted:", cleanupError);
      warning = "Product removed; its old image could not be cleaned from storage.";
    }
    if (editingProduct && editingProduct.id === product.id) clearProductForm();
    await loadProducts();
    showMessage(productListMessage, warning || "Product removed from the collection.", warning ? "error" : "success");
  } catch (error) {
    showMessage(
      productListMessage,
      deleted ? `Product removed, but the collection could not refresh: ${error.message}` : error.message || "Product could not be removed.",
      "error"
    );
  }
}

function settingsFormValues(settings) {
  settingsForm.elements.businessName.value = settings.business_name;
  settingsForm.elements.heroHeading.value = settings.hero_heading;
  settingsForm.elements.heroSubtitle.value = settings.hero_subtitle;
  settingsForm.elements.contactPhone.value = settings.contact_phone;
  settingsForm.elements.contactWhatsapp.value = settings.contact_whatsapp;
  settingsForm.elements.contactEmail.value = settings.contact_email;
  settingsForm.elements.contactAddress.value = settings.contact_address;
  settingsForm.elements.instagramUrl.value = settings.instagram_url;
  heroPreviewUrl = showPreview(heroPreviewWrap, heroPreview, imageUrl(settings.hero_image_path), heroPreviewUrl);
}

async function loadSettings() {
  const { data, error } = await supabaseClient
    .from("tgx_settings")
    .select("*")
    .eq("id", "main")
    .single();
  if (error) throw error;
  settingsFormValues(data);
}

async function saveSettings(event) {
  event.preventDefault();
  const saveButton = document.getElementById("save-settings");
  saveButton.disabled = true;
  showMessage(settingsMessage, "Saving website settings…", "");
  let uploadedImage = "";
  let saved = false;
  let warning = "";

  try {
    const formData = new FormData(settingsForm);
    const file = heroImageInput.files[0];
    const { data: current, error: currentError } = await supabaseClient
      .from("tgx_settings")
      .select("hero_image_path")
      .eq("id", "main")
      .single();
    if (currentError) throw currentError;
    if (file) uploadedImage = await uploadImage(file);

    const updates = {
      business_name: String(formData.get("businessName")).trim(),
      hero_heading: String(formData.get("heroHeading")).trim(),
      hero_subtitle: String(formData.get("heroSubtitle")).trim(),
      contact_phone: String(formData.get("contactPhone")).trim(),
      contact_whatsapp: String(formData.get("contactWhatsapp")).trim(),
      contact_email: String(formData.get("contactEmail")).trim(),
      contact_address: String(formData.get("contactAddress")).trim(),
      instagram_url: String(formData.get("instagramUrl")).trim(),
      updated_at: new Date().toISOString()
    };
    if (uploadedImage) updates.hero_image_path = uploadedImage;

    const { error } = await supabaseClient
      .from("tgx_settings")
      .update(updates)
      .eq("id", "main")
      .select("id")
      .single();
    if (error) throw error;
    saved = true;

    if (uploadedImage) {
      try {
        await removeStoredImage(current.hero_image_path);
      } catch (cleanupError) {
        console.error("Settings saved, but previous hero photo cleanup failed:", cleanupError);
        warning = "Settings saved, but the previous hero photo could not be removed from storage.";
      }
    }
    heroImageInput.value = "";
    try {
      await loadSettings();
    } catch (error) {
      throw new Error(`Settings were saved, but could not be reloaded: ${error.message}`);
    }
    showMessage(settingsMessage, warning || "Homepage and contact details saved.", warning ? "error" : "success");
  } catch (error) {
    if (uploadedImage && !saved) {
      try {
        await removeStoredImage(uploadedImage);
      } catch (cleanupError) {
        console.error("Could not remove a photo after settings failed to save:", cleanupError);
      }
    }
    showMessage(
      settingsMessage,
      saved ? `Settings saved, but the page could not refresh: ${error.message}` : error.message || "Website settings could not be saved.",
      "error"
    );
  } finally {
    saveButton.disabled = false;
  }
}

async function loadDashboard() {
  try {
    await Promise.all([loadProducts(), loadSettings()]);
  } catch (error) {
    showMessage(productListMessage, error.message || "Could not load the management data.", "error");
    showMessage(settingsMessage, error.message || "Could not load the management data.", "error");
  }
}

function switchTab(tabName) {
  const showProducts = tabName === "products";
  document.getElementById("products-panel").hidden = !showProducts;
  document.getElementById("settings-panel").hidden = showProducts;
  document.getElementById("products-tab").classList.toggle("active", showProducts);
  document.getElementById("settings-tab").classList.toggle("active", !showProducts);
  document.getElementById("products-tab").setAttribute("aria-selected", String(showProducts));
  document.getElementById("settings-tab").setAttribute("aria-selected", String(!showProducts));
}

async function showSession(session) {
  const version = ++sessionVersion;
  setupPanel.hidden = true;
  loginPanel.hidden = true;
  deniedPanel.hidden = true;
  dashboard.hidden = true;

  if (!session) {
    loginPanel.hidden = false;
    return;
  }

  signedInEmail.textContent = session.user.email || "Google account";
  const { data, error } = await supabaseClient.rpc("is_tgx_admin");
  if (version !== sessionVersion) return;
  if (error) {
    deniedMessage.textContent = `Owner access could not be verified. Check the Supabase schema setup. ${error.message}`;
    deniedPanel.hidden = false;
    return;
  }
  if (data !== true) {
    deniedMessage.textContent = `${session.user.email || "This Google account"} is not approved to edit TGX Wooding.`;
    deniedPanel.hidden = false;
    return;
  }

  dashboard.hidden = false;
  switchTab("products");
  await loadDashboard();
}

async function startAdmin() {
  const config = window.TGX_SUPABASE_CONFIG;
  if (!config || !config.url || !config.anonKey || !supabaseClient) {
    const message = window.tgxSupabaseError
      || "Set the Supabase project URL and public anon key in supabase-config.js. Never add a service-role key.";
    document.getElementById("setup-message").textContent = message;
    setupPanel.hidden = false;
    return;
  }

  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    await showSession(data.session);
    supabaseClient.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        showSession(session).catch((error) => {
          deniedMessage.textContent = error.message || "Could not verify the signed-in account.";
          deniedPanel.hidden = false;
        });
      }, 0);
    });
  } catch (error) {
    loginPanel.hidden = false;
    showMessage(loginMessage, error.message || "Could not check the Google sign-in session.", "error");
  }
}

document.getElementById("google-sign-in").addEventListener("click", async () => {
  showMessage(loginMessage, "Opening Google sign-in…", "");
  try {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.href.split("#")[0],
        queryParams: { prompt: "select_account" }
      }
    });
    if (error) showMessage(loginMessage, error.message, "error");
  } catch (error) {
    showMessage(loginMessage, error.message || "Google sign-in could not be started.", "error");
  }
});

async function signOut() {
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
  } catch (error) {
    deniedMessage.textContent = error.message || "Could not sign out.";
    deniedPanel.hidden = false;
  }
}

document.getElementById("sign-out").addEventListener("click", signOut);
document.getElementById("denied-sign-out").addEventListener("click", signOut);
document.getElementById("products-tab").addEventListener("click", () => switchTab("products"));
document.getElementById("settings-tab").addEventListener("click", () => switchTab("settings"));
productImageInput.addEventListener("change", () => {
  const file = productImageInput.files[0];
  if (!file) return;
  try {
    extensionFor(file);
    productPreviewUrl = showPreview(productPreviewWrap, productPreview, URL.createObjectURL(file), productPreviewUrl);
    showMessage(productFormMessage, "", "");
  } catch (error) {
    productImageInput.value = "";
    showMessage(productFormMessage, error.message, "error");
  }
});
heroImageInput.addEventListener("change", () => {
  const file = heroImageInput.files[0];
  if (!file) return;
  try {
    extensionFor(file);
    heroPreviewUrl = showPreview(heroPreviewWrap, heroPreview, URL.createObjectURL(file), heroPreviewUrl);
    showMessage(settingsMessage, "", "");
  } catch (error) {
    heroImageInput.value = "";
    showMessage(settingsMessage, error.message, "error");
  }
});
productForm.addEventListener("submit", saveProduct);
cancelEditButton.addEventListener("click", clearProductForm);
settingsForm.addEventListener("submit", saveSettings);
startAdmin();
