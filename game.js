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

            // Initial positioning at the "bottom" of the screen, spread out.
            const startX = 50 + (index - 1.5) * 15;
            const startY = 85;
            charEl.style.left = `${startX}%`;
            charEl.style.top = `${startY}%`;
            charEl.dataset.x = startX;
            charEl.dataset.y = startY;

            gameWorld.appendChild(charEl);
        }
    });

    setupMovement();
}

// Function to convert screen coordinates to world plane coordinates
function screenToWorld(clientX, clientY) {
    const gameScene = document.getElementById('game-scene');
    const gameWorld = document.getElementById('game-world');
    if (!gameScene || !gameWorld) return null;

    const sceneRect = gameScene.getBoundingClientRect();

    // CSS properties
    const perspective = 1000; // from #game-scene { perspective: 1000px; }
    const angle = 60 * Math.PI / 180; // from #game-world { transform: rotateX(60deg); }
    
    // 1. Ray direction in View Space
    // The camera (eye) is at (0, 0, perspective).
    // The click point is on the screen plane (z=0).
    // We get the click coordinates relative to the center of the scene.
    const x_s = clientX - sceneRect.left - sceneRect.width / 2;
    const y_s = clientY - sceneRect.top - sceneRect.height / 2;
    const ray_dir = { x: x_s, y: y_s, z: -perspective };

    // 2. The game plane is rotated around the X-axis.
    // The normal vector of the un-rotated plane (z=0) is (0, 0, 1).
    // After rotation, the new normal vector is (0, -sin(angle), cos(angle)).
    const plane_normal = { x: 0, y: -Math.sin(angle), z: Math.cos(angle) };
    const plane_point = { x: 0, y: 0, z: 0 }; // The plane passes through the origin.

    // 3. Find intersection of the ray with the plane.
    // The ray starts at the camera position.
    const camera_pos = { x: 0, y: 0, z: perspective };

    // Using the line-plane intersection formula:
    // t = ((plane_point - line_origin) . plane_normal) / (line_direction . plane_normal)
    const numerator = (plane_point.x - camera_pos.x) * plane_normal.x + (plane_point.y - camera_pos.y) * plane_normal.y + (plane_point.z - camera_pos.z) * plane_normal.z;
    const denominator = ray_dir.x * plane_normal.x + ray_dir.y * plane_normal.y + ray_dir.z * plane_normal.z;

    if (Math.abs(denominator) < 1e-6) {
        return null; // Ray is parallel to the plane, no intersection.
    }

    const t = numerator / denominator;
    const intersect_point = {
        x: camera_pos.x + t * ray_dir.x,
        y: camera_pos.y + t * ray_dir.y,
        z: camera_pos.z + t * ray_dir.z
    };

    // 4. Un-rotate the intersection point to get coordinates on the 2D plane.
    // We need to rotate it back by -angle around the X-axis.
    // x' = x
    // y' = y * cos(-angle) - z * sin(-angle)
    // z' = y * sin(-angle) + z * cos(-angle)
    const cos_neg_angle = Math.cos(-angle);
    const sin_neg_angle = Math.sin(-angle);
    const world_x = intersect_point.x;
    const world_y = intersect_point.y * cos_neg_angle - intersect_point.z * sin_neg_angle;
    
    // 5. Convert world pixel coordinates to percentage.
    const worldRect = gameWorld.getBoundingClientRect();
    const targetX = (world_x / worldRect.width + 0.5) * 100;
    const targetY = (world_y / worldRect.height + 0.5) * 100;

    return { x: targetX, y: targetY };
}


function setupMovement() {
    const gameWorld = document.getElementById('game-world');
    const myCharacterEl = document.getElementById(`player-${mySlotIndex}`);

    if (!myCharacterEl) return;

    gameWorld.addEventListener('click', (e) => {
        const worldCoords = screenToWorld(e.clientX, e.clientY);
        if (!worldCoords) return;

        // Clamp values to stay within the world bounds (0-100%)
        const targetX = Math.max(0, Math.min(100, worldCoords.x));
        const targetY = Math.max(0, Math.min(100, worldCoords.y));

        // Create and show a move indicator
        const indicator = document.createElement('div');
        indicator.className = 'move-indicator';
        indicator.style.left = `${targetX}%`;
        indicator.style.top = `${targetY}%`;
        gameWorld.appendChild(indicator);
        setTimeout(() => indicator.remove(), 750); // Remove after animation

        updatePlayerPosition(mySlotIndex, targetX, targetY);

        // Send movement to host (or process if host)
        const moveData = { type: 'player_move', slotIndex: mySlotIndex, x: targetX, y: targetY };
        if (isHost) {
            // Host processes and broadcasts to everyone except the sender
            broadcastToClients(moveData, mySlotIndex);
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