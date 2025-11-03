function initGameScene(finalPlayerSlots) {
    const gameWorld = document.getElementById('game-world');
    gameWorld.innerHTML = ''; // Clear previous characters

    finalPlayerSlots.forEach((slot, index) => {
        if (slot.occupied) {
            const characterData = characters[slot.characterIndex];
            
            let imgSrc;
            if (characterData.genders) {
                imgSrc = characterData.genders[slot.gender || 'male'].img;
            } else {
                imgSrc = characterData.img;
            }
            
            // Use the pre-processed, colorized image from the cache
            const cachedImg = window.characterImageCache[imgSrc]?.[slot.color];

            const charEl = document.createElement('div');
            charEl.className = 'player-character';
            charEl.id = `player-${index}`;
            charEl.style.backgroundImage = `url(${cachedImg || imgSrc})`;

            // Initial positioning
            const startX = 50 + (index - 1.5) * 10;
            const startY = 80; // Start closer to the "camera"
            charEl.style.left = `${startX}%`;
            charEl.style.top = `${startY}%`;
            charEl.dataset.x = startX;
            charEl.dataset.y = startY;

            gameWorld.appendChild(charEl);
        }
    });

    setupMovement();
}

function setupMovement() {
    const gameWorld = document.getElementById('game-world');
    const myCharacterEl = document.getElementById(`player-${mySlotIndex}`);

    if (!myCharacterEl) return;

    gameWorld.addEventListener('click', (e) => {
        const rect = gameWorld.getBoundingClientRect();
        // Calculate click position as a percentage of the game world dimensions
        const targetX = (e.clientX - rect.left) / rect.width * 100;
        const targetY = (e.clientY - rect.top) / rect.height * 100;

        myCharacterEl.style.left = `${targetX}%`;
        myCharacterEl.style.top = `${targetY}%`;

        // Send movement to host (or process if host)
        const moveData = { type: 'player_move', slotIndex: mySlotIndex, x: targetX, y: targetY };
        if (isHost) {
            // Host processes and broadcasts
            broadcastToClients(moveData);
        } else {
            // Client sends to host
            sendToHost(moveData);
        }
    });
}

function updatePlayerPosition(slotIndex, x, y) {
    const characterEl = document.getElementById(`player-${slotIndex}`);
    if (characterEl) {
        characterEl.style.left = `${x}%`;
        characterEl.style.top = `${y}%`;
    }
}