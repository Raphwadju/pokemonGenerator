// MainGameScreen.tsx

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { indexedDbService } from './services/indexedDbService';
import { pokemonApiService } from './services/pokemonApiService';
import { Pokemon, TokenBalance, AppMessage, PokemonStatus, PokemonRarity } from './types';
import Button from './components/Button';
import Modal from './components/Modal';
import { PlusCircle, Coins, Sparkles, RefreshCw, XCircle, Gem, Loader2, Trophy, Menu, Zap, ChevronsRight } from 'lucide-react';

const GENERATION_COST = 10;
const FUSION_COST = 20;
const REGENERATE_FUSION_COST = 5;

// ... (getRarityResellValue, rarityOrderMap remain the same)
const getRarityResellValue = (rarity: PokemonRarity): number => {
  switch (rarity) {
    case PokemonRarity.S_PLUS: return 25;
    case PokemonRarity.S: return 15;
    case PokemonRarity.A: return 10;
    case PokemonRarity.B: return 5;
    case PokemonRarity.C: return 4;
    case PokemonRarity.D: return 3;
    case PokemonRarity.E: return 2;
    case PokemonRarity.F: return 1;
    default: return 1;
  }
};

const rarityOrderMap: Record<PokemonRarity, number> = {
  [PokemonRarity.S_PLUS]: 7,
  [PokemonRarity.S]: 6,
  [PokemonRarity.A]: 5,
  [PokemonRarity.B]: 4,
  [PokemonRarity.C]: 3,
  [PokemonRarity.D]: 2,
  [PokemonRarity.E]: 1,
  [PokemonRarity.F]: 0,
};

const rarityValueToEnum = (value: number): PokemonRarity => {
  const entry = Object.entries(rarityOrderMap).find(([, val]) => val === value);
  return entry ? (entry[0] as PokemonRarity) : PokemonRarity.F;
};


interface MainGameScreenProps {
  onViewHallOfFame: () => void;
  onExitGame: () => void;
}

const MainGameScreen: React.FC<MainGameScreenProps> = ({ onViewHallOfFame, onExitGame }) => {
  const [pokemons, setPokemons] = useState<Pokemon[]>([]);
  const [tokenBalance, setTokenBalance] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGeneratingPokemon, setIsGeneratingPokemon] = useState<boolean>(false);
  const [message, setMessage] = useState<AppMessage | null>(null);
  const [sortOrder, setSortOrder] = useState('date-desc');

  // Fusion state
  const [fusionMode, setFusionMode] = useState<boolean>(false);
  const [selectedForFusion, setSelectedForFusion] = useState<string[]>([]);
  const [isFusionModalOpen, setIsFusionModalOpen] = useState<boolean>(false);
  const [fusionState, setFusionState] = useState<{
    step: 'loading' | 'confirm' | 'error';
    parents: Pokemon[];
    result: Pokemon | null;
    error: string | null;
    isRegenerating: boolean;
  }>({
    step: 'loading',
    parents: [],
    result: null,
    error: null,
    isRegenerating: false,
  });

  // Modal states for reselling
  const [isResellModalOpen, setIsResellModalOpen] = useState<boolean>(false);
  const [resellModalContent, setResellModalContent] = useState<{title: string, content: React.ReactNode, onConfirm: () => void}>({
    title: '', content: null, onConfirm: () => {}
  });
  const [isResellModalLoading, setIsResellModalLoading] = useState<boolean>(false);


  const showMessage = useCallback((type: 'success' | 'error' | 'warning', text: string) => {
    setMessage({ type, text });
    const timer = setTimeout(() => {
      setMessage(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  const fetchAppData = useCallback(async () => {
    setIsLoading(true);
    try {
      const fetchedPokemons = await indexedDbService.getPokemons();
      setPokemons(fetchedPokemons);
      const balance = await indexedDbService.getTokenBalance();
      setTokenBalance(balance.amount);
    } catch (error) {
      console.error("Failed to fetch app data:", error);
      showMessage('error', 'Failed to load app data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [showMessage]);

  useEffect(() => {
    fetchAppData();
  }, [fetchAppData]);

  // ... (handleGeneratePokemon remains similar)
  const handleGeneratePokemon = async () => {
    if (tokenBalance < GENERATION_COST) {
      showMessage('warning', `You need ${GENERATION_COST} tokens. Current balance: ${tokenBalance}.`);
      return;
    }
    setIsGeneratingPokemon(true);
    let originalTokenBalance = tokenBalance;
    try {
      const newBalanceAfterDeduction = originalTokenBalance - GENERATION_COST;
      setTokenBalance(newBalanceAfterDeduction);
      await indexedDbService.updateTokenBalance(newBalanceAfterDeduction);
      const newPokemon = await pokemonApiService.generatePokemon();
      await indexedDbService.addPokemon(newPokemon);
      setPokemons((prevPokemons) => [newPokemon, ...prevPokemons]);
      showMessage('success', `Generated ${newPokemon.name} (${newPokemon.rarity})!`);
    } catch (error) {
      setTokenBalance(originalTokenBalance);
      await indexedDbService.updateTokenBalance(originalTokenBalance);
      showMessage('error', `Failed to generate Pokémon: ${error instanceof Error ? error.message : String(error)}. Tokens refunded.`);
    } finally {
      setIsGeneratingPokemon(false);
    }
  };

  const handleResellConfirmation = (pokemon: Pokemon) => {
    const resellValue = getRarityResellValue(pokemon.rarity);
    setResellModalContent({
      title: 'Resell Pokémon',
      content: (
        <p className="text-gray-200">
          Resell <span className="font-semibold text-cyan-400">{pokemon.name}</span> for <span className="font-bold text-lime-300">{resellValue} tokens</span>?
        </p>
      ),
      onConfirm: () => handleResell(pokemon.id)
    });
    setIsResellModalOpen(true);
  };
  
  const handleResell = async (pokemonId: string) => {
      setIsResellModalLoading(true);
      try {
        const pokemonToResell = pokemons.find(p => p.id === pokemonId);
        if (pokemonToResell) {
          const updatedPokemon = { ...pokemonToResell, status: PokemonStatus.RESOLD };
          const resellValue = getRarityResellValue(pokemonToResell.rarity);
          const newBalance = tokenBalance + resellValue;
          await indexedDbService.updatePokemon(updatedPokemon);
          await indexedDbService.updateTokenBalance(newBalance);
          setPokemons(pokemons.map(p => (p.id === pokemonId ? updatedPokemon : p)));
          setTokenBalance(newBalance);
          showMessage('success', `${pokemonToResell.name} resold for ${resellValue} tokens.`);
        }
      } catch (error) {
        showMessage('error', `Failed to resell Pokémon: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setIsResellModalLoading(false);
        setIsResellModalOpen(false);
      }
  };

  // --- FUSION LOGIC ---

  const handleToggleFusionMode = () => {
    setFusionMode(!fusionMode);
    setSelectedForFusion([]);
  };

  const handleSelectForFusion = (pokemonId: string) => {
    setSelectedForFusion(prev => {
      if (prev.includes(pokemonId)) {
        return prev.filter(id => id !== pokemonId);
      }
      return prev.length < 2 ? [...prev, pokemonId] : prev;
    });
  };

  const runFusionGeneration = useCallback(async (parent1: Pokemon, parent2: Pokemon, isRegen: boolean) => {
    const cost = isRegen ? REGENERATE_FUSION_COST : FUSION_COST;
    if (tokenBalance < cost) {
        showMessage('error', `Not enough tokens for fusion. Required: ${cost}, You have: ${tokenBalance}.`);
        setFusionState(prev => ({ ...prev, step: 'error', error: 'Not enough tokens.' }));
        return;
    }

    setFusionState(prev => ({...prev, isRegenerating: isRegen, step: 'loading' }));

    try {
        const fusedImageBase64 = await pokemonApiService.generateFusedPokemonImage(parent1, parent2);
        
        const fusedName = parent1.name.slice(0, Math.ceil(parent1.name.length / 2)) + parent2.name.slice(Math.floor(parent2.name.length / 2));
        const highestRarityValue = Math.max(rarityOrderMap[parent1.rarity], rarityOrderMap[parent2.rarity]);
        const fusedRarity = rarityValueToEnum(highestRarityValue);

        const fusedPokemon: Pokemon = {
            id: `fusion-${parent1.id}-${parent2.id}-${Date.now()}`,
            name: fusedName,
            rarity: fusedRarity,
            imageBase64: fusedImageBase64,
            generatedAt: new Date().toISOString(),
            status: PokemonStatus.OWNED,
            isFusion: true,
            parents: [parent1.id, parent2.id],
        };

        setFusionState(prev => ({ ...prev, step: 'confirm', result: fusedPokemon, error: null, isRegenerating: false }));

    } catch (error) {
        console.error("Fusion generation failed:", error);
        setFusionState(prev => ({ ...prev, step: 'error', error: error instanceof Error ? error.message : 'Unknown error.', isRegenerating: false }));
    }
}, [tokenBalance, showMessage]);


  const handleInitiateFusion = useCallback(async () => {
    if (selectedForFusion.length !== 2) return;
    const parent1 = pokemons.find(p => p.id === selectedForFusion[0]);
    const parent2 = pokemons.find(p => p.id === selectedForFusion[1]);

    if (!parent1 || !parent2) {
        showMessage('error', 'Could not find parent Pokémon.');
        return;
    }

    setIsFusionModalOpen(true);
    setFusionState(prev => ({ ...prev, parents: [parent1, parent2] }));
    runFusionGeneration(parent1, parent2, false);
}, [selectedForFusion, pokemons, showMessage, runFusionGeneration]);

  const handleConfirmFusion = async () => {
    if (!fusionState.result) return;
    
    const cost = fusionState.isRegenerating ? REGENERATE_FUSION_COST : FUSION_COST;
    const newBalance = tokenBalance - cost;

    try {
        // Update parents' status
        const updatedParent1 = { ...fusionState.parents[0], status: PokemonStatus.FUSED };
        const updatedParent2 = { ...fusionState.parents[1], status: PokemonStatus.FUSED };
        
        await indexedDbService.updatePokemon(updatedParent1);
        await indexedDbService.updatePokemon(updatedParent2);
        await indexedDbService.addPokemon(fusionState.result);
        await indexedDbService.updateTokenBalance(newBalance);

        // Update local state
        setTokenBalance(newBalance);
        setPokemons(prev => [fusionState.result, ...prev.map(p => {
            if (p.id === updatedParent1.id) return updatedParent1;
            if (p.id === updatedParent2.id) return updatedParent2;
            return p;
        })]);
        
        showMessage('success', `Fusion successful! Welcome, ${fusionState.result.name}!`);
        closeFusionModal();
    } catch (error) {
        showMessage('error', `Failed to save fusion: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const closeFusionModal = () => {
    setIsFusionModalOpen(false);
    setFusionMode(false);
    setSelectedForFusion([]);
  };

  // ... getRarityColor, pokedexScore, sortedPokemons
  const getRarityColor = useCallback((rarity: PokemonRarity) => {
    switch (rarity) {
      case PokemonRarity.F: return 'bg-gray-800 text-gray-400';
      case PokemonRarity.E: return 'bg-gray-700 text-gray-300';
      case PokemonRarity.D: return 'bg-blue-900 text-blue-300';
      case PokemonRarity.C: return 'bg-green-900 text-green-300';
      case PokemonRarity.B: return 'bg-purple-900 text-purple-300';
      case PokemonRarity.A: return 'bg-yellow-900 text-yellow-300';
      case PokemonRarity.S: return 'bg-orange-900 text-orange-300';
      case PokemonRarity.S_PLUS: return 'bg-red-900 text-red-300 font-bold';
      default: return 'bg-gray-900 text-gray-400';
    }
  }, []);
  
  const pokedexScore = useMemo(() => {
    return pokemons.reduce((score, pokemon) => {
      if (pokemon.status === PokemonStatus.OWNED) {
        return score + 5;
      }
      if (pokemon.status === PokemonStatus.RESOLD) {
        return score + 1;
      }
      return score;
    }, 0);
  }, [pokemons]);

  const sortedPokemons = useMemo(() => {
    const pokemonsToSort = [...pokemons];
    switch (sortOrder) {
      case 'rarity-desc':
        return pokemonsToSort.sort((a, b) => rarityOrderMap[b.rarity] - rarityOrderMap[a.rarity]);
      case 'rarity-asc':
        return pokemonsToSort.sort((a, b) => rarityOrderMap[a.rarity] - rarityOrderMap[b.rarity]);
      case 'name-asc':
        return pokemonsToSort.sort((a, b) => a.name.localeCompare(b.name));
      case 'name-desc':
        return pokemonsToSort.sort((a, b) => b.name.localeCompare(a.name));
      case 'date-asc':
        return pokemonsToSort.sort((a, b) => new Date(a.generatedAt).getTime() - new Date(b.generatedAt).getTime());
      case 'date-desc':
      default:
        return pokemonsToSort.sort((a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime());
    }
  }, [pokemons, sortOrder]);


  return (
    <div className="container mx-auto p-4 sm:p-6 lg:p-8 relative z-10">
      {/* ... Header ... */}
      <div className="flex justify-between items-center mb-10">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-cyan-400 drop-shadow-lg tracking-wide">
          Pokémon Lab
        </h1>
        <Button variant="ghost" onClick={onExitGame} aria-label="Menu">
          <Menu className="h-6 w-6 text-indigo-400" />
        </Button>
      </div>

      {message && (
        <div
          className={`p-4 mb-6 rounded-lg shadow-md flex items-center justify-between transition-opacity duration-300 border ${
            message.type === 'success' ? 'bg-green-900 text-green-300 border-green-700' :
            message.type === 'error' ? 'bg-red-900 text-red-300 border-red-700' :
            'bg-yellow-900 text-yellow-300 border-yellow-700'
          }`}
          role="alert"
        >
          <p className="font-medium">{message.text}</p>
          <Button variant="ghost" size="sm" onClick={() => setMessage(null)} className="text-gray-400 hover:text-white">
            <XCircle className="h-5 w-5" />
          </Button>
        </div>
      )}

      {/* ... Stats Section ... */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
        <div className="bg-gray-800 p-4 sm:p-6 rounded-xl shadow-lg border border-gray-700 flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-200 flex items-center gap-3">
            <Gem className="h-7 w-7 text-lime-300 drop-shadow-md" />
            Your Tokens:
          </h2>
          <span className="text-3xl sm:text-4xl font-extrabold text-lime-300 leading-none drop-shadow-md">
            {tokenBalance}
          </span>
        </div>
        <div className="bg-indigo-900 p-4 sm:p-6 rounded-xl shadow-lg border border-indigo-700 flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-200 flex items-center gap-3">
            <Trophy className="h-7 w-7 text-fuchsia-400 drop-shadow-md" />
            Pokédex Score:
          </h2>
          <span className="text-3xl sm:text-4xl font-extrabold text-fuchsia-400 leading-none drop-shadow-md">
            {pokedexScore}
          </span>
        </div>
      </div>

      {/* ... Generate & Fusion Section ... */}
      <div className="bg-gray-900 p-6 sm:p-8 rounded-xl shadow-2xl border border-indigo-700/50 mb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            {/* Generation */}
            <div className="text-center">
                <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-indigo-400 drop-shadow-sm">Generate Pokémon</h2>
                <p className="text-gray-300 mb-6">Create a new Pokémon! (Cost: <span className="font-semibold text-red-400">{GENERATION_COST} Tokens</span>)</p>
                <Button onClick={handleGeneratePokemon} variant="primary" size="lg" className="w-full sm:w-auto flex items-center justify-center gap-2" disabled={isGeneratingPokemon || isLoading || tokenBalance < GENERATION_COST || fusionMode}>
                    {isGeneratingPokemon ? <><Loader2 className="animate-spin mr-2 h-5 w-5" />Generating...</> : <><Sparkles className="h-5 w-5" />Generate</>}
                </Button>
            </div>
            {/* Fusion */}
            <div className="text-center border-t md:border-t-0 md:border-l border-gray-700 pt-8 md:pt-0 md:pl-8">
                <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-cyan-400 drop-shadow-sm">Fuse Pokémon</h2>
                <p className="text-gray-300 mb-6">Combine two Pokémon! (Cost: <span className="font-semibold text-red-400">{FUSION_COST} Tokens</span>)</p>
                <Button onClick={handleToggleFusionMode} variant="secondary" size="lg" className="w-full sm:w-auto flex items-center justify-center gap-2" disabled={isLoading}>
                    <Zap className="h-5 w-5" />
                    {fusionMode ? 'Cancel Fusion' : 'Activate Fusion Mode'}
                </Button>
            </div>
        </div>
        {fusionMode && (
          <div className="mt-6 text-center bg-gray-800 p-4 rounded-lg border border-cyan-700">
              <h3 className="text-lg font-semibold text-cyan-300">Fusion Mode Active</h3>
              <p className="text-gray-300">Select two of your 'OWNED' Pokémon from the collection below to fuse them.</p>
              <p className="text-gray-400 text-sm">Selected: {selectedForFusion.length} / 2</p>
              {selectedForFusion.length === 2 && (
                  <Button onClick={handleInitiateFusion} size="md" className="mt-4 flex items-center justify-center gap-2 mx-auto">
                      <Zap className="h-5 w-5" />
                      Fuse Pokémon!
                  </Button>
              )}
          </div>
        )}
      </div>

      {/* ... Pokémon Collection ... */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-8">
        <h2 className="text-3xl sm:text-4xl font-bold text-gray-100 text-center sm:text-left mb-4 sm:mb-0 drop-shadow-md">Your Collection</h2>
        {/* ... Sort Dropdown ... */}
        {pokemons.length > 1 && (
            <div className="flex items-center gap-2 self-center sm:self-auto">
            <label htmlFor="sort-order" className="text-gray-300 font-medium">Sort by:</label>
            <select
                id="sort-order"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="bg-gray-800 border border-gray-700 rounded-md shadow-sm pl-3 pr-8 py-2 text-left cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-gray-200"
            >
                <option value="date-desc">Newest First</option>
                <option value="date-asc">Oldest First</option>
                <option value="rarity-desc">Rarity (High to Low)</option>
                <option value="rarity-asc">Rarity (Low to High)</option>
                <option value="name-asc">Name (A-Z)</option>
                <option value="name-desc">Name (Z-A)</option>
            </select>
            </div>
        )}
      </div>
      
      {isLoading ? ( /* ... loading state ... */ <div className="flex justify-center items-center py-12"><Loader2 className="animate-spin h-10 w-10 text-indigo-400" /><p className="ml-4 text-lg text-gray-300">Loading your Pokémon...</p></div> )
       : sortedPokemons.length === 0 ? ( /* ... empty state ... */ <p className="text-center text-gray-400 text-xl py-12 bg-gray-900 rounded-xl shadow-md border border-gray-800">You haven't generated any Pokémon yet.</p>)
       : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedPokemons.map((pokemon) => {
            const isSelected = fusionMode && selectedForFusion.includes(pokemon.id);
            const isSelectable = fusionMode && pokemon.status === PokemonStatus.OWNED;
            const resellValue = getRarityResellValue(pokemon.rarity);
            return (
              <div 
                key={pokemon.id} 
                onClick={isSelectable ? () => handleSelectForFusion(pokemon.id) : undefined}
                className={`bg-gray-900 p-6 rounded-xl shadow-lg border border-gray-800 transition-all duration-200 flex flex-col
                    ${isSelectable ? 'cursor-pointer hover:border-cyan-400' : ''}
                    ${isSelected ? 'border-cyan-400 ring-2 ring-cyan-400 shadow-cyan-500/30' : ''}
                    ${pokemon.status !== PokemonStatus.OWNED ? 'opacity-60' : ''}
                `}
              >
                <div className="flex-grow">
                  <div className="relative w-full h-48 mb-4 rounded-lg overflow-hidden bg-gray-800 flex items-center justify-center p-2">
                    <img src={`data:image/png;base64,${pokemon.imageBase64}`} alt={pokemon.name} className="object-contain w-full h-full" loading="lazy" />
                    {pokemon.status !== PokemonStatus.OWNED && (
                      <div className="absolute inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center text-lg font-bold drop-shadow-lg">
                        {pokemon.status === PokemonStatus.RESOLD && <span className="text-red-400">RESOLD</span>}
                        {pokemon.status === PokemonStatus.FUSED && <span className="text-purple-400">FUSED</span>}
                      </div>
                    )}
                     {pokemon.isFusion && <Zap className="absolute top-2 right-2 h-5 w-5 text-yellow-300 drop-shadow-lg" title="This Pokémon is a fusion" />}
                  </div>
                  <h3 className="text-xl font-semibold mb-2 text-gray-100 flex items-center justify-between">
                    <span>{pokemon.name}</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${getRarityColor(pokemon.rarity)}`}>{pokemon.rarity}</span>
                  </h3>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-800 flex justify-between items-center text-sm text-gray-400">
                  <span>Generated: {new Date(pokemon.generatedAt).toLocaleDateString()}</span>
                  {pokemon.status === PokemonStatus.OWNED ? (
                    <Button variant="secondary" size="sm" onClick={() => handleResellConfirmation(pokemon)} disabled={fusionMode}>
                      <Coins className="h-4 w-4 mr-1 text-lime-300" /> Resell (+{resellValue})
                    </Button>
                  ) : (
                    <span className={`flex items-center gap-1 drop-shadow-sm font-medium ${pokemon.status === PokemonStatus.RESOLD ? 'text-red-400' : 'text-purple-400'}`}>
                      <RefreshCw className="h-4 w-4" /> {pokemon.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Resell Modal */}
      <Modal isOpen={isResellModalOpen} onClose={() => setIsResellModalOpen(false)} title={resellModalContent.title} onConfirm={resellModalContent.onConfirm} confirmButtonText="Resell" isLoading={isResellModalLoading}>
        {resellModalContent.content}
      </Modal>

      {/* Fusion Modal */}
      <Modal isOpen={isFusionModalOpen} onClose={closeFusionModal} title="Pokémon Fusion Chamber" >
        <div className="text-center">
            <div className="flex justify-center items-center gap-4 mb-6">
                {/* Parent 1 */}
                <div className="flex-1 flex flex-col items-center gap-2">
                    <img src={`data:image/png;base64,${fusionState.parents[0]?.imageBase64}`} alt={fusionState.parents[0]?.name} className="w-24 h-24 object-contain rounded-lg bg-gray-800 p-1"/>
                    <p className="font-semibold text-gray-200">{fusionState.parents[0]?.name}</p>
                </div>
                <ChevronsRight className="h-10 w-10 text-cyan-400 shrink-0"/>
                {/* Parent 2 */}
                <div className="flex-1 flex flex-col items-center gap-2">
                    <img src={`data:image/png;base64,${fusionState.parents[1]?.imageBase64}`} alt={fusionState.parents[1]?.name} className="w-24 h-24 object-contain rounded-lg bg-gray-800 p-1"/>
                    <p className="font-semibold text-gray-200">{fusionState.parents[1]?.name}</p>
                </div>
            </div>

            {fusionState.step === 'loading' && (
                <div className="flex flex-col items-center justify-center p-8 bg-gray-800 rounded-lg">
                    <Loader2 className="animate-spin h-10 w-10 text-cyan-400 mb-4" />
                    <p className="text-lg text-cyan-300">Fusing energies...</p>
                </div>
            )}

            {fusionState.step === 'error' && (
                 <div className="flex flex-col items-center justify-center p-8 bg-red-900/50 rounded-lg text-red-300">
                    <XCircle className="h-10 w-10 mb-4"/>
                    <p className="text-lg font-semibold">Fusion Failed</p>
                    <p className="text-sm">{fusionState.error}</p>
                     <Button variant="secondary" size="sm" className="mt-4" onClick={() => runFusionGeneration(fusionState.parents[0], fusionState.parents[1], false)}>Try Again (-{FUSION_COST})</Button>
                </div>
            )}

            {fusionState.step === 'confirm' && fusionState.result && (
                <div className="p-6 bg-green-900/30 rounded-lg border border-green-700">
                    <h3 className="text-2xl font-bold text-green-300 mb-4">Fusion Complete!</h3>
                    <div className="flex flex-col items-center gap-4">
                        <img src={`data:image/png;base64,${fusionState.result.imageBase64}`} alt={fusionState.result.name} className="w-48 h-48 object-contain rounded-lg bg-gray-800 p-2"/>
                        <div className="text-center">
                            <p className="text-2xl font-bold text-gray-100">{fusionState.result.name}</p>
                            <span className={`text-sm px-3 py-1 rounded-full ${getRarityColor(fusionState.result.rarity)}`}>{fusionState.result.rarity}</span>
                        </div>
                    </div>
                    <div className="flex justify-center gap-4 mt-8">
                       <Button variant="secondary" onClick={() => runFusionGeneration(fusionState.parents[0], fusionState.parents[1], true)} disabled={tokenBalance < REGENERATE_FUSION_COST}>
                            Regenerate (-{REGENERATE_FUSION_COST})
                        </Button>
                        <Button variant="primary" onClick={handleConfirmFusion}>
                            Confirm Fusion (-{fusionState.isRegenerating ? REGENERATE_FUSION_COST : FUSION_COST})
                        </Button>
                    </div>
                </div>
            )}
        </div>
      </Modal>
    </div>
  );
};

export default MainGameScreen;
