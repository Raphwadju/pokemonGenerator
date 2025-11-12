prompt : ajouter la fusion de pokemons

Goal
Add a fusion system that allows users to combine two previously generated Pokémon from their Pokédex into a new, hybrid Pokémon with merged visuals, stats, and types. The fusion result should feel coherent, fun, and collectible — extending the gameplay loop beyond random generation.
Core Concept
Users can select two Pokémon from their Pokédex and generate a new fusion Pokémon that inherits and blends attributes from both parents.
Functional Requirements
Selection UI:
In the Pokédex view, allow users to select two Pokémon (with checkboxes or a “Fuse” button).
Disable fusion unless exactly two Pokémon are selected.
Fusion Process:
Combine selected Pokémon into a new “fusion” Pokémon object.
Store the fusion in the Pokédex with a new unique ID (not overwriting parents).
Display a fusion animation (fade → morph → reveal).
Fusion Rules:
Name: Combine halves of both names (e.g. Pika + Squirtle → Pikirtle).
Sprite: If using an image generator, blend both Pokémon sprites (e.g. via AI or layered opacity). Otherwise, display a combined placeholder (split card with both faces).
Type: Merge both type sets (e.g. Fire + Water = dual-type Fire/Water).
Stats: Average or weighted mix:
Rarity: Use the higher rarity between both.
Price (if dynamic pricing exists): Recalculate using rarity multiplier of the fusion.
Persistence:
Store the fused Pokémon as a normal entry in the Pokédex with a fusion: true flag and parents: [idA, idB].
UI / UX
Button: “⚡ Fuse Pokémon” visible in the Pokédex when 2 are selected.
Fusion Screen / Modal:
Shows both parents side-by-side.
Displays the fusion result in the center after animation.
Option to “Add to Pokédex” or “Regenerate Fusion.”
Fusion History:
Small log/list of all fusions made.
Optional “View Parents” button to jump back to originals.
Responsive Layout:
Mobile: stacked cards
Desktop: horizontal three-panel layout (Parent A | Fusion | Parent B)
Technical Implementation
State management:
Keep selectedPokemons: Pokemon[] in React state.
Use a function to compute fusion:
Storage: Save fusion results in localStorage/IndexedDB alongside other Pokédex entries.
Animations: Use Framer Motion for transformation effects (fade, rotate, scale-in).
Routing: Optional dedicated route /fusion to view all past fusions.
Accessibility
Provide clear screen reader labels:
"Fuse Pikachu and Squirtle into a new Pokémon".
Ensure focus returns to Pokédex after fusion completes.
Add keyboard shortcuts for selection and fusion confirmation.
Optional Enhancements
Random Fusion Mode: randomly pick two owned Pokémon and fuse them.
Visual Fusion (AI Mode): send parent names/types to an image model (e.g. DALL·E) to generate a custom sprite.
Fusion Stats Bonus: grant +5% to all stats if both parents share a type.
Share Feature: “Share your Fusion” generates a unique URL or image.
Example Tagline
“Two become one — fuse your Pokémon to create the ultimate hybrid!”
const fusePokemons = (p1: Pokemon, p2: Pokemon): Pokemon => {
  const fusedName = p1.name.slice(0, p1.name.length / 2) + p2.name.slice(p2.name.length / 2);
  const fusedStats = Object.keys(p1.stats).reduce((acc, key) => ({
    ...acc,
    [key]: Math.round((p1.stats[key] + p2.stats[key]) / 2),
  }), {});
  return {
    ...p1,
    id: crypto.randomUUID(),
    name: fusedName,
    stats: fusedStats,
    types: Array.from(new Set([...p1.types, ...p2.types])),
    rarity: p1.rarity > p2.rarity ? p1.rarity : p2.rarity,
    fusion: true,
    parents: [p1.id, p2.id],
  };
};
fusedStat = round((statA + statB) / 2)
 