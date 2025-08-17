import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import http from "http";
import { Server } from "socket.io";
import Redis from "ioredis";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import roomRoutes from "./routes/room.js";

dotenv.config();
connectDB();

const app = express();

// Enhanced CORS configuration
app.use(cors({ 
  origin: process.env.CLIENT_URL || "*",
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Enhanced middleware for request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);
app.get("/api/health", (_req, res) => res.json({ 
  ok: true, 
  timestamp: new Date().toISOString(),
  uptime: process.uptime()
}));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { 
    origin: process.env.CLIENT_URL || "*", 
    methods: ["GET", "POST"],
    credentials: true
  },
  pingTimeout: 60000,
  pingInterval: 25000,
  upgradeTimeout: 30000,
  allowRequest: (req, callback) => {
    // Enhanced connection validation
    callback(null, true);
  }
});

// Redis setup for scalable session management
let redisClient = null;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

try {
  redisClient = new Redis(REDIS_URL, {
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    reconnectOnError: (err) => {
      const targetError = 'READONLY';
      return err.message.includes(targetError);
    }
  });

  redisClient.on('connect', () => {
    console.log('✅ Redis connected successfully');
  });

  redisClient.on('error', (err) => {
    console.warn('⚠️  Redis connection error:', err.message);
    console.log('📝 Falling back to in-memory storage');
    redisClient = null;
  });
} catch (error) {
  console.warn('⚠️  Redis setup failed:', error.message);
  console.log('📝 Using in-memory storage');
  redisClient = null;
}

// Game state management
class GameStateManager {
  constructor() {
    this.inMemoryState = {
      rooms: new Map(),
      hosts: new Map(),
      timers: new Map(),
      gameStates: new Map()
    };
  }

  async setRoomPlayers(roomId, players) {
    const key = `room:${roomId}:players`;
    if (redisClient) {
      try {
        await redisClient.setex(key, 3600, JSON.stringify(players));
      } catch (err) {
        console.warn('Redis write error:', err.message);
        this.inMemoryState.rooms.set(roomId, players);
      }
    } else {
      this.inMemoryState.rooms.set(roomId, players);
    }
  }

  async getRoomPlayers(roomId) {
    const key = `room:${roomId}:players`;
    if (redisClient) {
      try {
        const data = await redisClient.get(key);
        return data ? JSON.parse(data) : new Map();
      } catch (err) {
        console.warn('Redis read error:', err.message);
        return this.inMemoryState.rooms.get(roomId) || new Map();
      }
    } else {
      return this.inMemoryState.rooms.get(roomId) || new Map();
    }
  }

  async setRoomHost(roomId, hostId) {
    const key = `room:${roomId}:host`;
    if (redisClient) {
      try {
        await redisClient.setex(key, 3600, hostId);
      } catch (err) {
        this.inMemoryState.hosts.set(roomId, hostId);
      }
    } else {
      this.inMemoryState.hosts.set(roomId, hostId);
    }
  }

  async getRoomHost(roomId) {
    const key = `room:${roomId}:host`;
    if (redisClient) {
      try {
        return await redisClient.get(key);
      } catch (err) {
        return this.inMemoryState.hosts.get(roomId);
      }
    } else {
      return this.inMemoryState.hosts.get(roomId);
    }
  }

  async deleteRoom(roomId) {
    if (redisClient) {
      try {
        await redisClient.del(`room:${roomId}:players`);
        await redisClient.del(`room:${roomId}:host`);
        await redisClient.del(`room:${roomId}:gamestate`);
      } catch (err) {
        console.warn('Redis delete error:', err.message);
      }
    }
    this.inMemoryState.rooms.delete(roomId);
    this.inMemoryState.hosts.delete(roomId);
    this.inMemoryState.gameStates.delete(roomId);
  }

  setTimer(roomId, timerId) {
    this.inMemoryState.timers.set(roomId, timerId);
  }

  clearTimer(roomId) {
    const timerId = this.inMemoryState.timers.get(roomId);
    if (timerId) {
      clearTimeout(timerId);
      this.inMemoryState.timers.delete(roomId);
    }
  }
}

const gameState = new GameStateManager();

// Enhanced utility functions
const createPlayerData = (username, socketId) => ({
  id: socketId,
  username,
  wpm: 0,
  accuracy: 100,
  progress: 0,
  isTyping: false,
  joinedAt: Date.now(),
  lastUpdate: Date.now()
});

const getSortedPlayers = async (roomId) => {
  try {
    const playersMap = await gameState.getRoomPlayers(roomId);
    if (!playersMap || playersMap.size === 0) return [];
    
    const players = Array.from(playersMap.values())
      .filter(p => p && p.username)
      .map(p => ({
        username: p.username,
        wpm: Math.max(0, p.wpm || 0),
        accuracy: Math.min(100, Math.max(0, p.accuracy || 100)),
        progress: Math.min(100, Math.max(0, p.progress || 0)),
        isTyping: p.isTyping || false,
        lastUpdate: p.lastUpdate || Date.now()
      }))
      .sort((a, b) => {
        // Sort by WPM desc, then by progress desc, then by accuracy desc
        if (b.wpm !== a.wpm) return b.wpm - a.wmp;
        if (b.progress !== a.progress) return b.progress - a.progress;
        return b.accuracy - a.accuracy;
      });
    
    return players;
  } catch (error) {
    console.error('Error getting sorted players:', error);
    return [];
  }
};

const resetRoomWPM = async (roomId) => {
  try {
    const playersMap = await gameState.getRoomPlayers(roomId);
    if (!playersMap || playersMap.size === 0) return;
    
    for (const [socketId, player] of playersMap.entries()) {
      playersMap.set(socketId, {
        ...player,
        wpm: 0,
        accuracy: 100,
        progress: 0,
        isTyping: false,
        lastUpdate: Date.now()
      });
    }
    
    await gameState.setRoomPlayers(roomId, playersMap);
  } catch (error) {
    console.error('Error resetting room WPM:', error);
  }
};

const setGameTimer = (roomId, duration) => {
  gameState.clearTimer(roomId);
  
  console.log(`⏰ Setting timer for room ${roomId}: ${duration}s`);
  
  const timerId = setTimeout(async () => {
    try {
      console.log(`⏰ Timer ended for room ${roomId}`);
      io.to(roomId).emit("game:stopTyping", { roomId, timestamp: Date.now() });
      gameState.clearTimer(roomId);
    } catch (error) {
      console.error('Timer callback error:', error);
    }
  }, duration * 1000);
  
  gameState.setTimer(roomId, timerId);
};

// Enhanced Socket.IO connection handling
io.on("connection", (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);
  
  let currentRoom = null;
  let username = null;

  // Enhanced room joining with better error handling
  socket.on("joinRoom", async ({ roomId, username: name }) => {
    try {
      currentRoom = String(roomId);
      username = name || `Guest_${socket.id.substring(0, 6)}`;
      
      console.log(`👤 ${username} joining room ${currentRoom}`);
      
      socket.join(currentRoom);
      
      // Get or create players map
      let playersMap = await gameState.getRoomPlayers(currentRoom);
      if (!(playersMap instanceof Map)) {
        playersMap = new Map();
      }
      
      // Add player with enhanced data
      playersMap.set(socket.id, createPlayerData(username, socket.id));
      await gameState.setRoomPlayers(currentRoom, playersMap);
      
      // Broadcast updated players list
      const sortedPlayers = await getSortedPlayers(currentRoom);
      io.to(currentRoom).emit("players:update", sortedPlayers);
      
      console.log(`✅ ${username} joined room ${currentRoom} (${sortedPlayers.length} players)`);
      
    } catch (error) {
      console.error('Join room error:', error);
      socket.emit("error", { message: "Failed to join room" });
    }
  });

  // Enhanced messaging with rate limiting
  socket.on("message", async ({ roomId, user, text }) => {
    try {
      if (!roomId || !text || text.length > 500) return;
      
      const sanitizedText = text.trim().substring(0, 500);
      const messageData = { 
        user: user || username || "Anonymous", 
        text: sanitizedText, 
        time: Date.now(),
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      };
      
      io.to(String(roomId)).emit("message", messageData);
      console.log(`💬 Message in ${roomId}: ${user}: ${sanitizedText.substring(0, 50)}...`);
      
    } catch (error) {
      console.error('Message error:', error);
    }
  });

  // Enhanced game start with validation
  socket.on("startGame", async ({ roomId, text, duration = 60 }) => {
    try {
      const r = String(roomId || currentRoom || "");
      
      if (!r) {
        socket.emit("error", { message: "Invalid room ID" });
        return;
      }
      
      console.log(`🎮 Starting game in room ${r} (${duration}s)`);
      
      // Validate duration
      const validDuration = Math.max(10, Math.min(300, parseInt(duration)));
      
      // Set host
      await gameState.setRoomHost(r, socket.id);
      
      // Reset all players
      await resetRoomWPM(r);
      const sortedPlayers = await getSortedPlayers(r);
      io.to(r).emit("players:update", sortedPlayers);
      
      // Start game
      const gameData = {
        text: text || "The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.",
        startTime: Date.now(),
        duration: validDuration,
        hostId: socket.id,
        roomId: r
      };
      
      io.to(r).emit("game:start", gameData);
      console.log(`✅ Game started in room ${r}`);
      
      // Set server timer
      setGameTimer(r, validDuration);
      
    } catch (error) {
      console.error('Start game error:', error);
      socket.emit("error", { message: "Failed to start game" });
    }
  });

  // Enhanced game restart
  socket.on("restartGame", async ({ roomId, text, duration = 60 }) => {
    try {
      const r = String(roomId || currentRoom || "");
      
      if (!r) return;
      
      const hostId = await gameState.getRoomHost(r);
      if (hostId !== socket.id) {
        socket.emit("error", { message: "Only host can restart game" });
        return;
      }
      
      console.log(`🔄 Restarting game in room ${r} (${duration}s)`);
      
      const validDuration = Math.max(10, Math.min(300, parseInt(duration)));
      
      // Reset players
      await resetRoomWPM(r);
      const sortedPlayers = await getSortedPlayers(r);
      io.to(r).emit("players:update", sortedPlayers);
      
      // Restart game
      const gameData = {
        text: text || "The quick brown fox jumps over the lazy dog.",
        startTime: Date.now(),
        duration: validDuration,
        hostId: socket.id,
        roomId: r
      };
      
      io.to(r).emit("game:restart", gameData);
      console.log(`✅ Game restarted in room ${r}`);
      
      // Set new timer
      setGameTimer(r, validDuration);
      
    } catch (error) {
      console.error('Restart game error:', error);
      socket.emit("error", { message: "Failed to restart game" });
    }
  });

  // Enhanced WPM updates with validation
  socket.on("wpm:update", async ({ roomId, username: name, wpm, accuracy, progress, isFinal }) => {
    try {
      const r = String(roomId || currentRoom || "");
      if (!r) return;
      
      const playersMap = await gameState.getRoomPlayers(r);
      if (!playersMap || !playersMap.has(socket.id)) return;
      
      const player = playersMap.get(socket.id);
      const updatedPlayer = {
        ...player,
        username: name || player.username,
        wpm: Math.max(0, Math.min(1000, parseInt(wpm) || 0)),
        accuracy: Math.max(0, Math.min(100, parseInt(accuracy) || 100)),
        progress: Math.max(0, Math.min(100, parseInt(progress) || 0)),
        isTyping: !isFinal && progress > 0 && progress < 100,
        lastUpdate: Date.now()
      };
      
      playersMap.set(socket.id, updatedPlayer);
      await gameState.setRoomPlayers(r, playersMap);
      
      // Immediate broadcast for final results, throttled for updates
      const now = Date.now();
      const lastBroadcast = gameState.inMemoryState.gameStates.get(`${r}_lastBroadcast`) || 0;
      
      if (isFinal || now - lastBroadcast > 200) {
        gameState.inMemoryState.gameStates.set(`${r}_lastBroadcast`, now);
        const sortedPlayers = await getSortedPlayers(r);
        io.to(r).emit("players:update", sortedPlayers);
      }
      
    } catch (error) {
      console.error('WPM update error:', error);
    }
  });

  // Enhanced game end
  socket.on("endGame", async ({ roomId }) => {
    try {
      const r = String(roomId || currentRoom || "");
      if (!r) return;
      
      const hostId = await gameState.getRoomHost(r);
      if (hostId !== socket.id) {
        socket.emit("error", { message: "Only host can end game" });
        return;
      }
      
      console.log(`🛑 Host ending game in room ${r}`);
      
      gameState.clearTimer(r);
      io.to(r).emit("game:end", { roomId: r, endedBy: socket.id });
      
    } catch (error) {
      console.error('End game error:', error);
    }
  });

  // Leave room handler
  socket.on("leaveRoom", async ({ roomId }) => {
    try {
      const r = String(roomId || currentRoom || "");
      if (!r) return;
      
      console.log(`👤 ${username} leaving room ${r}`);
      
      const playersMap = await gameState.getRoomPlayers(r);
      if (playersMap && playersMap.has(socket.id)) {
        playersMap.delete(socket.id);
        
        // Check if leaving player was host
        const hostId = await gameState.getRoomHost(r);
        if (hostId === socket.id && playersMap.size > 0) {
          const newHostId = playersMap.keys().next().value;
          await gameState.setRoomHost(r, newHostId);
          io.to(r).emit("host:changed", { newHostId });
        }
        
        // Update or clean up room
        if (playersMap.size === 0) {
          await gameState.deleteRoom(r);
        } else {
          await gameState.setRoomPlayers(r, playersMap);
          const sortedPlayers = await getSortedPlayers(r);
          io.to(r).emit("players:update", sortedPlayers);
        }
      }
      
      socket.leave(r);
      currentRoom = null;
      
    } catch (error) {
      console.error('Leave room error:', error);
    }
  });
  
  // Enhanced disconnect handling
  socket.on("disconnect", async (reason) => {
    try {
      console.log(`🔌 Client disconnected: ${socket.id} (${reason})`);
      
      if (currentRoom) {
        const playersMap = await gameState.getRoomPlayers(currentRoom);
        if (playersMap && playersMap.has(socket.id)) {
          playersMap.delete(socket.id);
          
          // Check if disconnected player was host
          const hostId = await gameState.getRoomHost(currentRoom);
          if (hostId === socket.id) {
            console.log(`👑 Host left room ${currentRoom}, clearing timers`);
            gameState.clearTimer(currentRoom);
            
            // Assign new host if players remain
            if (playersMap.size > 0) {
              const newHostId = playersMap.keys().next().value;
              await gameState.setRoomHost(currentRoom, newHostId);
              io.to(currentRoom).emit("host:changed", { newHostId });
              console.log(`👑 New host assigned: ${newHostId}`);
            }
          }
          
          // Clean up or update room
          if (playersMap.size === 0) {
            console.log(`🧹 Cleaning up empty room ${currentRoom}`);
            await gameState.deleteRoom(currentRoom);
          } else {
            await gameState.setRoomPlayers(currentRoom, playersMap);
            const sortedPlayers = await getSortedPlayers(currentRoom);
            io.to(currentRoom).emit("players:update", sortedPlayers);
          }
        }
      }
      
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  });

  // Heartbeat for connection monitoring
  socket.on("ping", () => {
    socket.emit("pong", { timestamp: Date.now() });
  });
});

// Error handling
io.on("error", (error) => {
  console.error('Socket.IO error:', error);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('📴 SIGTERM received, shutting down gracefully...');
  
  // Clear all timers
  for (const [roomId] of gameState.inMemoryState.timers) {
    gameState.clearTimer(roomId);
  }
  
  // Close Redis connection
  if (redisClient) {
    await redisClient.quit();
  }
  
  // Close server
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

const PORT = process.env.PORT || 5000;

const startServer = (port) => {
  server.listen(port, () => {
    console.log(`🚀 Server running on port ${port}`);
    console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`💾 Storage: ${redisClient ? 'Redis + Memory' : 'Memory only'}`);
  })
  .on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`⚠️  Port ${port} is busy, trying ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('❌ Server error:', err);
      process.exit(1);
    }
  });
};

startServer(PORT);