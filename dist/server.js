"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const recipes_1 = require("./src/scripts/recipes");
// Set the PORT and define app as using express.
const app = (0, express_1.default)();
const PORT = 3000;
//I used EJS modules for the project, the following three lines define the view engine and where views and static files can be found.
app.set("view engine", "ejs");
app.set("views", path_1.default.join(__dirname, "./src/pages"));
app.use(express_1.default.static(path_1.default.join(__dirname, "./src")));
let recipesCache = []; //Initially, I had thought about running loadRecipes() everytime a route was called, but realized such a method was inefficient. 
// therefore, I chose to cache the data instead on the server. The following function fulfills this.
async function getData() {
    try {
        recipesCache = await (0, recipes_1.loadRecipes)();
        console.log(`Loaded ${recipesCache.length} recipes.`);
    }
    catch {
        console.error("Error Loading Recipes");
    }
}
// the home page route
app.get("/", (req, res) => {
    const allRecipes = [...recipesCache]; //Spread operator! Needed to do this to not modify the original Cached List
    //a simple way to compare dates to each other and sort the list of objects.
    const sortedRecipes = allRecipes.sort((a, b) => {
        const dateA = new Date(a.upload_date).getTime();
        const dateB = new Date(b.upload_date).getTime();
        return dateB - dateA;
    });
    const featuredRecipes = sortedRecipes.slice(0, 6); // I only want 6, 10 doesnt fit cleanly on a page :(
    // in the Recip class, I created a method called RecipeHTML which returns the HTML for a single recipe card as a string.
    // By mapping the sorted data in the object to each iteration of the method, I was able to produce an html list including all the featured recipes.
    const featuredHTMLArray = featuredRecipes.map((recipe) => {
        return recipe.RecipeCardHTML();
    });
    // the separate HTML strings are then brought together into a single string before inserting it into the template file.
    const featuredHTML = featuredHTMLArray.join("");
    //EJS modules then renders the page with all necessary variables.
    res.render("index", {
        title: "EZ Recipes - Home",
        featuredHTML
    });
});
// the search route is the page where a user may search for a recipe by name or category.
app.get("/search", (req, res) => {
    // set the variables necessary to filter the data, be it from the form on the page || a default value.
    const search = req.query.search || "";
    const categories = req.query.categories;
    const order = req.query.order || "alphabet";
    const direction = req.query.direction || "asc";
    //These logs were the most helpful part of diagnosing errors in the way data was being passed from the form, to the URL, and from there to my filters.
    console.log(`Search: ${search}`);
    console.log(`Categories: ${categories}`);
    console.log(`Order: ${order}`);
    console.log(`Direction: ${direction}`);
    // filter by string found in the title of the recipe.
    let filteredRecipes = recipesCache.filter(recipe => recipe.title.toLowerCase().includes(search.toLowerCase()));
    let sortedRecipes = [...filteredRecipes]; //Spread operator to help provide default list.
    // AI assisted with lines 77 - 96, I was running into an issue where Typescript couldn't guarantee that each item in the arrray would be a string. :/
    //The following compiles the checkboxed category filters into a list, then uses the list to produce an list of objects with only the desired recipes.
    if (categories) {
        let categoryArray;
        if (Array.isArray(categories)) {
            categoryArray = categories.map(c => c.toString().toLowerCase());
        }
        else {
            categoryArray = [categories.toString().toLowerCase()];
        }
        sortedRecipes = sortedRecipes.filter(recipe => recipe.categories.some(cat => categoryArray.includes(cat.toLowerCase())));
    }
    //may have reused the code from the home route so that it could be used to order the list of recipes... Ok, I did. Im lazy I know.
    if (order === 'date') {
        sortedRecipes = filteredRecipes.sort((a, b) => {
            const dateA = new Date(a.upload_date).getTime();
            const dateB = new Date(b.upload_date).getTime();
            return dateB - dateA;
        });
    }
    else if (order === "alphabet") {
        sortedRecipes = sortedRecipes.sort((a, b) => a.title.localeCompare(b.title)); // AI helped me find .localeCompare, will use it more often :)
    }
    if (direction === 'desc') {
        sortedRecipes.reverse(); //Dont want it in Ascending order? Just reverse the list! Love .reverse as a method
    }
    //Take the sorted and filtered list of objects and use it to called the same RecipeCardHTML method used on the home page. The method returns html in string format, and .join takes the list and converts it into a single string.
    const listHTML = sortedRecipes.map(recipe => recipe.RecipeCardHTML()).join("");
    //render the page
    res.render("list", {
        title: "EZ Recipes - Search Results",
        listHTML
    });
});
//This route changes based upon the number found after /recipe/ the number is the ID of the recipe. By using this number, the correct data can be retrieved from our cached list of objects.
app.get("/recipe/:id", async (req, res) => {
    const recipeId = parseInt(req.params.id); //convert the id int he url from a string to an int
    const recipe = recipesCache.find((recipe) => recipe.id === recipeId); //use the ID to find the data in recipesCache
    if (!recipe) {
        return res.status(404).send("Recipe not found"); //If no recipe is found with the given id, a blank 404 page appears. Ideally I would have a dedicated 404 page.
    }
    //render the page and use the RecipePageHTML to send an html string into our EJS module.
    res.render("recipe", {
        title: `EZ Recipes - ${recipe.title}`,
        recipeHTML: recipe.RecipePageHTML(),
    });
});
// Because getData() is an async function, the server startup also needed to be housed inside an async function.
async function startServer() {
    await getData();
    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });
}
startServer();
