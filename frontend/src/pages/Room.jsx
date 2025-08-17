import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import socket from "../socket";
import Game from "./Game";
import Leaderboard from "../components/Leaderboard";


export default function Room() {
  const { roomId } = useParams();
  const [players, setPlayers] = useState([]);
  const [targetText] = useState("The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs. How vexingly quick daft zebras jump!");
  const [gameResults, setGameResults] = useState(null);
  const [gameStarted, setGameStarted] = useState(false);
  const username = localStorage.getItem("username") || "Anonymous";
  
  // Join room on mount
  useEffect(() => {
    socket.emit("joinRoom", { roomId, username });
    
    // Listen for player updates
    socket.on("players:update", (players) => {
      setPlayers(players);
    });
    
    // Listen for game start - this will trigger game for all players
    socket.on("game:start", ({ text, duration }) => {
      setGameResults(null);
      setGameStarted(true);
    });
    
    // Listen for game end
    socket.on("game:end", () => {
      setGameStarted(false);
    });
    
    // Listen for game stop typing (timer end)
    socket.on("game:stopTyping", () => {
      setGameStarted(false);
    });
    
    // Listen for WPM updates
    socket.on("wpm:update", ({ username, wpm, accuracy }) => {
      setPlayers(prev => prev.map(player => 
        player.username === username ? { ...player, wpm, accuracy } : player
      ));
    });
    
    return () => {
      socket.off("players:update");
      socket.off("game:start");
      socket.off("game:end");
      socket.off("game:stopTyping");
      socket.off("wpm:update");
    };
  }, [roomId, username]);
  
  // Start game handler - this will start game for all players
  const startGame = () => {
    socket.emit("startGame", { roomId, text: targetText, duration: 15 });
  };
  
  // Handle game end
  const handleGameEnd = (results) => {
    setGameResults(results);
    setGameStarted(false);
    // Send final results to server
    socket.emit("wpm:update", {
      roomId,
      username,
      wpm: results.wpm,
      accuracy: results.accuracy,
      isFinal: true
    });
  };
  
  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Main Content */}
      <div className="flex-1 p-6">
        <div className="max-w-4xl mx-auto">
          {/* Room Header */}
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h1 className="text-2xl font-bold text-gray-800">🏁 Typing Room</h1>
            <p className="text-gray-600">Room ID: {roomId}</p>
          </div>
          
          {/* Controls */}
          <div className="bg-white rounded-lg shadow p-6 mb-6 text-center">
            <button 
              className={`px-6 py-3 rounded-md text-white font-medium ${
                gameStarted 
                  ? "bg-gray-400 cursor-not-allowed" 
                  : "bg-green-500 hover:bg-green-600"
              }`}
              onClick={startGame}
              disabled={gameStarted}
            >
              {gameStarted ? "🎮 Game in Progress..." : "🚀 Start Game for All Players"}
            </button>
            
            <div className="mt-6 p-4 bg-gray-100 rounded-lg">
              <h3 className="font-medium text-gray-800 mb-2">👥 Players in Room</h3>
              <div className="text-lg font-bold text-blue-600">{players.length} players</div>
            </div>
          </div>
          
          {/* Game Section */}
          <div className="bg-white rounded-lg shadow p-6">
            <Game
              roomId={roomId}
              username={username}
              targetText={targetText}
              onGameEnd={handleGameEnd}
              gameStarted={gameStarted}
              gameResults={gameResults}
            />
          </div>
          
        </div>
      </div>
      
      {/* Sidebar */}
      <div className="w-80 bg-white p-6 border-l border-gray-200">
        <Leaderboard players={players} />
      </div>
    </div>
  );
}