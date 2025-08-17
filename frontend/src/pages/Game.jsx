import React, { useState, useEffect, useRef } from "react";
import socket from "../socket";

export default function Game({ roomId, username, targetText, onGameEnd, gameStarted, gameResults }) {
  // Game state
  const [timeLeft, setTimeLeft] = useState(15); // 15 seconds game
  const [isGameActive, setIsGameActive] = useState(false);
  const [input, setInput] = useState("");
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [errors, setErrors] = useState(0);
  const [progress, setProgress] = useState(0);
  const [typingEffect, setTypingEffect] = useState(false);
  
  // Refs
  const inputRef = useRef(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  
  // Start the game
  const startGame = () => {
    // Reset game state
    setInput("");
    setWpm(0);
    setAccuracy(100);
    setErrors(0);
    setProgress(0);
    setTypingEffect(false);
    setTimeLeft(15);
    
    // Start game
    setIsGameActive(true);
    startTimeRef.current = Date.now();
    
    // Start timer
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Game ended
          clearInterval(timerRef.current);
          setIsGameActive(false);
          onGameEnd({ wpm, accuracy, errors });
          // Notify server that game ended
          socket.emit("game:end", { roomId });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };
  
  // Handle input change
  const handleInputChange = (e) => {
    if (!isGameActive) return;
    
    const value = e.target.value;
    
    // Prevent typing beyond text length
    if (value.length > targetText.length) return;
    
    // Add typing effect
    setTypingEffect(true);
    setTimeout(() => setTypingEffect(false), 100);
    
    // Count errors
    let newErrors = 0;
    for (let i = 0; i < value.length; i++) {
      if (value[i] !== targetText[i]) newErrors++;
    }
    setErrors(newErrors);
    
    // Calculate progress
    const newProgress = Math.min(100, Math.round((value.length / targetText.length) * 100));
    setProgress(newProgress);
    
    // Calculate WPM
    if (startTimeRef.current) {
      const timeElapsed = (Date.now() - startTimeRef.current) / 60000; // in minutes
      if (timeElapsed > 0) {
        const wordsTyped = value.length / 5; // standard word is 5 characters
        const newWpm = Math.round(wordsTyped / timeElapsed);
        setWpm(newWpm);
        
        // Send WPM update to server only if game is still active
        if (isGameActive) {
          socket.emit("wpm:update", {
            roomId,
            username,
            wpm: newWpm,
            accuracy: Math.round((value.length - newErrors) / value.length * 100) || 100
          });
        }
      }
    }
    
    // Calculate accuracy
    if (value.length > 0) {
      const correctChars = value.split('').reduce((acc, char, index) => {
        return char === targetText[index] ? acc + 1 : acc;
      }, 0);
      const newAccuracy = Math.round((correctChars / value.length) * 100);
      setAccuracy(newAccuracy);
    } else {
      setAccuracy(100);
    }
    
    setInput(value);
    
    // Check if completed
    if (value === targetText) {
      clearInterval(timerRef.current);
      setIsGameActive(false);
      onGameEnd({ wpm, accuracy, errors, completed: true });
      // Notify server that game ended
      socket.emit("game:end", { roomId });
    }
  };
  
  // Start game when gameStarted prop changes to true
  useEffect(() => {
    if (gameStarted) {
      startGame();
    }
  }, [gameStarted]);
  
  // Focus input when game starts
  useEffect(() => {
    if (isGameActive && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isGameActive]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);
  
  return (
    <div className="game-container">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-800">Room: {roomId}</h1>
        <p className="text-gray-600">Welcome, {username}!</p>
      </div>
      
      {!isGameActive && timeLeft === 15 && (
        <div className="bg-gray-50 rounded-lg p-6 text-center mb-6">
          <h2 className="text-lg font-medium text-gray-800 mb-2">🎮 Waiting to Start</h2>
          <p className="text-gray-600">The host will start the game for all players</p>
          <p className="text-gray-600">Get ready to type!</p>
        </div>
      )}
      
      {isGameActive && (
        <div>
          <div className={`grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 p-4 rounded-lg ${
            typingEffect ? "bg-blue-100" : "bg-white border border-gray-200"
          }`}>
            <div className="text-center">
              <div className={`text-2xl font-bold ${
                timeLeft <= 5 ? "text-red-600" : "text-gray-800"
              }`}>
                {timeLeft}s
              </div>
              <div className="text-xs text-gray-500 uppercase">Time Left</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-800">{wpm}</div>
              <div className="text-xs text-gray-500 uppercase">WPM</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-800">{accuracy}%</div>
              <div className="text-xs text-gray-500 uppercase">Accuracy</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-800">{errors}</div>
              <div className="text-xs text-gray-500 uppercase">Errors</div>
            </div>
          </div>
          
          <div className={`p-6 rounded-lg mb-6 ${
            typingEffect ? "bg-blue-50 border border-blue-200" : "bg-gray-50 border border-gray-200"
          }`}>
            <div className="text-lg leading-relaxed font-mono min-h-[100px]">
              {targetText.split("").map((char, index) => {
                let className = "";
                if (index < input.length) {
                  className = input[index] === char ? "text-green-600" : "text-red-600 underline";
                } else if (index === input.length) {
                  className = "bg-yellow-300";
                }
                
                return (
                  <span 
                    key={index} 
                    className={className}
                  >
                    {char}
                  </span>
                );
              })}
            </div>
          </div>
          
          <div className="mb-6">
            <input
              ref={inputRef}
              className="w-full p-4 text-lg border-2 border-blue-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={input}
              onChange={handleInputChange}
              disabled={!isGameActive}
              placeholder="Start typing here when the game begins..."
            />
          </div>
          
          <div className="mb-6">
            <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-500 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}
      
      {/* Your Performance - Display after game ends */}
      {!isGameActive && timeLeft < 15 && (
        <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-lg p-6 border border-blue-200 mt-6">
          <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Your Performance</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-white rounded-lg shadow-sm">
              <div className="text-3xl font-bold text-blue-600">{wpm}</div>
              <div className="text-sm text-gray-600 uppercase tracking-wider">Words Per Minute</div>
            </div>
            <div className="text-center p-4 bg-white rounded-lg shadow-sm">
              <div className="text-3xl font-bold text-green-600">{accuracy}%</div>
              <div className="text-sm text-gray-600 uppercase tracking-wider">Accuracy</div>
            </div>
            <div className="text-center p-4 bg-white rounded-lg shadow-sm">
              <div className="text-3xl font-bold text-red-600">{errors}</div>
              <div className="text-sm text-gray-600 uppercase tracking-wider">Errors</div>
            </div>
          </div>
          {gameResults && gameResults.completed && (
            <div className="mt-4 text-center text-green-700 font-medium bg-green-50 p-3 rounded-lg">
              🎉 Congratulations! You completed the text!
            </div>
          )}
          <div className="mt-4 text-center text-gray-600 text-sm">
            Check the leaderboard to see how you ranked against other players
          </div>
        </div>
      )}
    </div>
  );
}