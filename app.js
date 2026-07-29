const DB_NAME = 'adam-game-db';
const DB_VERSION = 1;
let db;
let packs = [];
let cards = [];
let selectedPackIds = [];
let manualRollResults = [];
let currentRollIndex = 0;
let isRolling = false;
let playerCount = 2;
let playerSelections = [];
let currentPlayerIndex = 0;
let usedCardIds = [];
let battle = null;

const MAX_SPECIALS = 3;
const MAX_BLOCKS = 3;
const RESISTANCE_MULTIPLIER = 0.5;
const NEUTRAL_MULTIPLIER = 1;
const WEAKNESS_MULTIPLIER = 2;
const SPECIAL_MULTIPLIER = 1.5;

async function init() {
  bindEvents();
  await openDatabase();
  await seedDefaultData();
  await loadData();
  renderPacks();
  renderResults([]);
  setStatus('Ready to roll.');
}

function bindEvents() {
  const drawButton = document.getElementById('draw-button');
  const confirmButton = document.getElementById('confirm-button');
  const nextButton = document.getElementById('next-button');
  const backButton = document.getElementById('back-button');
  const resetButton = document.getElementById('reset-button');
  const resetRollsButton = document.getElementById('reset-rolls-button');
  const nextPlayerRollButton = document.getElementById('next-player-roll-button');
  const startNextPlayerButton = document.getElementById('start-next-player-button');
  const startBattleButton = document.getElementById('start-battle-button');

  if (drawButton) drawButton.addEventListener('click', drawCards);
  if (confirmButton) confirmButton.addEventListener('click', startPlayerSetup);
  if (nextButton) nextButton.addEventListener('click', advancePlayerSetup);
  if (backButton) backButton.addEventListener('click', showPackScreen);
  if (resetButton) resetButton.addEventListener('click', resetSelection);
  if (resetRollsButton) resetRollsButton.addEventListener('click', resetRolls);
  if (nextPlayerRollButton) nextPlayerRollButton.addEventListener('click', showNextPlayerTurn);
  if (startNextPlayerButton) startNextPlayerButton.addEventListener('click', startNextPlayerRolls);
  if (startBattleButton) startBattleButton.addEventListener('click', startBattle);

  bindBattleEvents();
  renderPlayerOptions();
  updateRollButtonLabel('Roll first card');
  updateTurnTransitionButtonState();
  updateStartBattleButtonState();
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains('packs')) {
        const packStore = database.createObjectStore('packs', { keyPath: 'id' });
        packStore.createIndex('name', 'name', { unique: true });
      }

      if (!database.objectStoreNames.contains('cards')) {
        const cardStore = database.createObjectStore('cards', { keyPath: 'id' });
        cardStore.createIndex('packId', 'packId', { unique: false });
      }

      if (!database.objectStoreNames.contains('meta')) {
        database.createObjectStore('meta', { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      db = request.result;
      resolve();
    };

    request.onerror = () => reject(request.error);
  });
}

function seedDefaultData() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['packs', 'cards', 'meta'], 'readwrite');
    const packStore = transaction.objectStore('packs');
    const cardStore = transaction.objectStore('cards');
    const metaStore = transaction.objectStore('meta');

    const packRequest = packStore.getAll();
    packRequest.onsuccess = () => {
      const defaultPacks = [
        { id: 'pack-apex-predators', name: 'Apex Predators', color: '#ff6b6b' },
        { id: 'pack-fright', name: 'Fright', color: '#4ecdc4' },
        { id: 'pack-fear', name: 'Fear', color: '#ffe66d' },
        { id: 'pack-more-teeth', name: 'More Teeth', color: '#ff8c42' },
        { id: 'pack-mightiest-titans', name: 'Mightiest Titans', color: '#6a5acd' },
        { id: 'pack-strike-team', name: 'Strike Team', color: '#6bcf7f' },
        { id: 'pack-tiny-terrors', name: 'Tiny Terrors', color: '#ff9f1c' },
        { id: 'pack-solid-gold', name: 'Solid Gold', color: '#ffd166' },
        { id: 'pack-defensive-power', name: 'Defensive Power', color: '#8ecae6' },
        { id: 'pack-power-herbivore', name: 'Power Herbivore', color: '#06d6a0' },
        { id: 'pack-fan-favourites', name: 'Fan Favourites', color: '#c77dff' },
      ];

      const defaultCards = [
        { id: 'card-apex-giganotosaurus', name: 'Giganotosaurus', packId: 'pack-apex-predators', rarity: 'rare', ferocity: 950, health: 6650, attack: 1797, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-apex-albertosaurus', name: 'Albertosaurus', packId: 'pack-apex-predators', rarity: 'rare', ferocity: 692, health: 5190, attack: 1600, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-apex-acrocanthosaurus', name: 'Acrocanthosaurus', packId: 'pack-apex-predators', rarity: 'rare', ferocity: 302, health: 2510, attack: 907, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-apex-spinosaurus', name: 'Spinosaurus', packId: 'pack-apex-predators', rarity: 'epic', ferocity: 158, health: 1580, attack: 697, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-fright-yutyrannus', name: 'Yutyrannus', packId: 'pack-fright', rarity: 'rare', ferocity: 732, health: 5124, attack: 1386, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-fright-amargasaurus', name: 'Amargasaurus', packId: 'pack-fright', rarity: 'common', ferocity: 981, health: 7030, attack: 1332, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-fright-pterodactylus', name: 'Pterodactylus', packId: 'pack-fright', rarity: 'uncommon', ferocity: 390, health: 3250, attack: 1176, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-fright-ceratosaurus', name: 'Ceratosaurus', packId: 'pack-fright', rarity: 'common', ferocity: 49, health: 484, attack: 214, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-fear-indominus-rex', name: 'Indominus Rex', packId: 'pack-fear', rarity: 'epic', ferocity: 1250, health: 8750, attack: 2364, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-fear-pachyrhinosaurus', name: 'Pachyrhinosaurus', packId: 'pack-fear', rarity: 'uncommon', ferocity: 953, health: 7192, attack: 1587, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-fear-carcharodontosaurus', name: 'Carcharodontosaurus', packId: 'pack-fear', rarity: 'rare', ferocity: 44, health: 440, attack: 197, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-fear-dilophosaurus', name: 'Dilophosaurus', packId: 'pack-fear', rarity: 'common', ferocity: 22, health: 216, attack: 96, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-more-teeth-tyrannosaurus', name: 'Tyrannosaurus', packId: 'pack-more-teeth', rarity: 'epic', ferocity: 1200, health: 8400, attack: 2268, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-more-teeth-utahraptor', name: 'Utahraptor', packId: 'pack-more-teeth', rarity: 'rare', ferocity: 990, health: 6930, attack: 1873, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-more-teeth-allosaurus', name: 'Allosaurus', packId: 'pack-more-teeth', rarity: 'common', ferocity: 296, health: 2465, attack: 890, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-more-teeth-baryonyx', name: 'Baryonyx', packId: 'pack-more-teeth', rarity: 'uncommon', ferocity: 52, health: 520, attack: 231, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-mightiest-titans-edmontosaurus', name: 'Edmontosaurus', packId: 'pack-mightiest-titans', rarity: 'rare', ferocity: 689, health: 5200, attack: 1146, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-mightiest-titans-dreadnoughtus', name: 'Dreadnoughtus', packId: 'pack-mightiest-titans', rarity: 'rare', ferocity: 1299, health: 9310, attack: 1751, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-mightiest-titans-camarasaurus', name: 'Camarasaurus', packId: 'pack-mightiest-titans', rarity: 'common', ferocity: 398, health: 3250, attack: 873, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-mightiest-titans-brachiosaurus', name: 'Brachiosaurus', packId: 'pack-mightiest-titans', rarity: 'rare', ferocity: 138, health: 1300, attack: 449, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-strike-team-shunosaurus', name: 'Shunosaurus', packId: 'pack-strike-team', rarity: 'common', ferocity: 822, health: 5890, attack: 1108, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-strike-team-carnotaurus', name: 'Carnotaurus', packId: 'pack-strike-team', rarity: 'rare', ferocity: 800, health: 5600, attack: 1512, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-strike-team-corythosaurus', name: 'Corythosaurus', packId: 'pack-strike-team', rarity: 'uncommon', ferocity: 419, health: 3426, attack: 933, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-strike-team-ankylosaurus', name: 'Ankylosaurus', packId: 'pack-strike-team', rarity: 'rare', ferocity: 133, health: 1250, attack: 432, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-tiny-terrors-tapejara', name: 'Tapejara', packId: 'pack-tiny-terrors', rarity: 'common', ferocity: 665, health: 4655, attack: 1260, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-tiny-terrors-troodon', name: 'Troodon', packId: 'pack-tiny-terrors', rarity: 'uncommon', ferocity: 330, health: 2750, attack: 1035, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-tiny-terrors-compsognathus', name: 'Compsognathus', packId: 'pack-tiny-terrors', rarity: 'common', ferocity: 144, health: 1432, attack: 634, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-tiny-terrors-velociraptor', name: 'Velociraptor', packId: 'pack-tiny-terrors', rarity: 'rare', ferocity: 36, health: 352, attack: 177, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-solid-gold-iguanadon', name: 'Iguanadon', packId: 'pack-solid-gold', rarity: 'common', ferocity: 504, health: 3800, attack: 840, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-solid-gold-suchomimus', name: 'Suchomimus', packId: 'pack-solid-gold', rarity: 'rare', ferocity: 575, health: 4025, attack: 1087, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-solid-gold-ouranosaurus', name: 'Ouranosaurus', packId: 'pack-solid-gold', rarity: 'uncommon', ferocity: 607, health: 4576, attack: 1012, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-solid-gold-rajasaurus', name: 'Rajasaurus', packId: 'pack-solid-gold', rarity: 'rare', ferocity: 780, health: 5460, attack: 1474, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-defensive-power-tuojiangosaurus', name: 'Tuojiangosaurus', packId: 'pack-defensive-power', rarity: 'common', ferocity: 678, health: 4855, attack: 915, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-defensive-power-euplocephaulus', name: 'Euplocephaulus', packId: 'pack-defensive-power', rarity: 'uncommon', ferocity: 1268, health: 9215, attack: 1734, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-defensive-power-torosaurus', name: 'Torosaurus', packId: 'pack-defensive-power', rarity: 'rare', ferocity: 318, health: 2600, attack: 697, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-defensive-power-pachycephalosaurus', name: 'Pachycephalosaurus', packId: 'pack-defensive-power', rarity: 'rare', ferocity: 66, health: 620, attack: 214, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-power-herbivore-dryosaurus', name: 'Dryosaurus', packId: 'pack-power-herbivore', rarity: 'common', ferocity: 1024, health: 7728, attack: 1705, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-power-herbivore-nasutoceratops', name: 'Nasutoceratops', packId: 'pack-power-herbivore', rarity: 'rare', ferocity: 1160, health: 8313, attack: 1562, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-power-herbivore-gallimimus', name: 'Gallimimus', packId: 'pack-power-herbivore', rarity: 'uncommon', ferocity: 387, health: 3159, attack: 848, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-power-herbivore-parasaurolophus', name: 'Parasaurolophus', packId: 'pack-power-herbivore', rarity: 'rare', ferocity: 154, health: 1450, attack: 499, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-fan-favourites-stegosaurus', name: 'Stegosaurus', packId: 'pack-fan-favourites', rarity: 'rare', ferocity: 1102, health: 7895, attack: 1486, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
        { id: 'card-fan-favourites-brontosaurus', name: 'Brontosaurus', packId: 'pack-fan-favourites', rarity: 'epic', ferocity: 878, health: 6289, attack: 1184, resistance: 'swipe', neutral: 'charge', weakness: 'bite' },
        { id: 'card-fan-favourites-pteranodon', name: 'Pteranodon', packId: 'pack-fan-favourites', rarity: 'uncommon', ferocity: 324, health: 2700, attack: 978, resistance: 'charge', neutral: 'bite', weakness: 'swipe' },
        { id: 'card-fan-favourites-triceratops', name: 'Triceratops', packId: 'pack-fan-favourites', rarity: 'epic', ferocity: 11, health: 100, attack: 37, resistance: 'bite', neutral: 'swipe', weakness: 'charge' },
      ];

      packStore.clear();
      cardStore.clear();
      defaultPacks.forEach((pack) => packStore.add(pack));
      defaultCards.forEach((card) => cardStore.add(card));

      metaStore.put({ key: 'seeded', value: true });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };

    packRequest.onerror = () => reject(packRequest.error);
  });
}

function loadData() {
  return Promise.all([getAll('packs'), getAll('cards')]).then(([packData, cardData]) => {
    packs = packData;
    cards = cardData;
  });
}

function getAll(storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function renderPlayerOptions() {
  const container = document.getElementById('player-count-selector');
  const pill = document.getElementById('player-count-pill');
  container.innerHTML = '';

  [2, 3, 4].forEach((count) => {
    const button = document.createElement('button');
    button.className = `player-option ${playerCount === count ? 'active-player' : ''}`;
    button.textContent = `${count} players`;
    button.addEventListener('click', () => {
      playerCount = count;
      pill.textContent = `${count} players`;
      renderPlayerOptions();
    });
    container.appendChild(button);
  });
}

function renderPacks() {
  const container = document.getElementById('pack-list');
  const selectionCount = document.getElementById('selection-count');

  container.innerHTML = '';
  packs.forEach((pack) => {
    const button = document.createElement('button');
    button.className = `pack-card ${selectedPackIds.includes(pack.id) ? 'selected' : ''}`;
    button.dataset.packId = pack.id;

    button.innerHTML = `
      <div>
        <div class="pack-name">${pack.name}</div>
        <div class="subtitle">Tap to include in the draw</div>
      </div>
      <span class="pack-dot" style="background:${pack.color || '#ffcc00'}"></span>
    `;

    button.addEventListener('click', () => togglePackSelection(pack.id));
    container.appendChild(button);
  });

  selectionCount.textContent = `${selectedPackIds.length} / 4 selected`;
  updateRollButtonLabel(selectedPackIds.length === 4 ? 'Roll first card' : 'Select 4 packs');
}

function togglePackSelection(packId) {
  if (selectedPackIds.includes(packId)) {
    selectedPackIds = selectedPackIds.filter((id) => id !== packId);
  } else if (selectedPackIds.length >= 4) {
    setStatus('You can only choose 4 packs.');
    return;
  } else {
    selectedPackIds.push(packId);
  }

  renderPacks();
}

function resetSelection() {
  selectedPackIds = [];
  manualRollResults = [];
  currentRollIndex = 0;
  isRolling = false;
  renderResults([]);
  renderPacks();
  setStatus('Selection cleared.');
}

function startPlayerSetup() {
  playerSelections = [];
  currentPlayerIndex = 0;
  selectedPackIds = [];
  renderPacks();
  document.getElementById('player-screen').classList.remove('active-screen');
  document.getElementById('pack-screen').classList.add('active-screen');
  updateActivePlayerBanner('Player 1 is selecting packs');
  setStatus(`Player 1, pick 4 packs.`);
}

function advancePlayerSetup() {
  if (selectedPackIds.length !== 4) {
    setStatus('Please select exactly 4 packs before continuing.');
    return;
  }

  playerSelections.push([...selectedPackIds]);
  selectedPackIds = [];
  currentPlayerIndex += 1;

  if (currentPlayerIndex < playerCount) {
    renderPacks();
    updateActivePlayerBanner(`Player ${currentPlayerIndex + 1} is selecting packs`);
    setStatus(`Player ${currentPlayerIndex + 1}, pick 4 packs.`);
  } else {
    showRollScreen();
  }
}

function resetRolls() {
  manualRollResults = [];
  currentRollIndex = 0;
  isRolling = false;
  usedCardIds = [];
  renderResults([]);
  updateRollButtonLabel('Roll first card');
  updateStartBattleButtonState();
  setStatus('Rolls reset.');
}

function showPackScreen() {
  document.getElementById('player-screen').classList.remove('active-screen');
  document.getElementById('pack-screen').classList.add('active-screen');
  const activePlayer = currentPlayerIndex + 1;
  updateActivePlayerBanner(`Player ${activePlayer} is selecting packs`);
  setStatus('Choose your 4 packs.');
}

function showRollScreen() {
  document.getElementById('pack-screen').classList.remove('active-screen');
  document.getElementById('turn-screen').classList.remove('active-screen');
  document.getElementById('roll-screen').classList.add('active-screen');
  manualRollResults = [];
  currentRollIndex = 0;
  isRolling = false;
  renderResults([]);
  updateActivePlayerBanner('Player 1 is up for their first 4 rolls');
  updateRollButtonLabel('Roll first card');
  updateTurnTransitionButtonState();
  updateStartBattleButtonState();
  setStatus('Roll each player in order.');
}

function showSelectionScreen() {
  document.getElementById('roll-screen').classList.remove('active-screen');
  document.getElementById('pack-screen').classList.add('active-screen');
  setStatus('Back to pack selection.');
}

function drawCards() {
  if (isRolling) {
    return;
  }

  if (playerSelections.length !== playerCount) {
    setStatus('Please finish all player pack selections first.');
    return;
  }

  const playerIndex = Math.floor(currentRollIndex / 4);
  const currentPlayerNumber = playerIndex + 1;
  const currentPlayerName = `Player ${currentPlayerNumber}`;
  const currentPackSlot = (currentRollIndex % 4) + 1;
  const currentPlayerPacks = playerSelections[playerIndex] || [];
  const currentPackId = currentPlayerPacks[currentPackSlot - 1] || null;

  if (!currentPackId) {
    setStatus('All player packs are complete.');
    return;
  }

  const pack = packs.find((item) => item.id === currentPackId);
  const packCards = cards.filter((card) => card.packId === currentPackId);
  const availableCards = packCards.filter((card) => !usedCardIds.includes(card.id));
  const roll = Math.floor(Math.random() * 6) + 1;
  const tier = tierFromRoll(roll);
  const matchingTierCards = availableCards.filter((card) => card.rarity === tier);
  const fallbackCards = matchingTierCards.length > 0 ? matchingTierCards : availableCards;
  const chosenCard = fallbackCards[Math.floor(Math.random() * fallbackCards.length)] || packCards[Math.floor(Math.random() * packCards.length)] || {
    name: `${pack?.name || 'Pack'} card`,
    rarity: tier,
  };

  isRolling = true;
  updateRollButtonLabel(`Rolling ${currentRollIndex + 1}...`);
  renderResults(manualRollResults, {
    playerName: currentPlayerName,
    packName: pack?.name || 'Unknown pack',
    step: currentRollIndex + 1,
    packSlot: currentPackSlot,
  });
  updateActivePlayerBanner(`${currentPlayerName} is picking from ${pack?.name || 'Unknown pack'}`);
  setStatus(`${currentPlayerName} is picking from ${pack?.name || 'Unknown pack'}.`);

  window.setTimeout(() => {
    if (chosenCard?.id) {
      usedCardIds.push(chosenCard.id);
    }

    manualRollResults.push({
      playerIndex,
      playerName: currentPlayerName,
      packName: pack?.name || 'Unknown pack',
      roll,
      tier,
      cardId: chosenCard.id || null,
      cardName: chosenCard.name,
      cardRarity: chosenCard.rarity || tier,
      color: pack?.color || '#ffcc00',
      packSlot: currentPackSlot,
    });

    currentRollIndex += 1;
    isRolling = false;

    renderResults(manualRollResults);

    if (currentRollIndex >= playerSelections.length * 4) {
      updateRollButtonLabel('Roll again');
      updateActivePlayerBanner('All players have finished their 4 rolls');
      updateTurnTransitionButtonState();
      updateStartBattleButtonState();
      setStatus('All player cards rolled. Ready to battle!');
    } else {
      const nextPlayerIndex = Math.floor(currentRollIndex / 4);
      const nextPlayerNumber = nextPlayerIndex + 1;
      const nextPlayerName = `Player ${nextPlayerNumber}`;
      const nextPackSlot = (currentRollIndex % 4) + 1;
      updateRollButtonLabel(`Roll ${currentRollIndex + 1}`);
      updateActivePlayerBanner(`${nextPlayerName} is up for roll ${nextPackSlot}`);
      updateTurnTransitionButtonState();
      setStatus(`${nextPlayerName} is up for roll ${nextPackSlot}.`);
    }
  }, 1300);
}

function tierFromRoll(roll) {
  if (roll <= 2) return 'common';
  if (roll <= 4) return 'uncommon';
  if (roll <= 5) return 'rare';
  return 'epic';
}

function renderResults(results, rollingState = null) {
  const container = document.getElementById('results');

  if (!results.length && !rollingState) {
    container.innerHTML = '<p class="empty-state">Choose four packs and roll to start.</p>';
    return;
  }

  const completedMarkup = results
    .map((result) => `
      <article class="result-card">
        <div class="result-top">
          <div>
            <div class="result-name">${result.packName}</div>
            <div class="result-player">${result.playerName || 'Player 1'}</div>
          </div>
          <span class="result-badge">Roll ${result.roll}</span>
        </div>
        <div class="result-name">${result.cardName}</div>
        <div class="result-meta">${result.playerName || 'Player 1'} · Tier: ${result.tier} · Card rarity: ${result.cardRarity}</div>
      </article>
    `)
    .join('');

  const rollingMarkup = rollingState
    ? `
      <article class="result-card rolling-card">
        <div class="rolling-heading">Now rolling for ${rollingState.playerName}</div>
        <div class="rolling-pack">${rollingState.packName}</div>
        <div class="rolling-subtext">Pack slot ${rollingState.packSlot}</div>
        <div class="rolling-dice">🎲</div>
        <div class="result-meta">The card is being revealed for ${rollingState.playerName}.</div>
      </article>
    `
    : '';

  container.innerHTML = completedMarkup + rollingMarkup;
}

function updateRollButtonLabel(label) {
  const button = document.getElementById('draw-button');
  button.textContent = label;
}

function updateTurnTransitionButtonState() {
  const button = document.getElementById('next-player-roll-button');
  if (!button) {
    return;
  }

  const shouldShow = currentRollIndex > 0 && currentRollIndex % 4 === 0 && currentRollIndex < playerSelections.length * 4;
  button.style.display = shouldShow ? 'inline-flex' : 'none';
}

function updateStartBattleButtonState() {
  const button = document.getElementById('start-battle-button');
  if (!button) {
    return;
  }

  const shouldShow = playerSelections.length > 0 && currentRollIndex >= playerSelections.length * 4;
  button.style.display = shouldShow ? 'inline-flex' : 'none';
}

function showNextPlayerTurn() {
  const nextPlayerNumber = Math.floor(currentRollIndex / 4) + 1;
  const nextPlayerName = `Player ${nextPlayerNumber}`;

  if (currentRollIndex >= playerSelections.length * 4 || nextPlayerNumber > playerCount) {
    setStatus('All players have finished their rolls.');
    return;
  }

  document.getElementById('roll-screen').classList.remove('active-screen');
  document.getElementById('turn-screen').classList.add('active-screen');
  document.getElementById('turn-player-label').textContent = `${nextPlayerName} is up`;
  document.getElementById('start-next-player-button').textContent = `Start ${nextPlayerName}'s rolls`;
  updateActivePlayerBanner(`${nextPlayerName} is ready to roll`);
  setStatus(`${nextPlayerName}, get ready for your next 4 rolls.`);
}

function startNextPlayerRolls() {
  const nextPlayerNumber = Math.floor(currentRollIndex / 4) + 1;
  const nextPlayerName = `Player ${nextPlayerNumber}`;

  if (currentRollIndex >= playerSelections.length * 4 || nextPlayerNumber > playerCount) {
    setStatus('All players have finished their rolls.');
    return;
  }

  document.getElementById('turn-screen').classList.remove('active-screen');
  document.getElementById('roll-screen').classList.add('active-screen');
  const nextPackSlot = (currentRollIndex % 4) + 1;
  updateRollButtonLabel(`Roll ${currentRollIndex + 1}`);
  updateActivePlayerBanner(`${nextPlayerName} is up for roll ${nextPackSlot}`);
  updateTurnTransitionButtonState();
  setStatus(`${nextPlayerName} is up for roll ${nextPackSlot}.`);
}

function updateActivePlayerBanner(message) {
  const banner = document.getElementById('active-player-banner');
  if (banner) {
    banner.textContent = message;
  }
}

function setStatus(message) {
  const statusEl = document.getElementById('import-status');
  if (statusEl) {
    statusEl.textContent = message;
  }
}

async function handleImport(event) {
  const [file] = event.target.files || [];
  if (!file) return;

  const text = await file.text();
  let payload;

  try {
    if (file.name.toLowerCase().endsWith('.json')) {
      payload = JSON.parse(text);
    } else {
      payload = parseCsv(text);
    }
  } catch (error) {
    setStatus(`Import failed: ${error.message}`);
    return;
  }

  const packsToSave = normalizePacks(payload);
  const cardsToSave = normalizeCards(payload);

  if (packsToSave.length === 0 && cardsToSave.length === 0) {
    setStatus('No data could be read from that file.');
    return;
  }

  const transaction = db.transaction(['packs', 'cards'], 'readwrite');
  const packStore = transaction.objectStore('packs');
  const cardStore = transaction.objectStore('cards');

  packStore.clear();
  cardStore.clear();

  packsToSave.forEach((pack) => packStore.add(pack));
  cardsToSave.forEach((card) => cardStore.add(card));

  transaction.oncomplete = async () => {
    await loadData();
    renderPacks();
    renderResults([]);
    setStatus(`Imported ${packsToSave.length} packs and ${cardsToSave.length} cards.`);
  };

  transaction.onerror = () => setStatus('Import failed while writing to the database.');
}

function normalizePacks(payload) {
  if (Array.isArray(payload)) {
    return payload.map((item, index) => ({
      id: item.id || `pack-${index + 1}`,
      name: item.name || item.pack || `Pack ${index + 1}`,
      color: item.color || '#ffcc00',
    }));
  }

  if (payload?.packs && Array.isArray(payload.packs)) {
    return payload.packs.map((item, index) => ({
      id: item.id || `pack-${index + 1}`,
      name: item.name || item.pack || `Pack ${index + 1}`,
      color: item.color || '#ffcc00',
    }));
  }

  return [];
}

const DEFAULT_CARD_COMBAT_STATS = { ferocity: 0, health: 1000, attack: 300, resistance: 'bite', neutral: 'swipe', weakness: 'charge' };

function withCombatDefaults(card) {
  return {
    ferocity: card.ferocity ?? DEFAULT_CARD_COMBAT_STATS.ferocity,
    health: card.health ?? DEFAULT_CARD_COMBAT_STATS.health,
    attack: card.attack ?? DEFAULT_CARD_COMBAT_STATS.attack,
    resistance: card.resistance || DEFAULT_CARD_COMBAT_STATS.resistance,
    neutral: card.neutral || DEFAULT_CARD_COMBAT_STATS.neutral,
    weakness: card.weakness || DEFAULT_CARD_COMBAT_STATS.weakness,
  };
}

function normalizeCards(payload) {
  if (payload?.cards && Array.isArray(payload.cards)) {
    return payload.cards.map((card, index) => ({
      id: card.id || `card-${index + 1}`,
      name: card.name || card.card || card.title || `Card ${index + 1}`,
      packId: resolvePackId(card.pack, payload.packs || []),
      rarity: card.rarity || 'common',
      ...withCombatDefaults(card),
    }));
  }

  if (Array.isArray(payload)) {
    return payload.flatMap((item, index) => {
      const cardsForPack = Array.isArray(item.cards) ? item.cards : [];
      return cardsForPack.map((cardName, cardIndex) => ({
        id: `${item.id || `pack-${index + 1}`}-${cardIndex + 1}`,
        name: cardName,
        packId: item.id || `pack-${index + 1}`,
        rarity: 'common',
        ...withCombatDefaults({}),
      }));
    });
  }

  return [];
}

function resolvePackId(packName, packs) {
  if (!packName) return '';
  const pack = packs.find((item) => (item.name || item.pack) === packName);
  return pack?.id || packName;
}

function parseCsv(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(',').map((value) => value.trim()));

  const [header, ...dataRows] = rows;
  const packIndex = header.findIndex((value) => /pack/i.test(value));
  const cardIndex = header.findIndex((value) => /card|title|name/i.test(value));

  if (packIndex === -1 || cardIndex === -1) {
    throw new Error('CSV must include pack and card columns.');
  }

  return {
    packs: dataRows.map((row) => ({ name: row[packIndex] })),
    cards: dataRows.map((row, index) => ({ name: row[cardIndex], pack: row[packIndex], id: `imported-card-${index + 1}` })),
  };
}

function buildRoster(playerIndex) {
  return manualRollResults
    .filter((entry) => entry.playerIndex === playerIndex)
    .map((entry) => {
      const card = cards.find((item) => item.id === entry.cardId) || {};
      const stats = withCombatDefaults(card);
      return {
        cardId: entry.cardId,
        name: card.name || entry.cardName,
        maxHp: stats.health,
        currentHp: stats.health,
        attack: stats.attack,
        resistance: stats.resistance,
        neutral: stats.neutral,
        weakness: stats.weakness,
        fainted: false,
      };
    });
}

function startBattle() {
  if (playerSelections.length === 0 || currentRollIndex < playerSelections.length * 4) {
    setStatus('Finish rolling for every player before starting the battle.');
    return;
  }

  battle = {
    gauntlet: Array.from({ length: playerCount }, (_, i) => i),
    nextChallengerPointer: 2,
    eliminated: [],
    players: {},
    matchup: null,
    pendingNextMatchup: null,
    turn: null,
    pendingMove: null,
    winner: null,
    log: [],
  };

  for (let i = 0; i < playerCount; i += 1) {
    battle.players[i] = {
      dinos: buildRoster(i),
      activeIndex: null,
      specialsUsed: 0,
      blocksUsed: 0,
    };
  }

  document.getElementById('roll-screen').classList.remove('active-screen');
  document.getElementById('battle-screen').classList.add('active-screen');

  if (playerCount === 1) {
    setStatus('Add another player to start a battle.');
    return;
  }

  startMatchup(battle.gauntlet[0], battle.gauntlet[1]);
}

function startMatchup(aIndex, bIndex) {
  battle.matchup = { a: aIndex, b: bIndex, started: false };
  battle.pendingNextMatchup = null;
  battle.turn = null;
  battle.pendingMove = null;

  [aIndex, bIndex].forEach((playerIndex) => {
    const player = battle.players[playerIndex];
    if (player.activeIndex === null || player.dinos[player.activeIndex]?.fainted) {
      const firstAlive = player.dinos.findIndex((dino) => !dino.fainted);
      player.activeIndex = firstAlive === -1 ? null : firstAlive;
    }
  });

  appendLog(`Player ${aIndex + 1} vs Player ${bIndex + 1} begins.`);
  updateActivePlayerBanner(`Player ${aIndex + 1} vs Player ${bIndex + 1}`);
  setStatus('Pick each side’s active dino, then choose who attacks first.');
  renderBattle();
}

function chooseFirstAttacker(side) {
  if (!battle?.matchup || battle.matchup.started) {
    return;
  }

  battle.matchup.started = true;
  battle.turn = side;
  const playerIndex = side === 'a' ? battle.matchup.a : battle.matchup.b;
  appendLog(`Player ${playerIndex + 1} attacks first.`);
  setStatus(`Player ${playerIndex + 1} is up.`);
  renderBattle();
}

function selectActiveDino(side, dinoIndex) {
  if (!battle?.matchup) {
    return;
  }

  const playerIndex = side === 'a' ? battle.matchup.a : battle.matchup.b;
  const player = battle.players[playerIndex];
  const dino = player.dinos[dinoIndex];
  if (!dino || dino.fainted) {
    return;
  }

  if (battle.matchup.started && battle.turn !== side) {
    return;
  }

  const isMidFightSwitch = battle.matchup.started && player.activeIndex !== null;
  player.activeIndex = dinoIndex;

  if (isMidFightSwitch) {
    appendLog(`Player ${playerIndex + 1} switches in ${dino.name} (forfeits their attack).`);
    endTurn();
  } else {
    renderBattle();
  }
}

function chooseMove(move) {
  if (!battle?.matchup?.started || battle.pendingMove) {
    return;
  }

  const side = battle.turn;
  const playerIndex = side === 'a' ? battle.matchup.a : battle.matchup.b;
  const player = battle.players[playerIndex];

  if (player.activeIndex === null) {
    setStatus(`Player ${playerIndex + 1} must choose a replacement dino first.`);
    return;
  }

  if (move === 'special' && player.specialsUsed >= MAX_SPECIALS) {
    return;
  }

  const attackerDino = player.dinos[player.activeIndex];
  battle.pendingMove = { move, side, playerIndex };

  if (move === 'special') {
    player.specialsUsed += 1;
  }

  appendLog(`Player ${playerIndex + 1}'s ${attackerDino.name} uses ${capitalize(move)}.`);
  renderBattle();
}

function resolveDefense(blocked) {
  if (!battle?.pendingMove) {
    return;
  }

  const { move, side, playerIndex: attackerPlayerIndex } = battle.pendingMove;
  const defenderSide = side === 'a' ? 'b' : 'a';
  const defenderPlayerIndex = defenderSide === 'a' ? battle.matchup.a : battle.matchup.b;
  const attacker = battle.players[attackerPlayerIndex];
  const defender = battle.players[defenderPlayerIndex];

  if (blocked && defender.blocksUsed >= MAX_BLOCKS) {
    return;
  }

  const attackerDino = attacker.dinos[attacker.activeIndex];
  const defenderDino = defender.dinos[defender.activeIndex];
  let damage = 0;

  const effectiveness = effectivenessLabel(move, defenderDino);

  if (blocked) {
    defender.blocksUsed += 1;
    appendLog(`Player ${defenderPlayerIndex + 1} blocks the ${capitalize(move)} (${effectiveness}) with ${defenderDino.name} — no damage taken.`);
  } else if (move === 'special') {
    damage = Math.round(attackerDino.attack * SPECIAL_MULTIPLIER);
  } else {
    damage = Math.round(attackerDino.attack * typeMultiplier(move, defenderDino));
  }

  if (damage > 0) {
    defenderDino.currentHp = Math.max(0, defenderDino.currentHp - damage);
    appendLog(`${defenderDino.name} takes ${damage} ${effectiveness} damage from ${capitalize(move)} (${defenderDino.currentHp}/${defenderDino.maxHp} HP left).`);
  }

  battle.pendingMove = null;

  let matchupEnded = false;
  if (defenderDino.currentHp <= 0) {
    matchupEnded = faintActiveDino(defenderSide);
  }

  if (!matchupEnded) {
    battle.turn = defenderSide;
  }

  renderBattle();
}

function typeMultiplier(move, defenderDino) {
  if (defenderDino.weakness === move) return WEAKNESS_MULTIPLIER;
  if (defenderDino.resistance === move) return RESISTANCE_MULTIPLIER;
  return NEUTRAL_MULTIPLIER;
}

function effectivenessLabel(move, defenderDino) {
  if (move === 'special') return 'Special';
  if (defenderDino.weakness === move) return 'Weakness';
  if (defenderDino.resistance === move) return 'Resistance';
  return 'Neutral';
}

function faintActiveDino(side) {
  const playerIndex = side === 'a' ? battle.matchup.a : battle.matchup.b;
  const player = battle.players[playerIndex];
  const dino = player.dinos[player.activeIndex];
  dino.fainted = true;
  dino.currentHp = 0;
  player.activeIndex = null;
  appendLog(`${dino.name} (Player ${playerIndex + 1}) has fainted!`);

  const hasSurvivors = player.dinos.some((item) => !item.fainted);
  if (!hasSurvivors) {
    const winnerPlayerIndex = side === 'a' ? battle.matchup.b : battle.matchup.a;
    resolveMatchupWinner(winnerPlayerIndex, playerIndex);
    return true;
  }

  return false;
}

function resolveMatchupWinner(winnerPlayerIndex, loserPlayerIndex) {
  battle.eliminated.push(loserPlayerIndex);
  appendLog(`Player ${winnerPlayerIndex + 1} wins the matchup! Player ${loserPlayerIndex + 1} is eliminated.`);
  battle.matchup = null;
  battle.turn = null;

  if (battle.nextChallengerPointer < battle.gauntlet.length) {
    const challenger = battle.gauntlet[battle.nextChallengerPointer];
    battle.nextChallengerPointer += 1;
    battle.pendingNextMatchup = { winner: winnerPlayerIndex, challenger };
    setStatus(`Player ${winnerPlayerIndex + 1} advances to face Player ${challenger + 1}.`);
  } else {
    battle.winner = winnerPlayerIndex;
    appendLog(`Player ${winnerPlayerIndex + 1} wins the whole battle!`);
    setStatus(`Player ${winnerPlayerIndex + 1} wins the whole battle!`);
  }
}

function advanceGauntlet() {
  if (!battle?.pendingNextMatchup) {
    return;
  }

  const { winner, challenger } = battle.pendingNextMatchup;
  battle.pendingNextMatchup = null;
  startMatchup(winner, challenger);
}

function endTurn() {
  battle.turn = battle.turn === 'a' ? 'b' : 'a';
  renderBattle();
}

function appendLog(message) {
  battle.log.unshift({ id: `${Date.now()}-${Math.random()}`, message });
  battle.log = battle.log.slice(0, 40);
}

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function resetBattle() {
  battle = null;
  document.getElementById('battle-screen').classList.remove('active-screen');
  document.getElementById('roll-screen').classList.add('active-screen');
  setStatus('Left the battle. Roll again or start a new battle when ready.');
}

function bindBattleEvents() {
  const screen = document.getElementById('battle-screen');
  if (!screen) {
    return;
  }

  screen.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) {
      return;
    }

    const { action, side, index, move } = target.dataset;

    if (action === 'select-dino') selectActiveDino(side, Number(index));
    else if (action === 'choose-first') chooseFirstAttacker(side);
    else if (action === 'move') chooseMove(move);
    else if (action === 'block') resolveDefense(true);
    else if (action === 'no-block') resolveDefense(false);
    else if (action === 'advance-gauntlet') advanceGauntlet();
    else if (action === 'reset-battle') resetBattle();
  });
}

function renderDinoTile(side, dino, dinoIndex, isActive, isSelectable) {
  const hpPercent = Math.max(0, Math.round((dino.currentHp / dino.maxHp) * 100));
  const classes = ['battle-card'];
  if (dino.fainted) classes.push('fainted');
  if (isActive) classes.push('active-dino');
  if (!dino.fainted && !isSelectable) classes.push('not-turn');

  return `
    <button class="${classes.join(' ')}" type="button" data-action="select-dino" data-side="${side}" data-index="${dinoIndex}" aria-disabled="${dino.fainted || !isSelectable}">
      ${isActive && !dino.fainted ? '<div class="active-dino-badge">Active</div>' : ''}
      <div class="battle-card-name">${dino.name}</div>
      <div class="hp-bar"><div class="hp-fill" style="width:${hpPercent}%"></div></div>
      <div class="battle-card-meta">${dino.fainted ? 'Fainted' : `${dino.currentHp} / ${dino.maxHp} HP`}</div>
    </button>
  `;
}

function renderBattle() {
  const vsBadge = document.getElementById('battle-vs-badge');
  const grid = document.getElementById('battle-grid');
  const controls = document.getElementById('battle-controls');
  const queue = document.getElementById('battle-queue');
  const log = document.getElementById('battle-log');

  if (!grid || !controls || !queue || !log) {
    return;
  }

  if (!battle) {
    return;
  }

  if (battle.winner !== null) {
    vsBadge.textContent = `Player ${battle.winner + 1} wins!`;
    grid.innerHTML = '';
    controls.innerHTML = `
      <div class="battle-champion">🏆 Player ${battle.winner + 1} wins the whole battle!</div>
      <button class="primary-btn" type="button" data-action="reset-battle">Back to results</button>
    `;
    queue.innerHTML = '';
    log.innerHTML = renderLog();
    return;
  }

  if (!battle.matchup && battle.pendingNextMatchup) {
    const { winner, challenger } = battle.pendingNextMatchup;
    vsBadge.textContent = `Player ${winner + 1} vs Player ${challenger + 1} — up next`;
    grid.innerHTML = '';
    controls.innerHTML = `
      <p class="battle-hint">Player ${winner + 1} advances with their surviving dinos to face Player ${challenger + 1}.</p>
      <button class="primary-btn" type="button" data-action="advance-gauntlet">Start next matchup</button>
    `;
    queue.innerHTML = renderQueue();
    log.innerHTML = renderLog();
    return;
  }

  const { a, b, started } = battle.matchup;
  const playerA = battle.players[a];
  const playerB = battle.players[b];

  vsBadge.textContent = `Player ${a + 1} vs Player ${b + 1}`;

  grid.innerHTML = `
    <div class="battle-side">
      <div class="battle-side-label">Player ${a + 1}</div>
      ${playerA.dinos.map((dino, index) => renderDinoTile('a', dino, index, playerA.activeIndex === index, !started || battle.turn === 'a')).join('')}
    </div>
    <div class="battle-side">
      <div class="battle-side-label">Player ${b + 1}</div>
      ${playerB.dinos.map((dino, index) => renderDinoTile('b', dino, index, playerB.activeIndex === index, !started || battle.turn === 'b')).join('')}
    </div>
  `;

  controls.innerHTML = renderControls(a, b, playerA, playerB);
  queue.innerHTML = renderQueue();
  log.innerHTML = renderLog();
}

function renderControls(a, b, playerA, playerB) {
  if (!battle.matchup.started) {
    return `
      <p class="battle-hint">Choose an active dino for each side above, then pick who attacks first.</p>
      <div class="move-row">
        <button class="secondary-btn" type="button" data-action="choose-first" data-side="a">Player ${a + 1} attacks first</button>
        <button class="secondary-btn" type="button" data-action="choose-first" data-side="b">Player ${b + 1} attacks first</button>
      </div>
    `;
  }

  const attackerSide = battle.turn;
  const defenderSide = attackerSide === 'a' ? 'b' : 'a';
  const attackerPlayerIndex = attackerSide === 'a' ? a : b;
  const defenderPlayerIndex = defenderSide === 'a' ? a : b;
  const attacker = battle.players[attackerPlayerIndex];
  const defender = battle.players[defenderPlayerIndex];

  if (attacker.activeIndex === null) {
    return `<p class="battle-hint">Player ${attackerPlayerIndex + 1} must pick a new active dino above before attacking.</p>`;
  }

  if (battle.pendingMove) {
    const blockDisabled = defender.blocksUsed >= MAX_BLOCKS;
    const defenderDino = defender.dinos[defender.activeIndex];
    const effectiveness = effectivenessLabel(battle.pendingMove.move, defenderDino);
    return `
      <p class="battle-hint">Player ${defenderPlayerIndex + 1}, block the incoming ${capitalize(battle.pendingMove.move)}? (${effectiveness} — ${defenderDino.name})</p>
      <div class="move-row">
        <button class="move-button" type="button" data-action="block" ${blockDisabled ? 'disabled' : ''}>Block (${MAX_BLOCKS - defender.blocksUsed} left)</button>
        <button class="primary-btn" type="button" data-action="no-block">Take the hit</button>
      </div>
    `;
  }

  const specialDisabled = attacker.specialsUsed >= MAX_SPECIALS;
  return `
    <p class="battle-hint">Player ${attackerPlayerIndex + 1}'s turn. Choose a move, or switch by tapping another dino above (forfeits this attack).</p>
    <div class="move-row">
      <button class="move-button" type="button" data-action="move" data-move="bite">Bite</button>
      <button class="move-button" type="button" data-action="move" data-move="swipe">Swipe</button>
      <button class="move-button" type="button" data-action="move" data-move="charge">Charge</button>
      <button class="move-button" type="button" data-action="move" data-move="special" ${specialDisabled ? 'disabled' : ''}>Special (${MAX_SPECIALS - attacker.specialsUsed} left)</button>
    </div>
  `;
}

function renderQueue() {
  const waiting = battle.gauntlet
    .map((playerIndex, position) => ({ playerIndex, position }))
    .filter(({ position }) => position >= battle.nextChallengerPointer)
    .filter(({ playerIndex }) => !battle.eliminated.includes(playerIndex));

  const eliminatedChips = battle.eliminated
    .map((playerIndex) => `<span class="chip battle-chip-eliminated">Player ${playerIndex + 1} out</span>`)
    .join('');

  const waitingChips = waiting
    .map(({ playerIndex }) => {
      const living = battle.players[playerIndex].dinos.filter((dino) => !dino.fainted).length;
      return `<span class="chip">Player ${playerIndex + 1} waiting · ${living}/4 dinos</span>`;
    })
    .join('');

  return waitingChips + eliminatedChips;
}

function renderLog() {
  return battle.log
    .map((entry) => `<div class="result-card battle-log-entry">${entry.message}</div>`)
    .join('');
}

window.addEventListener('DOMContentLoaded', init);
