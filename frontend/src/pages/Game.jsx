import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import socket from "../socket";
import LeaderboardPanel from "../components/LeaderboardPanel";

export default function Game() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const username = localStorage.getItem("username") || "Anonymous";
  
  // Game state
  const [targetText, setTargetText] = useState("");
  const [gameDuration, setGameDuration] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isGameActive, setIsGameActive] = useState(false);
  const [input, setInput] = useState("");
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [errors, setErrors] = useState(0);
  const [progress, setProgress] = useState(0);
  const [players, setPlayers] = useState([]);
  const [gameEnded, setGameEnded] = useState(false);
  const [finalResults, setFinalResults] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [isCountingDown, setIsCountingDown] = useState(false);
  
  // Refs
  const typingAreaRef = useRef(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const countdownRef = useRef(null);
  
  // Initialize game from stored data
  useEffect(() => {
    const gameData = localStorage.getItem("gameData");
    if (gameData) {
      const { text, duration } = JSON.parse(gameData);
      setTargetText(text || "The quick brown fox jumps over the lazy dog.");
      setGameDuration(duration || 60);
      setTimeLeft(duration || 60);
      // Start countdown
      setTimeout(() => startCountdown(), 500);
    }
    
    // Join room for updates
    socket.emit("joinRoom", { roomId, username });
  }, [roomId]);
  
  // Socket listeners
  useEffect(() => {
    // Listen for player updates
    socket.on("players:update", (updatedPlayers) => {
      setPlayers(updatedPlayers);
      // Check if current user is host
      setIsHost(updatedPlayers.length > 0 && updatedPlayers[0].username === username);
    });
    
    // Listen for game restart
    socket.on("game:restart", ({ text, duration }) => {
      setTargetText(text);
      setGameDuration(duration);
      setTimeLeft(duration);
      setGameEnded(false);
      setFinalResults(null);
      setTimeout(() => startCountdown(), 500);
    });
    
    // Listen for game stop
    socket.on("game:stopTyping", () => {
      endGame();
    });
    
    return () => {
      socket.off("players:update");
      socket.off("game:restart");
      socket.off("game:stopTyping");
    };
  }, []);
  
  // Start countdown before game
  const startCountdown = () => {
    // Clear any existing countdown
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
    }
    
    // Reset game state
    setInput("");
    setWpm(0);
    setAccuracy(100);
    setErrors(0);
    setProgress(0);
    setTimeLeft(gameDuration);
    setGameEnded(false);
    setFinalResults(null);
    setIsGameActive(false);
    
    // Start countdown
    setCountdown(5);
    setIsCountingDown(true);
    
    countdownRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownRef.current);
          setIsCountingDown(false);
          startGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };
  
  // Start the game
  const startGame = () => {
    // Reset game state
    setInput("");
    setWpm(0);
    setAccuracy(100);
    setErrors(0);
    setProgress(0);
    setTimeLeft(gameDuration);
    setGameEnded(false);
    setFinalResults(null);
    
    // Start game
    setIsGameActive(true);
    startTimeRef.current = Date.now();
    
    // Focus typing area
    if (typingAreaRef.current) {
      typingAreaRef.current.focus();
    }
    
    // Start timer
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          endGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };
  
  // End the game
  const endGame = () => {
    clearInterval(timerRef.current);
    clearInterval(countdownRef.current);
    setIsGameActive(false);
    setGameEnded(true);
    setIsCountingDown(false);
    
    // Calculate final results
    const results = {
      wpm,
      accuracy,
      errors,
      completed: input === targetText,
      progress
    };
    setFinalResults(results);
    
    // Send final update
    socket.emit("wpm:update", {
      roomId,
      username,
      wpm,
      accuracy,
      progress,
      isFinal: true
    });
  };
  
  // Handle keyboard input
  const handleKeyDown = (e) => {
    if (!isGameActive) return;
    
    // Handle backspace
    if (e.key === "Backspace") {
      e.preventDefault();
      if (input.length > 0) {
        const newInput = input.slice(0, -1);
        updateGameState(newInput);
      }
      return;
    }
    
    // Handle regular character input
    if (e.key.length === 1) {
      e.preventDefault();
      
      // Prevent typing beyond text length
      if (input.length >= targetText.length) return;
      
      const newInput = input + e.key;
      updateGameState(newInput);
    }
  };
  
  // Update game state based on input
  const updateGameState = (value) => {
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
      const timeElapsed = (Date.now() - startTimeRef.current) / 60000;
      if (timeElapsed > 0) {
        const wordsTyped = value.trim().split(' ').filter(w => w.length > 0).length;
        const newWpm = Math.round(wordsTyped / timeElapsed);
        setWpm(newWpm);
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
    
    // Send update to server
    if (isGameActive) {
      socket.emit("wpm:update", {
        roomId,
        username,
        wpm,
        accuracy: accuracy,
        progress: newProgress
      });
    }
    
    // Check if completed
    if (value === targetText) {
      endGame();
    }
  };
  
  // Restart game (host only)
  const restartGame = () => {
    socket.emit("restartGame", { 
      roomId, 
      text: targetText, 
      duration: gameDuration 
    });
  };
  
  // Return to dashboard
  const returnToDashboard = () => {
    navigate('/dashboard');
  };
  
  // Render text with highlighting
  const renderText = () => {
    const chars = targetText.split('');
    return chars.map((char, index) => {
      let className = 'letter';
      
      if (index < input.length) {
        className += input[index] === char ? ' correct' : ' incorrect';
      } else if (index === input.length) {
        className += ' current';
      }
      
      return (
        <span key={index} className={className}>
          {char}
        </span>
      );
    });
  };
  
  return (
    <div className="fade-in">
      <div className="flex gap-4" style={{ minHeight: 'calc(100vh - 100px)' }}>
        {/* Left Side - Typing Area */}
        <div className="flex-1">
          {/* Game Header */}
          <div className="card mb-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-accent mb-1" style={{ fontSize: '1.5rem', fontWeight: '400' }}>
                  typing test
                </h1>
                <p className="text-dim" style={{ fontSize: '0.875rem' }}>
                  room: <span className="text-bright font-mono">{roomId}</span>
                </p>
              </div>
              <div className="flex items-center gap-4">
                {!gameEnded && (
                  <div className="text-center">
                    <div className="text-accent" style={{ fontSize: '2rem', fontWeight: '600' }}>
                      {timeLeft}
                    </div>
                    <div className="text-dim" style={{ fontSize: '0.75rem' }}>seconds</div>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Game Content */}
          {isCountingDown ? (
            /* Countdown Display */
            <div className="card" style={{
              maxWidth: '700px',
              margin: '0 auto',
              padding: '4rem 2rem',
              textAlign: 'center'
            }}>
              <h2 className="text-dim mb-4" style={{ fontSize: '1.5rem', fontWeight: '300' }}>
                The game starts in
              </h2>
              <div className="text-accent" style={{
                fontSize: '6rem',
                fontWeight: '700',
                lineHeight: '1',
                marginBottom: '1rem'
              }}>
                {countdown}
              </div>
              <p className="text-dim" style={{ fontSize: '1rem' }}>
                seconds
              </p>
              <div className="mt-6">
                <p className="text-dim" style={{ fontSize: '0.875rem' }}>
                  Get ready to type!
                </p>
              </div>
            </div>
          ) : !gameEnded ? (
            <>
              {/* Stats Bar */}
              <div className="stats justify-center mb-4">
                <div className="stat">
                  <div className="stat-value">{wpm}</div>
                  <div className="stat-label">wpm</div>
                </div>
                <div className="stat">
                  <div className="stat-value">{accuracy}%</div>
                  <div className="stat-label">accuracy</div>
                </div>
                <div className="stat">
                  <div className="stat-value text-error">{errors}</div>
                  <div className="stat-label">errors</div>
                </div>
                <div className="stat">
                  <div className="stat-value text-accent">{progress}%</div>
                  <div className="stat-label">progress</div>
                </div>
              </div>
              
              {/* Progress Bar */}
              <div className="progress-bar mb-4">
                <div className="progress-fill" style={{ width: `${progress}%` }}></div>
              </div>
              
              {/* Typing Area */}
              <div 
                ref={typingAreaRef}
                tabIndex={0}
                className="typing-test card"
                onKeyDown={handleKeyDown}
                onClick={() => typingAreaRef.current?.focus()}
                style={{
                  cursor: 'text',
                  minHeight: '200px',
                  padding: '2rem',
                  outline: 'none',
                  userSelect: 'none',
                  fontSize: '1.25rem',
                  lineHeight: '2rem'
                }}
              >
                {renderText()}
              </div>
              
              <div className="text-center mt-3">
                <p className="text-dim" style={{ fontSize: '0.875rem' }}>
                  {isGameActive ? 'type the text above' : 'click to focus'}
                </p>
              </div>
            </>
          ) : (
            /* Results Display */
            <div className="card" style={{ maxWidth: '700px', margin: '0 auto' }}>
              <h2 className="text-accent mb-4 text-center" style={{ fontSize: '2rem', fontWeight: '300' }}>
                test complete
              </h2>
              
              <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <div className="card p-4 text-center">
                  <div className="text-accent" style={{ fontSize: '3rem', fontWeight: '600' }}>
                    {finalResults?.wpm || 0}
                  </div>
                  <div className="text-dim" style={{ fontSize: '0.875rem' }}>
                    words per minute
                  </div>
                </div>
                
                <div className="card p-4 text-center">
                  <div className="text-bright" style={{ fontSize: '3rem', fontWeight: '600' }}>
                    {finalResults?.accuracy || 0}%
                  </div>
                  <div className="text-dim" style={{ fontSize: '0.875rem' }}>
                    accuracy
                  </div>
                </div>
                
                <div className="card p-4 text-center">
                  <div className="text-error" style={{ fontSize: '3rem', fontWeight: '600' }}>
                    {finalResults?.errors || 0}
                  </div>
                  <div className="text-dim" style={{ fontSize: '0.875rem' }}>
                    mistakes
                  </div>
                </div>
                
                <div className="card p-4 text-center">
                  <div style={{ 
                    fontSize: '3rem', 
                    fontWeight: '600',
                    color: finalResults?.completed ? 'var(--success)' : 'var(--warning)'
                  }}>
                    {finalResults?.completed ? '✓' : '○'}
                  </div>
                  <div className="text-dim" style={{ fontSize: '0.875rem' }}>
                    {finalResults?.completed ? 'completed' : 'incomplete'}
                  </div>
                </div>
              </div>
              
              {finalResults?.completed && (
                <div className="text-center mt-4 p-3" style={{ 
                  backgroundColor: 'var(--sub-alt-color)',
                  borderRadius: '0.5rem'
                }}>
                  <p className="text-accent" style={{ fontSize: '1.125rem' }}>
                    congratulations!
                  </p>
                  <p className="text-dim" style={{ fontSize: '0.875rem' }}>
                    you completed the entire text
                  </p>
                </div>
              )}
              
              {/* Action Buttons */}
              <div className="flex gap-3 justify-center mt-6">
                {isHost && (
                  <button 
                    className="btn btn-primary"
                    onClick={restartGame}
                    style={{ minWidth: '150px' }}
                  >
                    restart game
                  </button>
                )}
                <button 
                  className="btn btn-ghost"
                  onClick={returnToDashboard}
                  style={{ minWidth: '150px' }}
                >
                  return to dashboard
                </button>
              </div>
              
              {!isHost && (
                <div className="text-center mt-3">
                  <p className="text-dim" style={{ fontSize: '0.75rem' }}>
                    waiting for host to restart the game
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Right Side - Leaderboard */}
        <div style={{ width: '350px' }}>
          <LeaderboardPanel players={players} currentUser={username} />
        </div>
      </div>
    </div>
  );
}