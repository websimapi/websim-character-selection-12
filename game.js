// Game constants
const CHUNK_SIZE = 512; // In pixels
const RENDER_DISTANCE = 2; // In chunks from the center
const MOVE_SPEED = 200; // Base pixels per second

// Game state variables
let gameWorld;
let players = [];
let myPlayer = null;
let camera = { x: 0, y: 0 };
let keys = {};
let activeChunks = new Map();
let lastTimestamp = 0;
let moveIndicatorTimeout;

/**
 * Calculates a player's speed multiplier based on their speed stat.
 * Addresses previous prompts to make speed more impactful.
 * A speed of 5 is baseline (1.0x). Each point above 5 adds 4% to the speed.
 * @param {number} speedStat - The character's speed stat.
 * @returns {number} The speed multiplier.
 */
function calculateSpeedModifier(speedStat) {
    const baseSpeed = 5;
    const pointsAboveBase = Math.max(0, speedStat - baseSpeed);
    const percentageIncrease = pointsAboveBase * 4; // 4% increase per point
    return 1.0 + (percentageIncrease / 100);
}


function initGameScene(playerSlotData) {
    gameWorld = document.getElementById('game-world');
    gameWorld.innerHTML = ''; // Clear previous game state if any
    players = [];
    activeChunks.clear();

    const occupiedSlots = playerSlotData.filter(slot => slot.occupied);

    occupiedSlots.forEach((slot, index) => {
        const characterData = characters[slot.characterIndex];
        const playerElement = document.createElement('div');
        playerElement.className = 'player-character';
        playerElement.dataset.slotIndex = playerSlotData.indexOf(slot);

        let imgSrc = characterData.img;
        if (characterData.genders) {
            imgSrc = characterData.genders[slot.gender || 'male'].img;
        }
        
        const cachedSrc = window.characterImageCache[imgSrc]?.[slot.color];
        playerElement.style.backgroundImage = `url(${cachedSrc || imgSrc})`;

        let defaultFacing = characterData.defaultFacing || (characterData.genders ? characterData.genders[slot.gender || 'male'].defaultFacing : 'right');
        if (defaultFacing === 'left') {
            playerElement.style.transform = `translate(-50%, -100%) rotateX(-60deg) scaleX(-1)`;
        }

        const player = {
            element: playerElement,
            x: index * 120, // Start players spread out
            y: 0,
            targetX: index * 120,
            targetY: 0,
            slotIndex: playerSlotData.indexOf(slot),
            speedModifier: calculateSpeedModifier(characterData.stats.speed)
        };

        players.push(player);
        gameWorld.appendChild(playerElement);

        if (player.slotIndex === mySlotIndex) {
            myPlayer = player;
            camera.x = player.x;
            camera.y = player.y;
        }
    });

    // Setup controls
    window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
    window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
    gameWorld.addEventListener('click', handleWorldClick);

    // Start game loop
    lastTimestamp = 0;
    requestAnimationFrame(gameLoop);
}

function handleWorldClick(event) {
    if (!myPlayer) return;

    // This is a simplified approach to convert screen coordinates to world coordinates
    // given the fixed camera rotation. It's not perfect but works for this setup.
    const worldRect = gameWorld.getBoundingClientRect();
    const cos_a = Math.cos(Math.PI / 3); // cos(60deg)

    // Center of the screen in world coordinates is the camera position
    const screenCenterX = worldRect.left + worldRect.width / 2;
    const screenCenterY = worldRect.top + worldRect.height / 2;
    
    // Calculate the click's offset from the screen center
    const deltaX = event.clientX - screenCenterX;
    const deltaY = (event.clientY - screenCenterY) / cos_a; // Correct for perspective foreshortening

    // Set player's new target destination
    myPlayer.targetX = camera.x + deltaX;
    myPlayer.targetY = camera.y + deltaY;
    
    // Create a visual indicator for the move command
    createMoveIndicator(myPlayer.targetX, myPlayer.targetY);

    // Broadcast move to other players
    if (window.sendToHost) {
        sendToHost({ type: 'player_move', x: myPlayer.targetX, y: myPlayer.targetY });
    }
}


function createMoveIndicator(x, y) {
    if (moveIndicatorTimeout) clearTimeout(moveIndicatorTimeout);

    let indicator = document.querySelector('.move-indicator');
    if (indicator) {
        indicator.remove();
    }
    
    indicator = document.createElement('div');
    indicator.className = 'move-indicator';
    gameWorld.appendChild(indicator);
    
    indicator.style.left = `${x}px`;
    indicator.style.top = `${y}px`;

    // The animation will auto-play, and we remove the element after it finishes
    moveIndicatorTimeout = setTimeout(() => {
        if (indicator) indicator.remove();
    }, 750); // Match animation duration in game.css
}


function updatePlayerPosition(slotIndex, x, y) {
    const player = players.find(p => p.slotIndex === slotIndex);
    if (player) {
        player.targetX = x;
        player.targetY = y;
        // If this is another player, create a move indicator for their destination
        if (player !== myPlayer) {
            createMoveIndicator(x, y);
        }
    }
}


function update(deltaTime) {
    // Update local player from keyboard input
    if (myPlayer) {
        const currentSpeed = MOVE_SPEED * myPlayer.speedModifier * deltaTime;
        let dx = 0;
        let dy = 0;

        if (keys['w'] || keys['arrowup']) dy -= 1;
        if (keys['s'] || keys['arrowdown']) dy += 1;
        if (keys['a'] || keys['arrowleft']) dx -= 1;
        if (keys['d'] || keys['arrowright']) dx += 1;
        
        if (dx !== 0 || dy !== 0) {
            // Normalize diagonal movement
            const length = Math.sqrt(dx * dx + dy * dy);
            dx /= length;
            dy /= length;
            
            myPlayer.x += dx * currentSpeed;
            myPlayer.y += dy * currentSpeed;
            myPlayer.targetX = myPlayer.x; // Stop mouse-click movement
            myPlayer.targetY = myPlayer.y;

            if (window.sendToHost) {
                sendToHost({ type: 'player_move', x: myPlayer.x, y: myPlayer.y });
            }
        }
    }
    
    // Move all players towards their target positions
    players.forEach(player => {
        const dx = player.targetX - player.x;
        const dy = player.targetY - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const currentSpeed = MOVE_SPEED * player.speedModifier * deltaTime;

        if (distance > 1) {
            const moveX = (dx / distance) * Math.min(currentSpeed, distance);
            const moveY = (dy / distance) * Math.min(currentSpeed, distance);
            player.x += moveX;
            player.y += moveY;

            // Flip sprite based on movement direction
            if (moveX > 0.1) {
                player.element.style.transform = `translate(-50%, -100%) rotateX(-60deg) scaleX(1)`;
            } else if (moveX < -0.1) {
                player.element.style.transform = `translate(-50%, -100%) rotateX(-60deg) scaleX(-1)`;
            }
        }

        // Update element position
        player.element.style.left = `${player.x}px`;
        player.element.style.top = `${player.y}px`;
        player.element.style.zIndex = Math.floor(player.y);
    });
}

function updateCamera(deltaTime) {
    if (myPlayer) {
        // Smoothly follow the player
        camera.x += (myPlayer.x - camera.x) * 5 * deltaTime;
        camera.y += (myPlayer.y - camera.y) * 5 * deltaTime;
    }
    gameWorld.style.transform = `rotateX(60deg) translate(${-camera.x}px, ${-camera.y}px)`;
}

function manageChunks() {
    const centerChunkX = Math.round(camera.x / CHUNK_SIZE);
    const centerChunkY = Math.round(camera.y / CHUNK_SIZE);
    const loadedChunks = new Set();

    for (let x = centerChunkX - RENDER_DISTANCE; x <= centerChunkX + RENDER_DISTANCE; x++) {
        for (let y = centerChunkY - RENDER_DISTANCE; y <= centerChunkY + RENDER_DISTANCE; y++) {
            const chunkId = `${x},${y}`;
            loadedChunks.add(chunkId);

            if (!activeChunks.has(chunkId)) {
                // Create and add a new chunk
                const chunkElement = document.createElement('div');
                chunkElement.className = 'world-chunk';
                chunkElement.style.left = `${x * CHUNK_SIZE}px`;
                chunkElement.style.top = `${y * CHUNK_SIZE}px`;
                gameWorld.appendChild(chunkElement);
                activeChunks.set(chunkId, chunkElement);
            }
        }
    }

    // Unload chunks that are too far away
    for (const [chunkId, chunkElement] of activeChunks.entries()) {
        if (!loadedChunks.has(chunkId)) {
            chunkElement.remove();
            activeChunks.delete(chunkId);
        }
    }
}

function gameLoop(timestamp) {
    if (!lastTimestamp) {
        lastTimestamp = timestamp;
    }
    const deltaTime = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    update(deltaTime);
    updateCamera(deltaTime);
    manageChunks();

    requestAnimationFrame(gameLoop);
}

