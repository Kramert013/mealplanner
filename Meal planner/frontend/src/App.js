import React, { useState, useEffect } from "react";

const CATEGORY_MAP = {
  chicken: "Meat/Protein",
  beef: "Meat/Protein",
  pork: "Meat/Protein",
  fish: "Meat/Protein",
  egg: "Dairy",
  milk: "Dairy",
  cheese: "Dairy",
  butter: "Dairy",
  flour: "Pantry",
  sugar: "Pantry",
  salt: "Pantry",
  rice: "Pantry",
  pasta: "Pantry",
  carrot: "Produce",
  lettuce: "Produce",
  tomato: "Produce",
  onion: "Produce",
  garlic: "Produce",
};

function categorizeIngredient(ingredient) {
  const lower = ingredient.toLowerCase();
  for (const key in CATEGORY_MAP) {
    if (lower.includes(key)) return CATEGORY_MAP[key];
  }
  return "Other";
}

function parseIngredient(ingredient) {
  const regex = /^(\d+\s*\/\s*\d+|\d+\.?\d*)\s*(\w+)?\s*(.*)$/;
  const match = ingredient.match(regex);
  if (match) {
    let qty = parseFloat(match[1].replace(/\s/g, ""));
    let unit = match[2] || "";
    let name = match[3] || "";
    return { qty, unit, name: `${unit} ${name}`.trim() };
  }
  return { qty: 1, unit: "", name: ingredient };
}

function App() {
  const [recipes, setRecipes] = useState([]);
  const [importUrl, setImportUrl] = useState("");
  const [mealCount, setMealCount] = useState(5);
  const [servings, setServings] = useState(1);
  const [plan, setPlan] = useState([]);
  const [groceryList, setGroceryList] = useState({});
  const [savedPlans, setSavedPlans] = useState([]);

  useEffect(() => {
    const stored = localStorage.getItem("savedMealPlans");
    if (stored) setSavedPlans(JSON.parse(stored));
  }, []);

  const savePlansToStorage = (plans) => {
    localStorage.setItem("savedMealPlans", JSON.stringify(plans));
  };

  const importRecipe = async () => {
    if (!importUrl) return;
    try {
      const response = await fetch("http://localhost:5000/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl }),
      });
      const recipe = await response.json();
      if (!recipe || !recipe.ingredients) {
        alert("Failed to extract recipe from the provided URL");
        return;
      }
      setRecipes([...recipes, recipe]);
      setImportUrl("");
    } catch (err) {
      alert("Failed to import recipe");
      console.error(err);
    }
  };

  const generatePlan = () => {
    if (recipes.length === 0) return;
    const hotRecipes = recipes.filter((r) => r.hot);
    const coldRecipes = recipes.filter((r) => r.cold);
    const planArr = [];
    for (let i = 0; i < mealCount; i++) {
      const pool = i % 2 === 0 ? hotRecipes : coldRecipes;
      const fallbackPool = pool.length > 0 ? pool : recipes;
      const selected = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      planArr.push(selected);
    }
    setPlan(planArr);
    generateGroceryList(planArr);
  };

  const generateGroceryList = (planArr) => {
    const categorized = {};
    planArr.forEach((r) => {
      r.ingredients.forEach((item) => {
        const parsed = parseIngredient(item.raw);
        const category = categorizeIngredient(parsed.name);
        const scaledQty = item.qty * (r.servings || 1) * servings;
        if (!categorized[category]) categorized[category] = {};
        if (!categorized[category][parsed.name]) categorized[category][parsed.name] = 0;
        categorized[category][parsed.name] += scaledQty;
      });
    });
    setGroceryList(categorized);
  };

  const saveCurrentPlan = () => {
    if (plan.length === 0) return alert("No plan to save!");
    const newSavedPlans = [...savedPlans, { plan, date: new Date().toLocaleString() }];
    setSavedPlans(newSavedPlans);
    savePlansToStorage(newSavedPlans);
    alert("Plan saved!");
  };

  const loadPlan = (index) => {
    const selectedPlan = savedPlans[index];
    if (selectedPlan) {
      setPlan(selectedPlan.plan);
      generateGroceryList(selectedPlan.plan);
    }
  };

  const removeMeal = (index) => {
    const newPlan = [...plan];
    newPlan.splice(index, 1);
    setPlan(newPlan);
    generateGroceryList(newPlan);
  };

  const swapMeals = (i, j) => {
    const newPlan = [...plan];
    [newPlan[i], newPlan[j]] = [newPlan[j], newPlan[i]];
    setPlan(newPlan);
    generateGroceryList(newPlan);
  };

  const exportPlan = () => {
    if (plan.length === 0) return alert("No plan to export!");
    const dataStr = JSON.stringify({ plan, servings });
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "meal-plan.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importPlan = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (!imported.plan) return alert("Invalid plan file");
        setPlan(imported.plan);
        if (imported.servings) setServings(imported.servings);
        generateGroceryList(imported.plan);
      } catch (err) {
        alert("Failed to import plan");
      }
    };
    reader.readAsText(file);
  };

  const copyGroceryList = () => {
    let text = "";
    for (const cat in groceryList) {
      text += `${cat}:\n`;
      for (const item in groceryList[cat]) {
        text += `- ${item} (${groceryList[cat][item]})\n`;
      }
      text += "\n";
    }
    navigator.clipboard.writeText(text);
    alert("Grocery list copied to clipboard");
  };

  return (
    <div style={{ padding: 20, maxWidth: 900, margin: "auto" }}>
      <h1>Meal Planner</h1>
      <h2>Import Recipe</h2>
      <input
        placeholder="Paste recipe URL"
        value={importUrl}
        onChange={(e) => setImportUrl(e.target.value)}
        style={{ width: "300px", marginRight: 10 }}
      />
      <button onClick={importRecipe}>Import Recipe</button>
      <h2>Generate Weekly Plan</h2>
      <label>
        Number of Meals:
        <input
          type="number"
          value={mealCount}
          min="1"
          onChange={(e) => setMealCount(+e.target.value)}
        />
      </label>
      <br />
      <label>
        Servings per Meal:
        <input
          type="number"
          value={servings}
          min="1"
          onChange={(e) => setServings(+e.target.value)}
        />
      </label>
      <br />
      <button onClick={generatePlan}>Generate Plan</button>
      <button onClick={saveCurrentPlan} style={{ marginLeft: 10 }}>Save Plan</button>
      <button onClick={exportPlan} style={{ marginLeft: 10 }}>Export Plan</button>
      <input type="file" accept=".json" onChange={importPlan} style={{ marginLeft: 10 }} />
      {savedPlans.length > 0 && (
        <>
          <h3>Saved Plans</h3>
          <ul>
            {savedPlans.map((sp, i) => (
              <li key={i}>{sp.date} <button onClick={() => loadPlan(i)} style={{ marginLeft: 5 }}>Load</button></li>
            ))}
          </ul>
        </>
      )}
      {plan.length > 0 && (
        <>
          <h3>Weekly Plan (Editable)</h3>
          <ul>
            {plan.map((m, i) => (
              <li key={i}>
                {m.name} {m.hot ? "(Hot)" : m.cold ? "(Cold)" : ""}
                <button onClick={() => removeMeal(i)} style={{ marginLeft: 5 }}>Remove</button>
                {i < plan.length - 1 && <button onClick={() => swapMeals(i, i+1)} style={{ marginLeft: 5 }}>Swap with Next</button>}
              </li>
            ))}
          </ul>
        </>
      )}
      {Object.keys(groceryList).length > 0 && (
        <>
          <h3>Grocery List</h3>
          {Object.keys(groceryList).map(cat => (
            <div key={cat} style={{ marginBottom: 10 }}>
              <h4>{cat}</h4>
              <ul>
                {Object.keys(groceryList[cat]).map(item => (
                  <li key={item}>{item} ({groceryList[cat][item]})</li>
                ))}
              </ul>
            </div>
          ))}
          <button onClick={copyGroceryList}>Copy Grocery List</button>
        </>
      )}
    </div>
  );
}

export default App;
