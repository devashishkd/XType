import React from "react";

export default function LeaderboardPanel({ players = [] }) {
  // Use real players if available, otherwise show sample data for demo
  const samplePlayers = [
    { username: "Player1", wpm: 85, accuracy: 98, progress: 75 },
    { username: "Player2", wpm: 72, accuracy: 95, progress: 60 },
    { username: "Player3", wpm: 91, accuracy: 92, progress: 80 },
  ];

  const displayPlayers = players.length > 0 ? players : samplePlayers;
  const sortedPlayers = [...displayPlayers].sort((a, b) => {
    // Sort by WPM first, then by progress, then by accuracy
    if (b.wpm !== a.wpm) return (b.wpm || 0) - (a.wpm || 0);
    if (b.progress !== a.progress) return (b.progress || 0) - (a.progress || 0);
    return (b.accuracy || 0) - (a.accuracy || 0);
  });
  
  const maxWpm = Math.max(...sortedPlayers.map(p => p.wpm || 0), 1);

  const getRankColor = (index) => {
    if (index === 0) return 'linear-gradient(135deg, #ffd700, #ffed4e)';
    if (index === 1) return 'linear-gradient(135deg, #c0c0c0, #e5e7eb)';
    if (index === 2) return 'linear-gradient(135deg, #cd7f32, #fbbf24)';
    return 'linear-gradient(135deg, #374151, #6b7280)';
  };

  const getRankEmoji = (index) => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return `${index + 1}`;
  };

  return (
    <aside className="leaderboard-panel">
      <style jsx>{`
        .leaderboard-panel {
          min-width: 300px;
          max-width: 320px;
          background: linear-gradient(145deg, #1a1a1a, #2d2d2d);
          border-left: 1px solid #404040;
          padding: 1.5rem;
          height: 100%;
          overflow-y: auto;
          font-family: 'JetBrains Mono', 'Fira Code', monospace;
          box-shadow: inset 2px 0 8px rgba(0,0,0,0.3);
        }
        
        .leaderboard-header {
          margin-top: 0;
          margin-bottom: 1.5rem;
          color: #fbbf24;
          font-size: 1.25rem;
          font-weight: bold;
          text-align: center;
          padding-bottom: 0.75rem;
          border-bottom: 2px solid #404040;
          background: linear-gradient(90deg, #fbbf24, #f59e0b);
          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        
        .empty-state {
          text-align: center;
          color: #6b7280;
          margin-top: 3rem;
          padding: 2rem;
          border: 2px dashed #404040;
          border-radius: 0.75rem;
          background: rgba(45, 45, 45, 0.5);
        }
        
        .empty-state h3 {
          color: #9ca3af;
          margin-bottom: 1rem;
        }
        
        .players-list {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        
        .player-card {
          background: linear-gradient(145deg, #2d2d2d, #374151);
          border-radius: 1rem;
          padding: 1.25rem;
          border: 1px solid #404040;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
          box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        }
        
        .player-card:hover {
          border-color: #fbbf24;
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 8px 25px rgba(251, 191, 36, 0.15);
        }
        
        .player-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, #10b981, #fbbf24, #ef4444);
          opacity: 0.7;
        }
        
        .player-rank {
          position: absolute;
          top: -10px;
          left: -10px;
          background: ${(props) => getRankColor(props.index)};
          color: #1a1a1a;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.875rem;
          font-weight: bold;
          border: 3px solid #1a1a1a;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
          z-index: 2;
        }
        
        .player-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
          margin-top: 0.5rem;
        }
        
        .player-name {
          font-weight: bold;
          color: #e5e7eb;
          font-size: 1rem;
          max-width: 140px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        
        .player-wpm {
          color: #fbbf24;
          font-weight: bold;
          font-size: 1.125rem;
          text-shadow: 0 1px 2px rgba(0,0,0,0.3);
        }
        
        .player-stats {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem;
          margin-bottom: 1rem;
        }
        
        .stat-item {
          text-align: center;
          padding: 0.5rem;
          background: rgba(26, 26, 26, 0.8);
          border-radius: 0.5rem;
          border: 1px solid #404040;
          transition: all 0.3s ease;
        }
        
        .stat-item:hover {
          border-color: #6b7280;
          transform: scale(1.05);
        }
        
        .stat-value {
          font-size: 1rem;
          font-weight: bold;
          color: #10b981;
          text-shadow: 0 1px 2px rgba(0,0,0,0.3);
        }
        
        .stat-label {
          font-size: 0.75rem;
          color: #9ca3af;
          margin-top: 0.25rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        
        .progress-section {
          margin-top: 1rem;
        }
        
        .progress-label {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.5rem;
          font-size: 0.75rem;
          color: #9ca3af;
          font-weight: 600;
        }
        
        .progress-bar-container {
          height: 8px;
          background: #404040;
          border-radius: 4px;
          overflow: hidden;
          margin-bottom: 0.75rem;
          box-shadow: inset 0 1px 3px rgba(0,0,0,0.3);
        }
        
        .progress-bar {
          height: 100%;
          background: linear-gradient(90deg, #10b981, #34d399, #fbbf24);
          border-radius: 4px;
          transition: width 0.8s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
        }
        
        .progress-bar::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
          animation: shimmer 2s infinite;
        }
        
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        
        .wmp-bar-container {
          height: 6px;
          background: #404040;
          border-radius: 3px;
          overflow: hidden;
          margin-top: 0.5rem;
          box-shadow: inset 0 1px 2px rgba(0,0,0,0.2);
        }
        
        .wmp-bar {
          height: 100%;
          background: linear-gradient(90deg, 
            #ef4444 0%, 
            #f59e0b 30%, 
            #fbbf24 60%, 
            #10b981 100%
          );
          border-radius: 3px;
          transition: width 0.6s ease;
          position: relative;
        }
        
        .typing-indicator {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          margin-top: 0.75rem;
          padding: 0.5rem;
          background: rgba(16, 185, 129, 0.1);
          border-radius: 0.5rem;
          border: 1px solid rgba(16, 185, 129, 0.2);
        }
        
        .typing-text {
          font-size: 0.75rem;
          color: #10b981;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        
        .typing-dot {
          width: 6px;
          height: 6px;
          background: #10b981;
          border-radius: 50%;
          animation: typing 1.4s infinite ease-in-out;
          box-shadow: 0 0 4px rgba(16, 185, 129, 0.5);
        }
        
        .typing-dot:nth-child(2) {
          animation-delay: 0.2s;
        }
        
        .typing-dot:nth-child(3) {
          animation-delay: 0.4s;
        }
        
        @keyframes typing {
          0%, 80%, 100% {
            transform: scale(0.8);
            opacity: 0.5;
          }
          40% {
            transform: scale(1.2);
            opacity: 1;
          }
        }
        
        .live-badge {
          position: absolute;
          top: 0.75rem;
          right: 0.75rem;
          background: linear-gradient(135deg, #ef4444, #dc2626);
          color: white;
          font-size: 0.625rem;
          padding: 0.25rem 0.5rem;
          border-radius: 0.375rem;
          font-weight: bold;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          animation: livePulse 2s infinite;
          box-shadow: 0 2px 4px rgba(239, 68, 68, 0.3);
        }
        
        @keyframes livePulse {
          0%, 100% { 
            opacity: 1; 
            transform: scale(1);
          }
          50% { 
            opacity: 0.8; 
            transform: scale(1.05);
          }
        }
        
        .player-status {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          margin-top: 0.5rem;
          font-size: 0.75rem;
          color: #9ca3af;
        }
        
        .status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          animation: statusPulse 2s infinite;
        }
        
        .status-dot.active {
          background: #10b981;
          box-shadow: 0 0 6px rgba(16, 185, 129, 0.6);
        }
        
        .status-dot.idle {
          background: #6b7280;
        }
        
        @keyframes statusPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.6; }
        }
        
        .leaderboard-footer {
          margin-top: 2rem;
          text-align: center;
          font-size: 0.75rem;
          color: #6b7280;
          padding: 1rem;
          border-top: 1px solid #404040;
        }
        
        @media (max-width: 768px) {
          .leaderboard-panel {
            min-width: 250px;
            max-width: 280px;
            padding: 1rem;
          }
          
          .player-card {
            padding: 1rem;
          }
          
          .player-stats {
            gap: 0.5rem;
          }
        }
      `}</style>

      <h3 className="leaderboard-header">🏆 Live Leaderboard</h3>
      
      {sortedPlayers.length === 0 ? (
        <div className="empty-state">
          <h3>🎮 Ready to Race?</h3>
          <p>Waiting for players to join the typing battle!</p>
          <p style={{ fontSize: '0.875rem', marginTop: '1rem' }}>
            Start typing to see live WPM stats here
          </p>
        </div>
      ) : (
        <>
          <div className="players-list">
            {sortedPlayers.map((player, index) => (
              <div key={`${player.username}-${index}`} className="player-card">
                <div 
                  className="player-rank"
                  style={{
                    background: getRankColor(index)
                  }}
                >
                  {getRankEmoji(index)}
                </div>
                
                {(player.progress > 0 && player.progress < 100) && (
                  <div className="live-badge">LIVE</div>
                )}
                
                <div className="player-info">
                  <div className="player-name">
                    {player.username}
                    {index === 0 && <span style={{ marginLeft: '0.25rem' }}>👑</span>}
                  </div>
                  <div className="player-wpm">{player.wpm || 0} WPM</div>
                </div>
                
                <div className="player-stats">
                  <div className="stat-item">
                    <div className="stat-value">{player.accuracy || 100}%</div>
                    <div className="stat-label">accuracy</div>
                  </div>
                  <div className="stat-item">
                    <div className="stat-value">{player.progress || 0}%</div>
                    <div className="stat-label">progress</div>
                  </div>
                </div>
                
                <div className="progress-section">
                  <div className="progress-label">
                    <span>Typing Progress</span>
                    <span>{player.progress || 0}%</span>
                  </div>
                  <div className="progress-bar-container">
                    <div 
                      className="progress-bar" 
                      style={{ width: `${Math.min(player.progress || 0, 100)}%` }}
                    ></div>
                  </div>
                  
                  <div className="progress-label">
                    <span>WPM Performance</span>
                    <span>{player.wmp || 0}/{maxWpm}</span>
                  </div>
                  <div className="wmp-bar-container">
                    <div 
                      className="wmp-bar" 
                      style={{ width: `${Math.min(((player.wpm || 0) / maxWpm) * 100, 100)}%` }}
                    ></div>
                  </div>
                </div>
                
                <div className="player-status">
                  <div className={`status-dot ${(player.progress > 0 && player.progress < 100) ? 'active' : 'idle'}`}></div>
                  <span>
                    {(player.progress > 0 && player.progress < 100) ? 'Typing...' : 
                     player.progress === 100 ? 'Completed!' : 
                     'Waiting...'}
                  </span>
                </div>
                
                {(player.progress > 0 && player.progress < 100) && (
                  <div className="typing-indicator">
                    <span className="typing-text">Typing</span>
                    <div className="typing-dot"></div>
                    <div className="typing-dot"></div>
                    <div className="typing-dot"></div>
                  </div>
                )}
              </div>
            ))}
          </div>
          
          <div className="leaderboard-footer">
            <p>🚀 Live updates every 200ms</p>
            <p>Rankings update in real-time</p>
          </div>
        </>
      )}
    </aside>
  );
}