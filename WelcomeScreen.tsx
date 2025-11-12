// WelcomeScreen.tsx

import React, { useState } from 'react';
import Button from './components/Button';
import Modal from './components/Modal';
import { Sparkles, Coins, Gem, Trophy, Star, PlayCircle, ArrowRightCircle } from 'lucide-react';
import { PokemonRarity } from './types'; // Import PokemonRarity for display
import { indexedDbService } from './services/indexedDbService'; // Import indexedDbService (though less direct usage after App.tsx changes)

interface WelcomeScreenProps {
  canContinueGame: boolean;
  hasUnarchivedProgress: boolean; // Indicates if there are pokemons that would be lost on a new game
  onStartNewGame: (archiveCurrent: boolean) => void;
  onContinueGame: () => void;
  onViewHallOfFame: () => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  canContinueGame,
  hasUnarchivedProgress,
  onStartNewGame,
  onContinueGame,
  onViewHallOfFame,
}) => {
  const [isNewGameModalOpen, setIsNewGameModalOpen] = useState(false);

  const handleStartNewGameClick = async () => {
    if (hasUnarchivedProgress) {
      setIsNewGameModalOpen(true);
    } else {
      onStartNewGame(false); // No existing progress, just start fresh
    }
  };

  const RarityDisplay: React.FC<{ rarity: PokemonRarity; value: number }> = ({ rarity, value }) => (
    <div className="flex items-center gap-1 text-sm text-gray-200">
      <Star className="h-4 w-4 text-lime-300" />
      <span className="font-semibold">{rarity}</span>: {value} tokens
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 relative z-10">
      <div className="bg-gray-900 rounded-2xl shadow-2xl max-w-2xl w-full p-8 sm:p-10 text-center border border-indigo-700/50">
        <h1 className="text-5xl sm:text-6xl font-extrabold text-cyan-400 mb-6 drop-shadow-lg tracking-wide">
          Pokémon Lab
        </h1>
        <p className="text-lg text-gray-200 mb-8 max-w-prose mx-auto">
          Welcome, Trainer! Unleash your creativity and generate unique Pokémon using cutting-edge AI. Collect them, manage your tokens, and strive for the ultimate Pokédex!
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 text-left">
          <div className="bg-blue-950 p-6 rounded-lg shadow-md flex flex-col items-center border border-blue-900">
            <h2 className="text-xl font-bold text-blue-300 mb-3 flex items-center gap-2 drop-shadow-sm">
              <Sparkles className="h-6 w-6 text-blue-400" />
              Generation
            </h2>
            <p className="text-gray-200 mb-2">Each new Pokémon costs <span className="font-bold text-red-400">10 tokens</span>.</p>
            <p className="text-sm text-gray-400">Discover unique creatures with varying rarities!</p>
          </div>

          <div className="bg-green-950 p-6 rounded-lg shadow-md flex flex-col items-center border border-green-900">
            <h2 className="text-xl font-bold text-green-300 mb-3 flex items-center gap-2 drop-shadow-sm">
              <Coins className="h-6 w-6 text-green-400" />
              Reselling
            </h2>
            <p className="text-gray-200 mb-2">Earn tokens back by reselling your Pokémon:</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <RarityDisplay rarity={PokemonRarity.F} value={1} />
              <RarityDisplay rarity={PokemonRarity.E} value={2} />
              <RarityDisplay rarity={PokemonRarity.D} value={3} />
              <RarityDisplay rarity={PokemonRarity.C} value={4} />
              <RarityDisplay rarity={PokemonRarity.B} value={5} />
              <RarityDisplay rarity={PokemonRarity.A} value={10} />
              <RarityDisplay rarity={PokemonRarity.S} value={15} />
              <RarityDisplay rarity={PokemonRarity.S_PLUS} value={25} />
            </div>
          </div>

          <div className="bg-indigo-950 p-6 rounded-lg shadow-md flex flex-col items-center border border-indigo-900">
            <h2 className="text-xl font-bold text-fuchsia-300 mb-3 flex items-center gap-2 drop-shadow-sm">
              <Trophy className="h-6 w-6 text-fuchsia-400" />
              Pokédex Score
            </h2>
            <p className="text-gray-200 mb-2">Build your legacy with these points:</p>
            <ul className="list-disc list-inside text-gray-200 text-sm">
              <li><span className="font-bold text-lime-300">5 points</span> for each owned Pokémon.</li>
              <li><span className="font-bold text-blue-300">1 point</span> for each resold Pokémon.</li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          {canContinueGame && (
            <Button
              variant="primary"
              size="lg"
              onClick={onContinueGame}
              className="flex items-center justify-center gap-2"
            >
              <PlayCircle className="h-5 w-5" />
              Continue Game
            </Button>
          )}
          <Button
            variant={canContinueGame ? "secondary" : "primary"}
            size="lg"
            onClick={handleStartNewGameClick}
            className="flex items-center justify-center gap-2"
          >
            <Gem className="h-5 w-5" />
            Start New Game
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={onViewHallOfFame}
            className="flex items-center justify-center gap-2"
          >
            <Trophy className="h-5 w-5" />
            Hall of Fame
          </Button>
        </div>
      </div>

      <Modal
        isOpen={isNewGameModalOpen}
        onClose={() => setIsNewGameModalOpen(false)}
        title="Start New Game"
        onConfirm={() => {
          onStartNewGame(true); // Archive current progress
          setIsNewGameModalOpen(false);
        }}
        confirmButtonText="Archive & Start New"
        cancelButtonText="Cancel"
        confirmButtonVariant="primary"
      >
        <p className="text-gray-200">
          You currently have unarchived progress with collected Pokémon and tokens.
          Would you like to save your current Pokédex and token balance to the Hall of Fame
          before starting a new game?
        </p>
        <p className="text-sm text-gray-400 mt-2">
          If you start a new game without archiving, your current progress will be lost.
        </p>
      </Modal>
    </div>
  );
};

export default WelcomeScreen;