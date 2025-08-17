import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";

export default function Dashboard() {
  const [rooms, setRooms] = useState([]);
  const [newRoom, setNewRoom] = useState("");
  const [joinName, setJoinName] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const { data } = await api.get("/rooms");
      setRooms(data);
    } catch(e) {
      setError(e.response?.data?.message || "cannot load rooms");
    }
  };

  useEffect(() => { load(); }, []);

  const createRoom = async () => {
    if (!newRoom.trim()) {
      setError("room name is required");
      return;
    }
    
    setLoading(true);
    try {
      const { data } = await api.post("/rooms", { 
        name: newRoom, 
        text: "The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs." 
      });
      setNewRoom("");
      setRooms([data, ...rooms]);
      setError(null);
    } catch(e) {
      setError(e.response?.data?.message || "cannot create room");
    } finally {
      setLoading(false);
    }
  };

  const joinRoom = async () => {
    if (!joinName.trim()) {
      setError("room name is required");
      return;
    }
    
    setLoading(true);
    try {
      const { data: allRooms } = await api.get("/rooms");
      const room = allRooms.find(r => r.name === joinName);
      
      if (!room) {
        setError("room not found");
        setLoading(false);
        return;
      }
      
      await api.put(`/rooms/${room._id}/join`);
      navigate(`/room/${room._id}`);
    } catch(e) {
      setError(e.response?.data?.message || "cannot join room");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e, action) => {
    if (e.key === 'Enter' && !loading) {
      action();
    }
  };

  return (
    <div className="fade-in" style={{ paddingTop: '2rem' }}>
      <div className="text-center mb-4">
        <h1 className="text-accent mb-2" style={{ fontSize: '2rem', fontWeight: '300' }}>
          dashboard
        </h1>
        <p className="text-dim">create or join a typing room</p>
      </div>

      {error && (
        <div className="mb-4 p-3 text-center" style={{ 
          backgroundColor: 'var(--error-extra-color)',
          borderRadius: '0.5rem',
          color: 'var(--error-color)',
          fontSize: '0.875rem',
          maxWidth: '600px',
          margin: '0 auto 2rem'
        }}>
          {error}
        </div>
      )}

      <div className="grid gap-4" style={{ 
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        maxWidth: '900px',
        margin: '0 auto'
      }}>
        {/* Create Room Card */}
        <div className="card">
          <h3 className="text-bright mb-3" style={{ fontSize: '1.125rem', fontWeight: '400' }}>
            create room
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="room name"
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              onKeyPress={(e) => handleKeyPress(e, createRoom)}
              className="input flex-1"
              disabled={loading}
              style={{ fontSize: '0.875rem' }}
            />
            <button
              onClick={createRoom}
              disabled={!newRoom.trim() || loading}
              className="btn btn-primary"
              style={{ minWidth: '80px' }}
            >
              create
            </button>
          </div>
          <p className="text-dim mt-2" style={{ fontSize: '0.75rem' }}>
            create a new room and invite others
          </p>
        </div>

        {/* Join Room Card */}
        <div className="card">
          <h3 className="text-bright mb-3" style={{ fontSize: '1.125rem', fontWeight: '400' }}>
            join room
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="room name"
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              onKeyPress={(e) => handleKeyPress(e, joinRoom)}
              className="input flex-1"
              disabled={loading}
              style={{ fontSize: '0.875rem' }}
            />
            <button
              onClick={joinRoom}
              disabled={!joinName.trim() || loading}
              className="btn btn-primary"
              style={{ minWidth: '80px' }}
            >
              join
            </button>
          </div>
          <p className="text-dim mt-2" style={{ fontSize: '0.75rem' }}>
            enter room name to join
          </p>
        </div>
      </div>

      {/* Available Rooms */}
      <div className="mt-4" style={{ maxWidth: '900px', margin: '3rem auto 0' }}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-bright" style={{ fontSize: '1.125rem', fontWeight: '400' }}>
            available rooms
          </h3>
          <button 
            onClick={load} 
            className="btn btn-ghost btn-icon"
            title="refresh rooms"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
            </svg>
          </button>
        </div>
        
        {rooms.length > 0 ? (
          <div className="grid gap-2" style={{ 
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))'
          }}>
            {rooms.map((room) => (
              <button
                key={room._id}
                onClick={() => navigate(`/room/${room._id}`)}
                className="card p-3 text-left hover:border-color"
                style={{ 
                  cursor: 'pointer',
                  transition: 'all var(--transition-speed) var(--transition-smooth)'
                }}
              >
                <div className="text-bright mb-1" style={{ fontSize: '0.875rem' }}>
                  {room.name}
                </div>
                <div className="text-dim" style={{ fontSize: '0.75rem' }}>
                  {room.players?.length || 0} players
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="card text-center p-4">
            <p className="text-dim">no rooms available</p>
            <p className="text-dim mt-1" style={{ fontSize: '0.875rem' }}>
              create a room to start typing
            </p>
          </div>
        )}
      </div>

      {/* Quick Stats */}
      <div className="mt-4" style={{ maxWidth: '900px', margin: '3rem auto 0' }}>
        <h3 className="text-bright mb-3" style={{ fontSize: '1.125rem', fontWeight: '400' }}>
          quick tips
        </h3>
        <div className="grid gap-3" style={{ 
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))'
        }}>
          <div className="card p-3">
            <div className="text-accent mb-1" style={{ fontSize: '0.875rem' }}>
              practice daily
            </div>
            <p className="text-dim" style={{ fontSize: '0.75rem' }}>
              consistency is key to improving your typing speed
            </p>
          </div>
          <div className="card p-3">
            <div className="text-accent mb-1" style={{ fontSize: '0.875rem' }}>
              focus on accuracy
            </div>
            <p className="text-dim" style={{ fontSize: '0.75rem' }}>
              speed comes naturally with accurate typing
            </p>
          </div>
          <div className="card p-3">
            <div className="text-accent mb-1" style={{ fontSize: '0.875rem' }}>
              proper posture
            </div>
            <p className="text-dim" style={{ fontSize: '0.75rem' }}>
              maintain good posture for comfortable typing
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
