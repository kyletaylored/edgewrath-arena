// Local preview of the survivor HUD bar and one upgrade card of each rarity, which live play only rolls at random.
// Open http://localhost:5199/ui-preview.html (?hurry for the last-10-seconds timer). Not part of the Playground upload.
import './styles.css';
import React from 'react';
import {createRoot} from 'react-dom/client';
import '../components/FantasyUi';
import {SurvivorHudBar, UpgradeCards, useSurvivorStyles} from '../survivorUi';
import {RARITY} from '../survivorUpgrades';

const offer = (['common', 'rare', 'epic'] as const).map((rarity, i) => ({
  id: ['sharp', 'regen', 'bees'][i],
  name: ['Sharpened Steel', 'Second Wind', 'Bee Whisperer'][i],
  text: ['+12% damage', '+1.9 HP per second', '+19% chance shots turn into bees'][i],
  rarity,
  rarityLabel: RARITY[rarity].label,
  color: RARITY[rarity].color,
}));

function Preview() {
  useSurvivorStyles();
  return (
    <div className="fixed inset-0 text-amber-50" style={{fontFamily: "'Fredoka', sans-serif", background: 'radial-gradient(circle at 50% 30%, #c79a62, #5a4030)'}}>
      <SurvivorHudBar level={4} xpRatio={0.62} timeLeft={location.search.includes('hurry') ? 8 : 74} />
      <UpgradeCards level={4} offer={offer} onChoose={() => {}} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Preview />);
