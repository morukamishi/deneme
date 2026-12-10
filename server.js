// =========================================================
// WHATSAPP TARZI MESAJLAŞMA SUNUCUSU (Node.js + Express + Socket.IO)
// =========================================================

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Aynı dizindeki index.html dosyasını servis et
app.use(express.static(__dirname));

// Sunucu sağlık kontrolü
app.get('/health', (req, res) => {
    res.status(200).json({ ok: true, status: 'chat-server-running' });
});

const PORT = process.env.PORT || 3000;

io.on('connection', (socket) => {
    console.log(`[BAGLANDI] ${socket.id}`);

    // İstemciyi belirli bir sohbet odasına al
    socket.on('join_room', ({ roomCode, senderName } = {}) => {
        try {
            const cleanRoom = String(roomCode || '').trim();
            if (!cleanRoom) return;
            socket.join(cleanRoom);
            console.log(`[ODA] ${senderName || 'Kullanici'} (${socket.id}) -> ${cleanRoom}`);
        } catch (err) {
            console.error('join_room hatasi:', err);
        }
    });

    // Odadaki diğer cihazlara mesajı ilet
    socket.on('chat_message', (payload = {}) => {
        try {
            const roomCode = String(payload.roomCode || '').trim();
            const text = String(payload.text || '').trim();
            if (!roomCode || !text) return;

            const messagePacket = {
                id: payload.id || `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                roomCode,
                senderId: socket.id,
                senderName: String(payload.senderName || 'Kişi').trim().slice(0, 30) || 'Kişi',
                text: text.slice(0, 2000),
                timestamp: Number(payload.timestamp) || Date.now()
            };

            // Odadaki diğer katılımcılara gönder
            socket.to(roomCode).emit('chat_message', messagePacket);
        } catch (err) {
            console.error('chat_message hatasi:', err);
        }
    });

    socket.on('disconnect', () => {
        console.log(`[AYRILDI] ${socket.id}`);
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mesajlasma Sunucusu calisiyor -> http://localhost:${PORT}`);
});
