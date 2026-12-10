// Keep the supplied API_URL value here when using the assessment starter.
const API_URL = "https://dummyjson.com/recipes";
const PAGE_SIZE = 6;
const FALLBACK_URL = "https://raw.githubusercontent.com/Ovi/DummyJSON/master/database/recipes.json";

async function fetchJSON(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function getRecipes(page) {
  const url = new URL(API_URL, document.baseURI);
  const offset = (page - 1) * PAGE_SIZE;
  const usesDummyJSON = url.hostname === "dummyjson.com";
  url.searchParams.set("limit", PAGE_SIZE);
  url.searchParams.set("offset", offset);
  if (usesDummyJSON) url.searchParams.set("skip", offset);

  const offlineData = usesDummyJSON && document.getElementById("offline-recipes");
  if (offlineData && location.protocol === "file:") {
    return JSON.parse(offlineData.textContent).slice(offset, offset + PAGE_SIZE);
  }

  try {
    const { recipes } = await fetchJSON(url.href);
    if (!Array.isArray(recipes)) throw new Error("Invalid recipe response");
    return recipes.slice(0, PAGE_SIZE);
  } catch (error) {
    if (!usesDummyJSON) throw error;

    const recipes = offlineData
      ? JSON.parse(offlineData.textContent)
      : await fetchJSON(FALLBACK_URL);
    return recipes.slice(offset, offset + PAGE_SIZE);
  }
}

const recipeContainer = document.getElementById("recipes");
const status = document.getElementById("status");
const pageButtons = [...document.querySelectorAll("#pagination button")];
const likedRecipes = new Set();
let requestNumber = 0;

function makeElement(tag, className, id, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (id) element.id = id;
  if (text != null) element.textContent = text;
  return element;
}

function makeCard(recipe) {
  const { id, name, cuisine, difficulty, ingredients } = recipe;
  const card = makeElement("article", "recipe-card", `card-${id}`);
  const image = makeElement("img", "recipe-image", `image-${id}`);
  image.alt = name;
  if (recipe.image) image.src = recipe.image;
  const content = makeElement("div", "recipe-content");
  const title = makeElement("h2", "recipe-name", `name-${id}`, name);
  const time = recipe.time ?? (Number(recipe.prepTimeMinutes ?? 0) + Number(recipe.cookTimeMinutes ?? 0));
  const meta = makeElement("p", "recipe-meta", `meta-${id}`, `${cuisine} · ${time} min · ${difficulty}`);
  const description = makeElement("p", "recipe-description", `desc-${id}`,
    recipe.description ?? recipe.instructions?.[0] ?? "");

  const details = makeElement("section", "ingredients", `ingredients-${id}`);
  const list = document.createElement("ul");
  for (const ingredient of ingredients ?? []) {
    list.append(makeElement("li", "", "", ingredient));
  }
  details.append(makeElement("h3", "", "", "Ingredients"), list);
  details.hidden = true;

  const actions = makeElement("div", "recipe-actions");
  const like = makeElement("button", "like-button", `like-${id}`);
  const view = makeElement("button", "view-button", `view-${id}`, "View More");
  like.type = view.type = "button";
  view.setAttribute("aria-expanded", "false");
  view.setAttribute("aria-controls", details.id);

  function updateLikeButton() {
    const liked = likedRecipes.has(id);
    like.textContent = liked ? "Unlike" : "Like";
    like.setAttribute("aria-pressed", String(liked));
  }

  updateLikeButton();
  like.addEventListener("click", () => {
    if (!likedRecipes.delete(id)) {
      likedRecipes.add(id);
      window.alert("You liked this recipe!");
    }
    updateLikeButton();
  });

  view.addEventListener("click", () => {
    const expanded = details.hidden;
    details.hidden = !expanded;
    card.classList.toggle("expanded", expanded);
    view.textContent = expanded ? "View Less" : "View More";
    view.setAttribute("aria-expanded", String(expanded));
  });

  actions.append(like, view);
  content.append(title, meta, description, details, actions);
  card.append(image, content);
  return card;
}

async function loadPage(page) {
  const request = ++requestNumber;
  status.textContent = "Loading recipes...";
  recipeContainer.replaceChildren();

  pageButtons.forEach((button, index) => {
    button.disabled = index + 1 === page;
    if (button.disabled) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  try {
    const recipes = await getRecipes(page);
    if (request !== requestNumber) return;
    recipeContainer.replaceChildren(...recipes.map(makeCard));
    status.textContent = "";
  } catch {
    if (request === requestNumber) status.textContent = "Failed to load recipes.";
  }
}

pageButtons.forEach((button, index) => {
  button.addEventListener("click", () => loadPage(index + 1));
});

loadPage(1);
