// UI logic for the initial start menu overlay

function initializeStartOverlay() {
    const startOverlay = document.getElementById('start-overlay');
    const hostBtn = document.getElementById('host-btn');
    const scanBtn = document.getElementById('scan-qr-btn');
    const joinInput = document.getElementById('join-id-input');
    const realtimeBtn = document.getElementById('realtime-mode-btn');
    const joinBtn = document.getElementById('join-btn');
    const joinControlGroup = document.querySelector('.join-control-group');

    // Check for join ID in URL
    const urlParams = new URLSearchParams(window.location.search);
    const hostIdFromUrl = urlParams.get('ID');
    if (hostIdFromUrl) {
        joinInput.value = hostIdFromUrl;
        hostBtn.style.display = 'none';
        realtimeBtn.style.display = 'none';
        document.querySelector('.mode-description').style.display = 'none';
        joinControlGroup.style.display = 'none';
        joinBtn.style.display = 'block';

        joinBtn.addEventListener('click', () => {
            if (peerId) {
                joinGame(hostIdFromUrl);
            } else {
                alert('Connection service is not ready, please wait a moment.');
            }
        });

    } else {
         hostBtn.addEventListener('click', () => {
            if (peerId) {
                startHosting();
            } else {
                console.log('PeerJS not ready yet');
                alert('Connection service is not ready, please wait a moment.');
            }
        });

        scanBtn.addEventListener('click', () => {
            if (peerId) {
                startCameraScanner();
            } else {
                console.log('PeerJS not ready yet');
                alert('Connection service is not ready, please wait a moment.');
            }
        });

        joinInput.addEventListener('click', async () => {
            if (peerId && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
                try {
                    // This may trigger a browser permission prompt
                    const clipboardText = await navigator.clipboard.readText();
                    const trimmedText = clipboardText.trim();
                    // Basic check for a plausible ID (not empty)
                    if (trimmedText.length > 3) {
                        joinInput.value = trimmedText;
                        joinGame(trimmedText);
                    }
                } catch (err) {
                    console.warn('Could not read from clipboard or permission denied:', err.name);
                    // Fail silently, user can still type manually.
                }
            }
        });

        joinInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const hostId = joinInput.value.trim();
                if (hostId) {
                    joinGame(hostId);
                } else {
                    alert('Please enter a valid join code.');
                }
            }
        });
    }

    realtimeBtn.addEventListener('click', () => {
        // Disabled for now
        console.log('Realtime mode not implemented yet');
    });

    const qrOverlay = document.getElementById('qr-code-overlay');
    const closeQrBtn = document.getElementById('close-qr-overlay');
    const copyIdBtn = document.getElementById('copy-id-btn');
    const peerIdSpan = document.getElementById('peer-id-display');

    closeQrBtn.addEventListener('click', () => {
        qrOverlay.classList.add('hidden');
    });

    copyIdBtn.addEventListener('click', () => {
        const hostId = peerIdSpan.textContent;
        if (hostId && navigator.clipboard) {
            navigator.clipboard.writeText(hostId).then(() => {
                const originalText = copyIdBtn.textContent;
                copyIdBtn.textContent = 'Copied!';
                copyIdBtn.disabled = true;
                setTimeout(() => {
                    copyIdBtn.textContent = originalText;
                    copyIdBtn.disabled = false;
                }, 2000);
            }).catch(err => {
                console.error('Failed to copy ID: ', err);
                alert('Could not copy ID to clipboard.');
            });
        }
    });

    // Add listener for mini QR code to show fullscreen overlay
    const hostQrDisplay = document.getElementById('host-qr-display');
    hostQrDisplay.addEventListener('click', () => {
        if (isHost) {
            qrOverlay.classList.remove('hidden');
        }
    });

    // Add listener for Start Game button
    const startGameBtn = document.getElementById('start-game-btn');
    startGameBtn.addEventListener('click', () => {
        if (isHost) {
            console.log('Host is starting game...');
            // Broadcast to all clients
            broadcastToClients({ type: 'start_game', playerSlots: playerSlots });
            // Start for self
            enterGameScene();
        }
    });
}

function startHosting() {
    gameMode = 'scan';
    isHost = true;

    // Hide start overlay
    document.getElementById('start-overlay').classList.add('hidden');
    // Show character selection screen
    document.querySelector('.character-selection').classList.add('visible');

    // Show mini QR code in top right
    document.getElementById('host-qr-display').classList.add('visible');

    // Show game controls for host
    document.getElementById('game-controls').classList.remove('hidden');

    // Initialize audio
    initializeAudio();

    console.log('Started Scan to Play mode as host with ID:', peerId);
    mySlotIndex = 0;

    // Update the UI to show empty slots correctly
    updateCharacterSlotsUI();

    applyMobileSingleSlotMode();
}

function generateHostQRCodes(id) {
    const joinUrl = `https://champions.on.websim.com?ID=${id}`;

    // Generate mini QR code for in-game display
    new QRious({
        element: document.getElementById('mini-qr-code'),
        value: joinUrl,
        size: 80,
        foreground: '#ffffff',
        background: 'transparent'
    });

    // Generate fullscreen QR code
    new QRious({
        element: document.getElementById('fullscreen-qr-code'),
        value: joinUrl,
        size: Math.min(window.innerWidth, window.innerHeight) * 0.6,
        foreground: '#ffffff',
        background: 'transparent',
        padding: 20
    });

    // Display the Peer ID text
    document.getElementById('peer-id-display').textContent = id;
}