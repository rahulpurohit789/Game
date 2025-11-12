import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaSignOutAlt, FaGamepad, FaHandRock } from 'react-icons/fa';
import { authClient } from '../lib/authClient';

function GameSelection() {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Check if user is authenticated via SDK
    setIsLoggedIn(authClient.isAuthenticated());
  }, []);

  const handlePlayRockPaperScissors = async () => {
    try {
      setIsLoading(true);
      
      // Check if already authenticated
      if (!authClient.isAuthenticated()) {
        // Show SDK login modal
        await authClient.login();
        setIsLoggedIn(true);
      }
      
      // User is now authenticated, proceed to lobby
      navigate('/');
    } catch (error) {
      console.error('Login failed:', error);
      if (error.message !== 'Login cancelled by user') {
        alert('Login failed: ' + error.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      if (authClient.isAuthenticated()) {
        await authClient.logout();
      }
      localStorage.removeItem('token');
      localStorage.removeItem('userId');
      sessionStorage.clear();
      setIsLoggedIn(false);
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
      // Still clear local storage and redirect
      localStorage.removeItem('token');
      localStorage.removeItem('userId');
      sessionStorage.clear();
      navigate('/login');
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="flex flex-col items-center gap-8 w-full max-w-md">
        <FaGamepad className="text-accent-light text-7xl mb-2" />
        <h1 className="text-4xl font-bold mb-4">Choose a Game</h1>
        <p className="text-lg text-slate-400 mb-6 text-center max-w-md">
          Select a game to start playing
        </p>
        
        <div className="flex flex-col gap-6 w-full">
          <button
            onClick={handlePlayRockPaperScissors}
            disabled={isLoading}
            className="flex items-center justify-center gap-3 px-8 py-4 bg-accent text-white font-bold rounded-lg text-xl 
                       transition-all duration-150 hover:bg-accent-dark active:scale-95 shadow-lg hover:shadow-indigo-500/50
                       disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <span className="animate-pulse">Loading...</span>
            ) : (
              <>
                <FaHandRock className="text-xl" />
                Rock Paper Scissors
              </>
            )}
          </button>
        </div>
      </div>
      
      {isLoggedIn && (
        <button
          onClick={handleLogout}
          className="absolute top-6 right-6 flex items-center gap-2 px-4 py-2 bg-danger text-white 
                     rounded-lg hover:opacity-90 transition-all text-sm font-medium"
        >
          <FaSignOutAlt />
          Logout
        </button>
      )}
    </main>
  );
}

export default GameSelection;

