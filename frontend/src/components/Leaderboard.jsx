import React from "react";

export default function Leaderboard({ players }) {
  // Sort players by WPM (descending), then by accuracy (descending)
  const sortedPlayers = [...players].sort((a, b) => {
    if (b.wpm !== a.wpm) {
      return (b.wpm || 0) - (a.wpm || 0);
    }
    return (b.accuracy || 0) - (a.accuracy || 0);
  });
  
  // Get medal emoji for top 3 players
  const getMedal = (index) => {
    switch(index) {
      case 0: return "🥇";
      case 1: return "🥈";
      case 2: return "🥉";
      default: return `${index + 1}`;
    }
  };
  
  return (
    <div className="leaderboard-container">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-1">🏆 Leaderboard</h2>
        <p className="text-gray-600 text-sm">Live rankings during gameplay</p>
      </div>
      
      {sortedPlayers.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-6 text-center">
          <h3 className="font-medium text-gray-800 mb-2">👥 No Players Yet</h3>
          <p className="text-gray-600 text-sm">Join the room to start playing!</p>
          <p className="text-gray-600 text-sm">Leaderboard will update in real-time</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedPlayers.map((player, index) => (
            <div 
              key={player.username}
              className={`flex items-center justify-between p-4 rounded-lg ${
                index === 0 
                  ? "bg-yellow-50 border-l-4 border-yellow-500" 
                  : index === 1 
                    ? "bg-gray-50 border-l-4 border-gray-400" 
                    : index === 2 
                      ? "bg-amber-50 border-l-4 border-amber-700" 
                      : "bg-white border border-gray-200"
              }`}
            >
              <div className="flex items-center">
                <div className="w-8 text-center font-bold text-gray-700">
                  {getMedal(index)}
                </div>
                <div className="ml-3">
                  <div className="font-medium text-gray-800">
                    {player.username}
                  </div>
                </div>
              </div>
              <div className="flex space-x-4">
                <div className="text-center">
                  <div className="font-bold text-gray-800">{player.wpm || 0}</div>
                  <div className="text-xs text-gray-500 uppercase">WPM</div>
                </div>
                <div className="text-center">
                  <div className="font-bold text-gray-800">{player.accuracy || 0}%</div>
                  <div className="text-xs text-gray-500 uppercase">Accuracy</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      <div className="mt-6 p-4 bg-gray-50 rounded-lg text-center">
        <p className="text-gray-600 text-sm">Players: {sortedPlayers.length}</p>
        <p className="text-gray-600 text-sm">Live updates every 200ms</p>
      </div>
    </div>
  );
}