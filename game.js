const centerChunkX = Math.floor(camera.x / CHUNK_SIZE);
const centerChunkY = Math.floor(camera.y / CHUNK_SIZE);

for (let x = centerChunkX - RENDER_DISTANCE; x <= centerChunkX + RENDER_DISTANCE; x++) {
    for (let y = centerChunkY - RENDER_DISTANCE; y <= centerChunkY + RENDER_DISTANCE; y++) {

