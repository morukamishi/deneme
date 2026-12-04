// =========================================================
// YUVARLAK TOP ÇOK OYUNCULU SUNUCU (Node.js + Express + Socket.IO)
// =========================================================

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

// Farklı cihazlardan ve tarayıcılardan bağlantıya izin ver
const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Aynı klasördeki index.html dosyasını yayınla
app.use(express.static(__dirname));

// Sağlık kontrolü uç noktası
app.get('/health', (req, res) => {
    res.status(200).json({ ok: true, players: players.size });
});

const PORT = process.env.PORT || 3000;
const ARENA_WIDTH = 1200;
const ARENA_HEIGHT = 800;
const PLAYER_RADIUS = 22;
const MOVE_SPEED = 340; // piksel / saniye

// Aktif oyuncular: socket.id -> oyuncu verisi
const players = new Map();

function createBallPlayer(id, name, color) {
    const margin = 80;
    const x = margin + Math.random() * (ARENA_WIDTH - margin * 2);
    const y = margin + Math.random() * (ARENA_HEIGHT - margin * 2);

    return {
        id,
        name: String(name || 'Oyuncu').trim().slice(0, 14) || 'Oyuncu',
        color: /^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#38bdf8',
        x,
        y,
        radius: PLAYER_RADIUS,
        input: {
            up: false,
            down: false,
            left: false,
            right: false
        }
    };
}

function getPublicPlayers() {
    return Array.from(players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        x: p.x,
        y: p.y,
        radius: p.radius
    }));
}

io.on('connection', (socket) => {
    console.log(`[BAGLANDI] ${socket.id}`);

    // Oyuncu sunucuya katıldığında sahneye yuvarlak top olarak eklenir
    socket.on('join_game', ({ name, color } = {}) => {
        try {
            const player = createBallPlayer(socket.id, name, color);
            players.set(socket.id, player);

            socket.emit('joined_ok', {
                yourId: socket.id,
                arena: { width: ARENA_WIDTH, height: ARENA_HEIGHT },
                players: getPublicPlayers()
            });

            io.emit('players_update', getPublicPlayers());
            console.log(`[SAHNEDE] ${player.name} (${socket.id})`);
        } catch (err) {
            console.error('join_game hatasi:', err);
        }
    });

    // Sağ / sol / yukarı / aşağı tuş durumunu güncelle
    socket.on('move_input', (input = {}) => {
        const player = players.get(socket.id);
        if (!player) return;

        player.input = {
            up: Boolean(input.up),
            down: Boolean(input.down),
            left: Boolean(input.left),
            right: Boolean(input.right)
        };
    });

    // Oyuncu çıktığında topu sahneden kaldır
    socket.on('disconnect', () => {
        if (players.has(socket.id)) {
            const leftPlayer = players.get(socket.id);
            players.delete(socket.id);
            io.emit('players_update', getPublicPlayers());
            console.log(`[AYRILDI] ${leftPlayer.name} (${socket.id})`);
        }
    });
});

// Sabit zaman adımıyla (60 FPS) tüm topların konumunu hesapla ve yayınla
let lastTick = Date.now();
setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
    lastTick = now;

    if (players.size === 0) return;

    let anyMoved = false;

    players.forEach((p) => {
        let dx = 0;
        let dy = 0;

        if (p.input.up) dy -= 1;
        if (p.input.down) dy += 1;
        if (p.input.left) dx -= 1;
        if (p.input.right) dx += 1;

        if (dx !== 0 || dy !== 0) {
            const len = Math.hypot(dx, dy);
            dx /= len;
            dy /= len;

            const nextX = p.x + dx * MOVE_SPEED * dt;
            const nextY = p.y + dy * MOVE_SPEED * dt;

            p.x = Math.max(p.radius, Math.min(ARENA_WIDTH - p.radius, nextX));
            p.y = Math.max(p.radius, Math.min(ARENA_HEIGHT - p.radius, nextY));
            anyMoved = true;
        }
    });

    if (anyMoved) {
        io.emit('players_update', getPublicPlayers());
    }
}, 16);

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Top Oyunu Sunucusu calisiyor -> http://localhost:${PORT}`);
});