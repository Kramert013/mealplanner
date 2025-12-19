const express = require('express');
const fetch = require('node-fetch');
const { JSDOM } = require('jsdom');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json());

function parseRecipeQuantity(text) {
  const fractionRegex = /(\d+)\s+(\d+)\/(\d+)/;
  const simpleRegex = /(\d+\.?\d*)/;
  let qty = 1;
  const fracMatch = text.match(fractionRegex);
  if (fracMatch) { qty = parseInt(fracMatch[1]) + parseInt(fracMatch[2])/parseInt(fracMatch[3]); return qty; }
  const simpleMatch = text.match(simpleRegex);
  if (simpleMatch) { qty = parseFloat(simpleMatch[1]); }
  return qty;
}

function detectHotCold(recipe) {
  const hotKeywords = ["bake","roast","fry","grill","sauté","cook","simmer","stew","boil"];
  const coldKeywords = ["salad","raw","chilled","no-cook","smoothie","cold"];
  const text = (recipe.name + " " + recipe.instructions.join(" ")).toLowerCase();
  let hot = hotKeywords.some((k)=>text.includes(k));
  let cold = coldKeywords.some((k)=>text.includes(k));
  if(hot && cold) cold=false;
  return {hot,cold};
}

app.post('/import', async (req,res)=>{
  const {url}=req.body;
  if(!url) return res.status(400).json({error:'URL is required'});
  try{
    const response = await fetch(url);
    const html = await response.text();
    const dom = new JSDOM(html);
    const document = dom.window.document;
    let recipe=null;
    const scripts=document.querySelectorAll('script[type="application/ld+json"]');
    scripts.forEach(script=>{try{const json=JSON.parse(script.textContent);if(json['@type']==='Recipe')recipe=json;if(Array.isArray(json)){const found=json.find(r=>r['@type']==='Recipe');if(found)recipe=found;}}catch{}});
    let ingredients=[],instructions=[],name='Unnamed Recipe',servings=1;
    if(recipe){
      name=recipe.name||name;
      ingredients=recipe.recipeIngredient||[];
      if(Array.isArray(recipe.recipeInstructions)){instructions=recipe.recipeInstructions.map(inst=>inst.text||inst);}
      if(recipe.recipeYield){const yieldMatch=recipe.recipeYield.match(/\d+/);if(yieldMatch) servings=parseInt(yieldMatch[0]);}
    }else{
      const ingEls=document.querySelectorAll('.ingredients li, .ingredient li');ingredients=Array.from(ingEls).map(el=>el.textContent.trim());
      const instEls=document.querySelectorAll('.instructions li, .instruction li');instructions=Array.from(instEls).map(el=>el.textContent.trim());
      const h1=document.querySelector('h1');if(h1)name=h1.textContent.trim();
    }
    const normalizedIngredients=ingredients.map((item)=>{const qty=parseRecipeQuantity(item);return {raw:item,qty};});
    const {hot,cold}=detectHotCold({name,instructions});
    res.json({name,ingredients:normalizedIngredients,instructions,servings,hot,cold});
  }catch(err){console.error(err);res.status(500).json({error:'Failed to fetch or parse recipe'});}
});
app.listen(PORT,()=>console.log(`Backend running on port ${PORT}`));