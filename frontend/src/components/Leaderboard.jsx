import React from "react";

export default function Leaderboard({ players }) {
  // Sort players by WPM (descending), then by accuracy (descending)
  const sortedPlayers = [...players].sort((a, b) => {
    if (b.wpm !== a.wpm) {
      return (b.wpm || 0) - (a.wpm || 0);
    }
    return (b.accuracy || 0) - (a.accuracy || 0);
  });
  
  // Get rank display
  const getRankDisplay = (index) => {
    if (index === 0) return '1st';
    if (index === 1) return '2nd';
    if (index === 2) return '3rd';
    return `${index + 1}th`;
  };
  
  // Get rank class
  const getRankClass = (index) => {
    if (index === 0) return 'gold';
    if (index === 1) return 'silver';
    if (index === 2) return 'bronze';
    return '';
  };
  
  return (
    <div className="leaderboard">
      <div className="mb-4">
        <h2 className="text-accent" style={{ fontSize: '1.25rem', fontWeight: '400' }}>
          leaderboard
        </h2>
        <p className="text-dim" style={{ fontSize: '0.75rem' }}>
          live rankings • {sortedPlayers.length} players
        </p>
      </div>
      
      {sortedPlayers.length === 0 ? (
        <div className="card text-center p-4">
          <div className="text-dim mb-2">no players yet</div>
          <p className="text-dim" style={{ fontSize: '0.75rem' }}>
            waiting for players to join...
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedPlayers.map((player, index) => (
            <div 
              key={player.username}
              className="leaderboard-item"
            >
              <div className="flex items-center gap-3">
                <div className={`leaderboard-rank ${getRankClass(index)}`}>
                  {getRankDisplay(index)}
                </div>
                <div className="leaderboard-name">
                  {player.username}
                  {index === 0 && player.wpm > 0 && (
                    <span className="text-accent ml-2" style={{ fontSize: '0.75rem' }}>
                      ♔
                    </span>
                  )}
                </div>
              </div>
              
              <div className="leaderboard-stats">
                <div className="leaderboard-stat">
                  <div className="leaderboard-stat-value">
                    {player.wpm || 0}
                  </div>
                  <div className="leaderboard-stat-label">wpm</div>
                </div>
                <div className="leaderboard-stat">
                  <div className="leaderboard-stat-value">
                    {player.accuracy || 0}%
                  </div>
                  <div className="leaderboard-stat-label">acc</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {sortedPlayers.length > 0 && (
        <div className="mt-4 p-3 text-center" style={{ 
          backgroundColor: 'var(--bg-color)',
          borderRadius: '0.5rem'
        }}>
          <div className="flex justify-between text-dim" style={{ fontSize: '0.75rem' }}>
            <span>avg wpm</span>
            <span className="text-bright">
              {Math.round(sortedPlayers.reduce((sum, p) => sum + (p.wpm || 0), 0) / sortedPlayers.length)}
            </span>
          </div>
          <div className="flex justify-between text-dim mt-1" style={{ fontSize: '0.75rem' }}>
            <span>avg accuracy</span>
            <span className="text-bright">
              {Math.round(sortedPlayers.reduce((sum, p) => sum + (p.accuracy || 0), 0) / sortedPlayers.length)}%
            </span>
          </div>
        </div>
      )}
      
      <div className="mt-4 text-center">
        <p className="text-dim" style={{ fontSize: '0.625rem', opacity: 0.7 }}>
          updates every 200ms during gameplay
        </p>
      </div>
    </div>
  );
}