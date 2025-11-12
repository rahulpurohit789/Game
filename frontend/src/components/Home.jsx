import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaUsers, FaPlus, FaSignOutAlt, FaHandRock } from 'react-icons/fa';
import { getSocket, disconnectSocket } from '../lib/socket';
import { authClient } from '../lib/authClient';

function Home() {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isFindingMatch, setIsFindingMatch] = useState(false);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Check SDK authentication
    if (authClient.isAuthenticated()) {
      setIsLoggedIn(true);
      
      // Get token from SDK session or use legacy token
      // Note: Don't overwrite userId with SDK username - keep backend userId if it exists
      // SDK username is different from backend MongoDB ObjectId
      const backendUserId = localStorage.getItem('userId');
      if (!backendUserId) {
        console.warn('No backend userId found - user may need to login via backend first');
      }
      
      // Check if we have a backend token for socket connection
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No backend token found. Socket connection requires backend JWT token.');
        console.warn('Please log in via /login page to get a backend token, or use SDK login which should provide one.');
        // You might want to redirect to login or show a message
        // For now, we'll try to connect anyway and see what happens
      }
      
      const newSocket = getSocket();
      setSocket(newSocket);
      
      if (!newSocket) {
        console.error('Failed to create socket - no token available');
        alert('Socket connection requires authentication. Please log in via the login page first.');
        return;
      }

      if (newSocket) {
        newSocket.on('connect', () => {
          console.log('Connected to server:', newSocket.id);
          console.log('Socket is now ready for events');
        });

        newSocket.on('connect_error', (err) => {
          console.error('Connection error:', err.message);
          if (err.message.includes('Authentication error')) {
            console.error('Authentication failed - token may be missing or invalid');
            alert('Authentication error. Please log in again.');
            handleLogout();
          }
        });
        
        newSocket.on('error', ({ message }) => {
          console.error('Socket error:', message);
          setIsFindingMatch(false);
          alert(message || 'An error occurred');
        });
        
        newSocket.on('room-created', ({ roomId, sessionId }) => {
          console.log('Room created:', roomId, 'Session:', sessionId);
          if (sessionId) {
            sessionStorage.setItem('sessionId', sessionId);
          }
          navigate(`/game/${roomId}`);
        });
        
        newSocket.on('match-found', ({ roomId, players, sessionId }) => {
          console.log('Match found! Room:', roomId, 'Players:', players, 'Session:', sessionId);
          setIsFindingMatch(false);
          // Store session ID and game info
          if (sessionId) {
            sessionStorage.setItem('sessionId', sessionId);
          }
          sessionStorage.setItem('inGame', roomId);
          // Navigate to game room
          navigate(`/game/${roomId}`);
        });
        
        newSocket.on('waiting-for-match', () => {
          console.log('Waiting for opponent...');
          setIsFindingMatch(true);
        });
      }
      
      return () => {
        if (newSocket) {
          newSocket.off('connect');
          newSocket.off('connect_error');
          newSocket.off('room-created');
          newSocket.off('match-found');
          newSocket.off('waiting-for-match');
        }
      };
    } else {
      navigate('/game-selection');
    }
  }, [navigate]);

  const checkCoinBalance = () => {
    if (!authClient.isAuthenticated()) {
      return false;
    }
    
    try {
      const user = authClient.getCurrentUser();
      const requiredCoins = 100; // Minimum coins required to play
      const userBalance = user?.balance || 0;
      
      if (userBalance < requiredCoins) {
        alert(`Insufficient game coins! You need at least ${requiredCoins} coins to play. Your current balance: ${userBalance} coins.`);
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Error checking coin balance:', error);
      alert('Unable to check coin balance. Please try again.');
      return false;
    }
  };

  const handleCreateRoom = async () => {
    if (socket && authClient.isAuthenticated()) {
      // Check if user has enough coins before creating room
      if (!checkCoinBalance()) {
        return;
      }
      
      try {
        console.log('Creating private room...');
        // Create session via SDK
        const gameId = 'rock-paper-scissors';
        const sessionResponse = await authClient.createSession(gameId);
        console.log('Session created:', sessionResponse.sessionId);
        
        // Store session ID
        sessionStorage.setItem('sessionId', sessionResponse.sessionId);
        
        // Emit create-room with session ID
        socket.emit('create-room', { sessionId: sessionResponse.sessionId });
      } catch (error) {
        console.error('Failed to create session:', error);
        alert('Failed to create room: ' + error.message);
      }
    }
  };
  
  const handleFindMatch = async () => {
    console.log('handleFindMatch called', { socket: !!socket, socketConnected: socket?.connected, isAuthenticated: authClient.isAuthenticated() });
    
    if (!authClient.isAuthenticated()) {
      alert('Please log in first');
      return;
    }
    
    // Check if user has enough coins before finding match
    if (!checkCoinBalance()) {
      return;
    }
    
    if (!socket) {
      console.error('Socket not available');
      alert('Connection error. Please refresh the page.');
      return;
    }
    
    if (!socket.connected) {
      console.error('Socket not connected');
      alert('Connecting to server... Please wait and try again.');
      return;
    }
    
    try {
      console.log('Finding random match...');
      setIsFindingMatch(true);
      
      // Don't create session here - session will be created by backend when match is found
      // Just join the matchmaking queue
      socket.emit('find-random-match');
      console.log('Emitted find-random-match event (no session created yet)');
    } catch (error) {
      console.error('Failed to find match:', error);
      setIsFindingMatch(false);
      alert('Failed to find match: ' + error.message);
    }
  };
  
  const handleLogout = async () => {
    try {
      if (authClient.isAuthenticated()) {
        await authClient.logout();
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    sessionStorage.clear();
    setIsLoggedIn(false);
    disconnectSocket();
    setSocket(null);
    navigate('/game-selection');
  };

  // --- Render Login/Signup buttons ---
  if (!isLoggedIn) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
        <FaHandRock className="text-accent-light text-7xl mb-6" />
        <h1 className="text-5xl font-bold mb-4">Rock Paper Scissors</h1>
        <p className="text-lg text-slate-400 mb-10 max-w-md">
          Please log in to play.
        </p>
        <div className="flex gap-4">
          <button
            onClick={() => navigate('/game-selection')}
            className="px-6 py-3 bg-accent text-white font-semibold rounded-lg text-lg 
                       hover:bg-accent-dark shadow-lg transition-transform hover:scale-105"
          >
            Go to Login
          </button>
        </div>
      </main>
    );
  }

  // --- Render Lobby ---
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-5xl font-bold mb-12">Main Lobby</h1>
      {isFindingMatch ? (
        <div className="flex flex-col items-center gap-4">
          <div className="text-2xl text-accent-light animate-pulse">
            Waiting for opponent...
          </div>
          <button
            onClick={() => {
              if (socket) {
                socket.emit('cancel-match-search');
              }
              setIsFindingMatch(false);
            }}
            className="px-4 py-2 text-sm bg-surface-medium rounded-lg hover:bg-surface-dark"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-6 w-full max-w-sm">
          <button
            onClick={handleFindMatch}
            className="flex items-center justify-center gap-3 px-8 py-4 bg-accent text-white font-bold rounded-lg text-2xl 
                       transition-all duration-150 hover:bg-accent-dark active:scale-95 shadow-lg hover:shadow-indigo-500/50"
          >
            <FaUsers />
            Find Random Match
          </button>
          <button
            onClick={handleCreateRoom}
            className="flex items-center justify-center gap-3 px-8 py-4 bg-transparent border-2 border-accent text-accent-light 
                       font-bold rounded-lg text-2xl transition-all duration-150 hover:bg-accent/20 active:scale-95"
          >
            <FaPlus />
            Create Private Room
          </button>
        </div>
      )}
      <button
        onClick={handleLogout}
        className="absolute top-6 right-6 flex items-center gap-2 px-4 py-2 bg-danger text-white 
                   rounded-lg hover:opacity-90 transition-all text-sm font-medium"
      >
        <FaSignOutAlt />
        Logout
      </button>
    </main>
  );
}

export default Home;

