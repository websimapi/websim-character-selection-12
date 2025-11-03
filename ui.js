// UI interaction management
function initializeCharacterSelection() {
    const characterSlots = document.querySelectorAll('.character-slot');

    characterSlots.forEach((slot, index) => {
        // Initial setup
        const slotData = playerSlots[index];
        if (!slotData.occupied) {
            slot.classList.add('empty');
            // ensure skull overlay exists for empty slots on load
            if (!slot.querySelector('.skull-overlay')) {
                const wrap = slot.querySelector('.character-image-wrapper');
                const skull = document.createElement('div');
                skull.className = 'skull-overlay';
                skull.innerHTML = '<img src="/skull.png" alt="Empty Slot">';
                wrap.appendChild(skull);
            }
        }

        // Initial gender setup for archer
        if(slot.dataset.characterIndex === '1') {
            slot.dataset.archerGender = 'male';
            slot.querySelector('.gender-toggle-container').style.visibility = 'visible';
        }

        // Initial color shader application
        applyColorShader(slot);

        // Arrow click listeners for character swapping (only for host or own slot)
        const leftArrow = slot.querySelector('.left-arrow');
        const rightArrow = slot.querySelector('.right-arrow');

        leftArrow.addEventListener('click', () => {
            if (!canControlSlot(index)) return;
            
            let currentIndex = parseInt(slot.dataset.characterIndex, 10);
            currentIndex = (currentIndex - 1 + characters.length) % characters.length;
            
            if (isHost) {
                updateCharacterSlot(slot, characters[currentIndex], 'left');
                playerSlots[index].characterIndex = currentIndex;
                broadcastToClients({ type: 'character_change', slotIndex: index, characterIndex: currentIndex, direction: 'left' });
            } else {
                slot.querySelectorAll('.arrow, .gender-toggle').forEach(el => el.disabled = true);
                sendToHost({ type: 'character_change', slotIndex: index, characterIndex: currentIndex, direction: 'left' });
            }
        });

        rightArrow.addEventListener('click', () => {
            if (!canControlSlot(index)) return;
            
            let currentIndex = parseInt(slot.dataset.characterIndex, 10);
            currentIndex = (currentIndex + 1) % characters.length;
            
            if (isHost) {
                updateCharacterSlot(slot, characters[currentIndex], 'right');
                playerSlots[index].characterIndex = currentIndex;
                broadcastToClients({ type: 'character_change', slotIndex: index, characterIndex: currentIndex, direction: 'right' });
            } else {
                slot.querySelectorAll('.arrow, .gender-toggle').forEach(el => el.disabled = true);
                sendToHost({ type: 'character_change', slotIndex: index, characterIndex: currentIndex, direction: 'right' });
            }
        });

        // Gender toggle listeners
        const genderToggles = slot.querySelectorAll('.gender-toggle');
        genderToggles.forEach(toggle => {
            toggle.addEventListener('click', () => {
                if (!canControlSlot(index)) return;
                
                const newGender = toggle.dataset.gender;
                if (slot.dataset.archerGender === newGender) return; // No change

                if (isHost) {
                    slot.dataset.archerGender = newGender;
                    genderToggles.forEach(t => t.classList.toggle('active', t.dataset.gender === newGender));
                    updateCharacterSlot(slot, characters[parseInt(slot.dataset.characterIndex, 10)], 'fade');
                    playerSlots[index].gender = newGender;
                    broadcastToClients({ type: 'gender_change', slotIndex: index, gender: newGender });
                } else {
                    slot.querySelectorAll('.arrow, .gender-toggle').forEach(el => el.disabled = true);
                    sendToHost({ type: 'gender_change', slotIndex: index, gender: newGender });
                }
            });
        });

        // Desktop: click empty slot to switch into it
        slot.addEventListener('click', () => {
            const finePointer = window.matchMedia('(pointer: fine)').matches;
            if (!finePointer) return;
            if (playerSlots[index]?.occupied) return;
            requestSlotSwitch(index);
        });
    });
    setupMobileSlotPicker();
}

function canControlSlot(slotIndex) {
    if (isHost) return true; // Host can control all slots
    return slotIndex === mySlotIndex; // Client can only control their own slot
}

function updateCharacterSlotsUI() {
    const characterSlots = document.querySelectorAll('.character-slot');
    characterSlots.forEach((slot, index) => {
        const slotData = playerSlots[index];
        const isMySlot = index === mySlotIndex;
        const stats = slot.querySelector('.character-stats');
        let playerIndicator = slot.querySelector('.player-indicator');
        const imageWrapper = slot.querySelector('.character-image-wrapper');

        // Create player indicator if it doesn't exist
        if (!playerIndicator) {
            playerIndicator = document.createElement('div');
            playerIndicator.className = 'player-indicator';
            stats.insertBefore(playerIndicator, stats.firstChild);
        }
        
        // Create waiting text if it doesn't exist
        let waitingText = stats.querySelector('.waiting-for-player');
        if (!waitingText) {
            waitingText = document.createElement('div');
            waitingText.className = 'waiting-for-player';
            waitingText.innerHTML = 'Waiting For Player <span class="ellipsis"></span>';
            stats.appendChild(waitingText);
        }

        if (slotData.occupied) {
            slot.classList.remove('empty');

            // Set player indicator text
            if (isMySlot) {
                playerIndicator.textContent = isHost ? 'You (Host)' : 'You';
            } else {
                 playerIndicator.textContent = `Player ${index + 1}`;
            }

            // Remove skull if present
            const skull = imageWrapper.querySelector('.skull-overlay');
            if (skull) skull.remove();

            // Check if character needs updating
            const currentCharacterIndex = parseInt(slot.dataset.characterIndex, 10);
            const currentGender = slot.dataset.archerGender;
            const needsUpdate = currentCharacterIndex !== slotData.characterIndex || 
                                (characters[slotData.characterIndex].genders && currentGender !== slotData.gender);
            
            if (suppressUIAnimationOnce && needsUpdate) {
                // Just sync state without animation
                const character = characters[slotData.characterIndex];
                const image = slot.querySelector('.character-image');
                let imgSrc = character.img;
                if (character.genders) {
                    slot.dataset.archerGender = slotData.gender;
                    imgSrc = character.genders[slotData.gender].img;
                }
                const cachedSrc = characterImageCache[imgSrc]?.[slotData.color];
                if (cachedSrc) image.src = cachedSrc; else image.src = imgSrc;
                slot.dataset.characterIndex = slotData.characterIndex;
                slot.querySelector('.character-name-text').textContent = character.name;
                slot.querySelector('.strength').textContent = `Strength: ${character.stats.strength}`;
                slot.querySelector('.speed').textContent = `Speed: ${character.stats.speed}`;
                slot.querySelector('.magic').textContent = `Magic: ${character.stats.magic}`;
                slot.querySelector('.armour').textContent = `Armour: ${character.stats.armour}`;
                
                const genderContainer = slot.querySelector('.gender-toggle-container');
                if (character.genders) {
                    genderContainer.style.visibility = 'visible';
                    genderContainer.querySelectorAll('.gender-toggle').forEach(t => t.classList.toggle('active', t.dataset.gender === slotData.gender));
                } else {
                    genderContainer.style.visibility = 'hidden';
                }

            } else if (needsUpdate) {
                // Animate change
                slot.dataset.archerGender = slotData.gender;
                updateCharacterSlot(slot, characters[slotData.characterIndex], 'fade');
            }

        } else { // Slot is empty
            slot.classList.add('empty');
            playerIndicator.textContent = `Player ${index + 1} - Open`;

            // Add skull if not present
            if (!imageWrapper.querySelector('.skull-overlay')) {
                const skull = document.createElement('div');
                skull.className = 'skull-overlay';
                skull.innerHTML = '<img src="/skull.png" alt="Empty Slot">';
                imageWrapper.appendChild(skull);
            }
        }

        // Enable/disable controls
        const controls = slot.querySelectorAll('.arrow, .gender-toggle');
        controls.forEach(el => el.disabled = !canControlSlot(index));
    });

    // Reset one-time flag
    if (suppressUIAnimationOnce) {
        suppressUIAnimationOnce = false;
    }
    
    // Refresh cursor state
    document.dispatchEvent(new CustomEvent('relic-cursor-refresh'));
    renderPlayersStrip();
    updateMobileSlotPicker();
}

function enterGameScene() {
    const charSelection = document.querySelector('.character-selection');
    const gameControls = document.getElementById('game-controls');
    const mobilePicker = document.getElementById('mobile-slot-picker');
    const hostQr = document.getElementById('host-qr-display');
    const gameScene = document.getElementById('game-scene');

    if (charSelection) charSelection.classList.remove('visible');
    if (gameControls) gameControls.classList.add('hidden');
    if (mobilePicker) mobilePicker.classList.add('hidden');
    if (hostQr) hostQr.classList.remove('visible');

    if (gameScene) {
        gameScene.classList.remove('hidden');
        if (typeof initGameScene === 'function') {
            initGameScene(window.playerSlots);
        } else {
            console.error('initGameScene is not defined');
        }
    }
}