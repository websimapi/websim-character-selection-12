// NEW: World and Camera state
const CHUNK_SIZE = 512; // pixels
const RENDER_DISTANCE = 5; // chunks from the center chunk (e.g., 1 = 3x3 grid)
const BASE_SPEED = 200; // pixels per second

let camera = { x: 0, y: 0 };
let playerPositions = []; // Array to store { x, y, targetX, targetY, el } for each player
let activeChunks = new Map();
let gameLoopId = null; // To store the requestAnimationFrame ID
let lastTimestamp = 0;

function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const deltaTime = (timestamp - lastTimestamp) / 1000; // seconds
    lastTimestamp = timestamp;

    const gameWorld = document.getElementById('game-world');
    if (!gameWorld) return;

    // 1. Update player positions (smoothing)
    playerPositions.forEach(player => {
        if (!player) return;
        
        const dx = player.targetX - player.x;
        const dy = player.targetY - player.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance > 1) {
            // Calculate speed based on character stats
            const speedStat = player.speedStat || 5; // Default to 5 if not set
            const speedRatio = speedStat / 5;
            // The bonus is now 8% for every point the speedRatio is above 1.
            // This provides a more significant speed increase for faster characters.
            const speedBonusMultiplier = 1 + (Math.max(0, speedRatio - 1) * 0.08);
            const finalSpeed = BASE_SPEED * speedBonusMultiplier;

            const moveDistance = finalSpeed * deltaTime;
            player.x += (dx / distance) * Math.min(moveDistance, distance);
            player.y += (dy / distance) * Math.min(moveDistance, distance);

            // Update facing direction based on horizontal movement
            if (Math.abs(dx) > 1) { // Threshold to prevent flipping when stopping
                const newFacing = dx > 0 ? 'right' : 'left';
                if (player.facing !== newFacing) {
                    player.facing = newFacing;
                }
            }
        }
    });

    // 2. Update camera to follow local player
    const myPlayerPos = playerPositions[mySlotIndex];
    if (myPlayerPos) {
        camera.x += (myPlayerPos.x - camera.x) * 0.1;
        camera.y += (myPlayerPos.y - camera.y) * 0.1;
    }

    // 3. Update DOM elements
    playerPositions.forEach(player => {
        if (!player) return;
        player.el.style.left = `${Math.round(player.x)}px`;
        player.el.style.top = `${Math.round(player.y)}px`;
        
        let scaleX = player.facing === 'left' ? -1 : 1;
        if (player.defaultFacing === 'left') {
            scaleX *= -1; // Invert scale for left-facing sprites
        }
        
        player.el.style.transform = `translate(-50%, -100%) rotateX(-60deg) scaleX(${scaleX})`;
    });

    // Update world/camera transform
    gameWorld.style.transform = `rotateX(60deg) translate(${-Math.round(camera.x)}px, ${-Math.round(camera.y)}px)`;
    
    // 4. Update world chunks
    updateChunks();

    gameLoopId = requestAnimationFrame(gameLoop);
}


function updateChunks() {
    const gameWorld = document.getElementById('game-world');
    if (!gameWorld) return;
    const requiredChunks = new Set();
    
    const centerChunkX = Math.round(camera.x / CHUNK_SIZE);
    const centerChunkY = Math.round(camera.y / CHUNK_SIZE);

    for (let x = centerChunkX - RENDER_DISTANCE; x <= centerChunkX + RENDER_DISTANCE; x++) {
        for (let y = centerChunkY - RENDER_DISTANCE; y <= centerChunkY + RENDER_DISTANCE; y++) {
            const key = `${x},${y}`;
            requiredChunks.add(key);

            if (!activeChunks.has(key)) {
                const chunk = document.createElement('div');
                chunk.className = 'world-chunk';
                chunk.style.left = `${x * CHUNK_SIZE}px`;
                chunk.style.top = `${y * CHUNK_SIZE}px`;
                gameWorld.appendChild(chunk);
                activeChunks.set(key, chunk);
            }
        }
    }

    for (const [key, chunk] of activeChunks.entries()) {
        if (!requiredChunks.has(key)) {
            chunk.remove();
            activeChunks.delete(key);
        }
    }
}


function initGameScene(finalPlayerSlots) {
    const gameWorld = document.getElementById('game-world');
    gameWorld.innerHTML = ''; // Clear previous content
    activeChunks.clear();
    playerPositions = [];

    // Initialize player positions and elements
    const occupiedCount = finalPlayerSlots.filter(s => s.occupied).length;
    let playerIdx = 0;
    finalPlayerSlots.forEach((slot, index) => {
        if (slot.occupied) {
            const characterData = characters[slot.characterIndex];
            
            let imgSrc;
            let genderData;
            if (characterData.genders) {
                genderData = characterData.genders[slot.gender || 'male'];
                imgSrc = genderData.img;
            } else {
                imgSrc = characterData.img;
            }
            
            const cachedImg = window.characterImageCache[imgSrc]?.[slot.color];

            const charEl = document.createElement('div');
            charEl.className = 'player-character';
            charEl.id = `player-${index}`;
            charEl.style.backgroundImage = `url(${cachedImg || imgSrc})`;

            // Spread out players at start
            const startX = (playerIdx - (occupiedCount - 1) / 2) * 150;
            const startY = 500; // An initial offset from the center
            playerIdx++;

            playerPositions[index] = {
                x: startX,
                y: startY,
                targetX: startX,
                targetY: startY,
                el: charEl,
                facing: 'right', // Default facing direction
                defaultFacing: genderData?.defaultFacing || characterData.defaultFacing || 'right',
                speedStat: characterData.stats.speed
            };
            
            charEl.style.left = `${startX}px`;
            charEl.style.top = `${startY}px`;

            gameWorld.appendChild(charEl);
        } else {
            playerPositions[index] = null;
        }
    });

    setupMovement();
    
    // Center camera on our player initially
    const myPlayerPos = playerPositions[mySlotIndex];
    if (myPlayerPos) {
        camera.x = myPlayerPos.x;
        camera.y = myPlayerPos.y;
    }

    if (gameLoopId) {
        cancelAnimationFrame(gameLoopId);
    }
    lastTimestamp = 0;
    gameLoopId = requestAnimationFrame(gameLoop);
}

// Function to convert screen coordinates to world plane coordinates
function screenToWorld(clientX, clientY) {
    const gameScene = document.getElementById('game-scene');
    if (!gameScene) return null;

    const sceneRect = gameScene.getBoundingClientRect();
    const perspective = 1000; 
    const angle = 60 * Math.PI / 180;
    
    const x_s = clientX - sceneRect.left - sceneRect.width / 2;
    const y_s = clientY - sceneRect.top - sceneRect.height / 2;
    const ray_dir = { x: x_s, y: y_s, z: -perspective };

    const plane_normal = { x: 0, y: -Math.sin(angle), z: Math.cos(angle) };
    const plane_point = { x: 0, y: 0, z: 0 }; 

    const camera_pos = { x: 0, y: 0, z: perspective };

    const numerator = (plane_point.x - camera_pos.x) * plane_normal.x + (plane_point.y - camera_pos.y) * plane_normal.y + (plane_point.z - camera_pos.z) * plane_normal.z;
    const denominator = ray_dir.x * plane_normal.x + ray_dir.y * plane_normal.y + ray_dir.z * plane_normal.z;

    if (Math.abs(denominator) < 1e-6) return null;

    const t = numerator / denominator;
    const intersect_point = {
        x: camera_pos.x + t * ray_dir.x,
        y: camera_pos.y + t * ray_dir.y,
        z: camera_pos.z + t * ray_dir.z
    };

    const cos_neg_angle = Math.cos(-angle);
    const sin_neg_angle = Math.sin(-angle);
    const world_x_relative = intersect_point.x;
    const world_y_relative = intersect_point.y * cos_neg_angle - intersect_point.z * sin_neg_angle;
    
    const targetX = world_x_relative + camera.x;
    const targetY = world_y_relative + camera.y;

    return { x: targetX, y: targetY };
}


function setupMovement() {
    const gameWorld = document.getElementById('game-world');

    if (!playerPositions[mySlotIndex]) return;

    gameWorld.addEventListener('click', (e) => {
        const worldCoords = screenToWorld(e.clientX, e.clientY);
        if (!worldCoords) return;

        const targetX = worldCoords.x;
        const targetY = worldCoords.y;

        const indicator = document.createElement('div');
        indicator.className = 'move-indicator';
        indicator.style.left = `${targetX}px`;
        indicator.style.top = `${targetY}px`;
        gameWorld.appendChild(indicator);
        setTimeout(() => indicator.remove(), 750); // Remove after animation

        updatePlayerPosition(mySlotIndex, targetX, targetY);

        const moveData = { type: 'player_move', slotIndex: mySlotIndex, x: targetX, y: targetY };
        if (isHost) {
            broadcastToClients(moveData, mySlotIndex);
        } else {
            sendToHost(moveData);
        }
    });
}

function updatePlayerPosition(slotIndex, x, y) {
    const player = playerPositions[slotIndex];
    if (player) {
        player.targetX = x;
        player.targetY = y;
    }
}