import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FaHandRock, FaHandPaper, FaHandScissors, FaTrophy, FaTimesCircle, FaSpinner } from 'react-icons/fa';
import { getSocket } from '../lib/socket';
import { authClient } from '../lib/authClient';

const ROUND_TIME = 8000;

function GameRoom() {
  const navigate = useNavigate();
  const { roomId } = useParams();
  
  const [socket, setSocket] = useState(null);
  const [myUserId, setMyUserId] = useState(null);

  const [players, setPlayers] = useState([]);
  const [scores, setScores] = useState([0, 0]);
  const [round, setRound] = useState(0);
  const [myMove, setMyMove] = useState(null);
  const [opponentMove, setOpponentMove] = useState(null);
  const [roundResult, setRoundResult] = useState(null);
  const [gameOver, setGameOver] = useState(null);
  const [timer, setTimer] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [postRoundTimer, setPostRoundTimer] = useState(null);

  // Use ref to store latest values without triggering re-renders
  const playersRef = useRef([]);
  const myUserIdRef = useRef(null);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    myUserIdRef.current = myUserId;
  }, [myUserId]);

  const myPlayerIndex = players.findIndex((p) => p.id === myUserId);
  const opponentPlayerIndex = myPlayerIndex === 0 ? 1 : 0;

  useEffect(() => {
    // Get backend userId from localStorage (set when logging in via backend)
    // This is the MongoDB ObjectId, not the SDK username
    const userId = localStorage.getItem('userId');
    if (!userId) {
      console.warn('No backend userId found in localStorage');
      navigate('/game-selection');
      return;
    }
    setMyUserId(userId);
    myUserIdRef.current = userId;
    console.log('GameRoom: Using backend userId:', userId);
    
    const existingSocket = getSocket();
    if (!existingSocket) {
      navigate('/game-selection');
      return;
    }
    setSocket(existingSocket);
  }, [navigate]);

  useEffect(() => {
    if (!socket || !roomId || !myUserId) return;

    console.log('Setting up game room listeners for room:', roomId);

    // Check if coming from matchmaking
    const fromMatchmaking = sessionStorage.getItem('inGame') === roomId;
    console.log('From matchmaking?', fromMatchmaking);
    
    // If NOT from matchmaking, join the room
    if (!fromMatchmaking) {
      console.log('Emitting join-room for:', roomId);
      socket.emit('join-room', { roomId });
    } else {
      // If from matchmaking, we're already in the room, so just mark as ready
      console.log('Already in room from matchmaking');
      setIsLoading(false);
    }

    const handleConnectError = (err) => {
      console.error('Connection error:', err.message);
      if (err.message.includes('Authentication error')) {
        localStorage.removeItem('token');
        localStorage.removeItem('userId');
        navigate('/login');
      }
    };

    const handleGameStart = async ({ players, sessionId, myPlayerIndex, myUserId: backendMyUserId }) => {
      console.log('\n=== Game Start Event ===');
      console.log('Players:', players);
      console.log('Session:', sessionId);
      console.log('Backend says myPlayerIndex:', myPlayerIndex);
      console.log('Backend says myUserId:', backendMyUserId);
      
      // Use the playerIndex directly from backend (most reliable)
      if (myPlayerIndex !== undefined && myPlayerIndex !== null) {
        console.log('✅ Using playerIndex from backend:', myPlayerIndex);
        const myPlayer = players[myPlayerIndex];
        if (myPlayer) {
          console.log('My player:', myPlayer);
          setMyUserId(myPlayer.id);
          myUserIdRef.current = myPlayer.id;
          // Store the correct backend userId
          localStorage.setItem('userId', myPlayer.id);
        } else {
          console.error('❌ Player at index', myPlayerIndex, 'not found in players array');
        }
      } else if (backendMyUserId) {
        // Fallback: use userId from backend
        console.log('Using myUserId from backend:', backendMyUserId);
        const myPlayer = players.find(p => p.id === backendMyUserId);
        if (myPlayer) {
          console.log('Found my player by userId:', myPlayer);
          setMyUserId(myPlayer.id);
          myUserIdRef.current = myPlayer.id;
          localStorage.setItem('userId', myPlayer.id);
        }
      } else {
        // Last resort: try to match by localStorage userId or username
        console.warn('No playerIndex or myUserId from backend, trying to match manually...');
        let currentMyUserId = myUserIdRef.current;
        let myPlayer = players.find(p => p.id === currentMyUserId);
        
        if (!myPlayer) {
          const sdkUser = authClient.isAuthenticated() ? authClient.getCurrentUser() : null;
          const usernameToMatch = sdkUser?.username || localStorage.getItem('username');
          
          if (usernameToMatch) {
            myPlayer = players.find(p => p.username === usernameToMatch);
            if (myPlayer) {
              console.log('Found user by username match:', myPlayer);
              currentMyUserId = myPlayer.id;
              setMyUserId(myPlayer.id);
              myUserIdRef.current = myPlayer.id;
              localStorage.setItem('userId', myPlayer.id);
            }
          }
        }
        
        if (!myPlayer && players.length > 0) {
          console.error('❌ Could not identify current user, using fallback');
          setMyUserId(players[0].id);
          myUserIdRef.current = players[0].id;
        }
      }
      
      console.log('Final myUserId:', myUserIdRef.current);
      console.log('Final players:', players);
      
      setPlayers(players);
      playersRef.current = players;
      setScores([0, 0]);
      setGameOver(null);
      setIsLoading(false);
      sessionStorage.setItem('inGame', roomId);
      
      // Handle staking when both players are ready
      if (sessionId && players.length === 2 && authClient.isAuthenticated()) {
        try {
          const user = authClient.getCurrentUser();
          
          if (user) {
            // Use user's balance or a minimum amount (whichever is smaller)
            // If balance is 0, skip staking but log it
            const stakeAmount = 100; // Default stake amount
            const userBalance = user.balance || 0;
            
            console.log('Staking check:', { 
              userBalance, 
              stakeAmount, 
              canStake: userBalance >= stakeAmount 
            });
            
            if (userBalance >= stakeAmount) {
              const gameId = 'rock-paper-scissors';
              await authClient.participate(gameId, sessionId, stakeAmount);
              console.log(`✅ Staked ${stakeAmount} for session ${sessionId}`);
            } else {
              console.warn(`⚠️ Insufficient balance to stake. Balance: ${userBalance}, Required: ${stakeAmount}. Game will continue without staking.`);
              // Game continues without staking - this is allowed for testing
            }
          } else {
            console.warn('⚠️ User not found, skipping stake');
          }
        } catch (error) {
          console.error('❌ Error staking:', error.message || error);
          // Continue with game even if staking fails (for testing purposes)
          console.log('Game will continue without staking');
        }
      } else {
        console.log('Staking skipped:', { 
          hasSessionId: !!sessionId, 
          playersCount: players.length, 
          isAuthenticated: authClient.isAuthenticated() 
        });
      }
    };

    const handleNewRound = ({ round }) => {
      console.log('New round:', round);
      setRound(round);
      setMyMove(null);
      setOpponentMove(null);
      setRoundResult(null);
      setTimer(ROUND_TIME / 1000);
      setPostRoundTimer(null);
    };

    const handleRoundResult = ({ winner, moves, scores, cooldownMs }) => {
      console.log('\n=== Round Result Received ===');
      console.log('Winner:', winner, 'Moves:', moves, 'Scores:', scores);
      
      const currentPlayers = playersRef.current;
      const currentMyUserId = myUserIdRef.current;
      console.log('Current userId:', currentMyUserId);
      console.log('Players array:', currentPlayers.map(p => ({ id: p.id, username: p.username })));
      
      const currentMyIndex = currentPlayers.findIndex((p) => p.id === currentMyUserId);
      console.log('My player index:', currentMyIndex);
      
      if (currentMyIndex === -1) {
        console.error('❌ Could not find current user in players array!');
        console.error('userId:', currentMyUserId);
        console.error('players:', currentPlayers);
        return;
      }
      
      const currentOpponentIndex = currentMyIndex === 0 ? 1 : 0;
      console.log('Opponent index:', currentOpponentIndex);
      console.log('My move (index', currentMyIndex, '):', moves[currentMyIndex]);
      console.log('Opponent move (index', currentOpponentIndex, '):', moves[currentOpponentIndex]);
      
      setScores(scores);
      setMyMove(moves[currentMyIndex]);
      setOpponentMove(moves[currentOpponentIndex]);
      
      // Determine round result message
      let resultMessage = '';
      if (winner === 'draw') {
        resultMessage = 'It\'s a Draw!';
      } else if (winner === `player${currentMyIndex + 1}`) {
        resultMessage = 'You Win this Round!';
      } else {
        resultMessage = 'You Lose this Round.';
      }
      
      console.log('Round result message:', resultMessage, '(winner was:', winner, ', my index:', currentMyIndex, ')');
      setRoundResult(resultMessage);

      // Start post-round countdown so UI shows next-round timer
      const seconds = Math.max(1, Math.ceil((cooldownMs ?? 3000) / 1000));
      setPostRoundTimer(seconds);
    };

    const handleGameOver = async ({ winner, winnerUsername, sessionId }) => {
      console.log('\n=== Game Over Event ===');
      console.log('Game over event received:', { winner, winnerUsername, sessionId });
      const currentMyUserId = myUserIdRef.current;
      console.log('Current user ID (backend):', currentMyUserId);
      console.log('Winner ID (backend):', winner);
      console.log('Winner username:', winnerUsername);
      
      // Compare backend user IDs (MongoDB ObjectIds)
      const isWinner = winner === currentMyUserId;
      console.log('Is current user winner?', isWinner);
      
      setGameOver(isWinner ? 'You Won the Game!' : 'You Lost the Game.');
      
      // Report winner to SDK if session ID exists
      // Only the winner should call declareWinner, and use SDK username, not game username
      console.log('Winner API check:', {
        hasSessionId: !!sessionId,
        isWinner,
        isAuthenticated: authClient.isAuthenticated()
      });
      
      if (sessionId && isWinner && authClient.isAuthenticated()) {
        try {
          const sdkUser = authClient.getCurrentUser();
          if (sdkUser && sdkUser.username) {
            // Use SDK username, not game username
            const sdkUsername = sdkUser.username;
            console.log('✅ Declaring winner with SDK username:', sdkUsername, '(game username was:', winnerUsername, ')');
            const gameId = 'rock-paper-scissors';
            await authClient.declareWinner(gameId, sessionId, sdkUsername);
            console.log('✅ Winner reported to SDK successfully with username:', sdkUsername);
          } else {
            console.error('❌ SDK user not found, cannot declare winner');
          }
        } catch (error) {
          console.error('❌ Error reporting winner to SDK:', error.message || error);
        }
      } else {
        if (!sessionId) {
          console.warn('⚠️ No sessionId provided, skipping declareWinner call');
        } else if (!isWinner) {
          console.log('ℹ️ Not the winner, skipping declareWinner call (only winner should call this)');
        } else if (!authClient.isAuthenticated()) {
          console.warn('⚠️ User not authenticated, skipping declareWinner call');
        }
      }
      
      sessionStorage.removeItem('inGame');
      sessionStorage.removeItem('sessionId');
    };
    
    const handleMoveConfirmed = () => {
      console.log('Move confirmed');
    };

    const handleOpponentLeft = () => {
      console.log('Opponent left');
      setGameOver('Your opponent disconnected. You win!');
      sessionStorage.removeItem('inGame');
      sessionStorage.removeItem('sessionId');
    };

    const handleError = ({ message }) => {
      console.error('Socket error:', message);
      alert(message);
      sessionStorage.removeItem('inGame');
      navigate('/');
    };

    socket.on('connect_error', handleConnectError);
    socket.on('game-start', handleGameStart);
    socket.on('new-round', handleNewRound);
    socket.on('round-result', handleRoundResult);
    socket.on('game-over', handleGameOver);
    socket.on('move-confirmed', handleMoveConfirmed);
    socket.on('opponent-left', handleOpponentLeft);
    socket.on('error', handleError);

    return () => {
      console.log('Cleaning up game room listeners');
      socket.off('connect_error', handleConnectError);
      socket.off('game-start', handleGameStart);
      socket.off('new-round', handleNewRound);
      socket.off('round-result', handleRoundResult);
      socket.off('game-over', handleGameOver);
      socket.off('opponent-left', handleOpponentLeft);
      socket.off('error', handleError);
      socket.off('move-confirmed', handleMoveConfirmed);
    };
  }, [socket, roomId, myUserId, navigate]);

  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((t) => t - 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [timer]);

  useEffect(() => {
    if (postRoundTimer && postRoundTimer > 0) {
      const interval = setInterval(() => {
        setPostRoundTimer((t) => (t ? t - 1 : null));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [postRoundTimer]);

  const handleMakeMove = (move) => {
    if (myMove === null && !gameOver && socket) {
      console.log('Making move:', move);
      setMyMove(move);
      socket.emit('make-move', { roomId, move });
    }
  };

  const getMoveIcon = (move) => {
    const iconClass = "text-7xl";
    if (move === 'rock') return <FaHandRock className={iconClass} />;
    if (move === 'paper') return <FaHandPaper className={iconClass} />;
    if (move === 'scissors') return <FaHandScissors className={iconClass} />;
    return <div className="w-[70px] h-[70px] border-4 border-surface-dark border-dashed rounded-full"></div>;
  };

  if (!myUserId || !socket) {
    return (
       <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
         <div className="text-center">
           <FaSpinner className="text-6xl text-accent-light mx-auto mb-6 animate-spin" />
           <h1 className="text-2xl md:text-3xl font-bold animate-pulse text-accent-light">Connecting to game...</h1>
           <p className="text-slate-400 mt-4">Please wait while we set up your game session</p>
         </div>
       </div>
    );
  }

  if (gameOver) {
    const isWin = gameOver.includes('Won');
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
        <div className="bg-surface-light rounded-3xl shadow-2xl p-8 md:p-12 max-w-md w-full text-center animate-fade-in">
          <div className={`mb-6 ${isWin ? 'text-yellow-400' : 'text-red-400'} animate-bounce`}>
            {isWin ? (
              <FaTrophy className="text-8xl mx-auto" />
            ) : (
              <FaTimesCircle className="text-8xl mx-auto" />
            )}
          </div>
          <h1 className={`text-4xl md:text-5xl font-bold mb-2 ${isWin ? 'text-yellow-400' : 'text-red-400'}`}>
            {isWin ? 'Victory!' : 'Game Over'}
          </h1>
          <p className="text-xl md:text-2xl text-slate-300 mb-8">
            {gameOver}
          </p>
          <div className="mb-6 p-4 bg-surface-medium rounded-xl">
            <div className="text-sm text-slate-400 mb-2">Final Score</div>
            <div className="flex justify-center items-center gap-6 text-3xl font-bold">
              <div className="text-player">
                {players[myPlayerIndex]?.username || 'You'}: {scores[myPlayerIndex]}
              </div>
              <span className="text-slate-500">-</span>
              <div className="text-opponent">
                {players[opponentPlayerIndex]?.username || 'Opponent'}: {scores[opponentPlayerIndex]}
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              sessionStorage.removeItem('inGame');
              navigate('/');
            }}
            className="w-full px-8 py-4 text-xl font-semibold text-white bg-gradient-to-r from-accent to-accent-light rounded-xl 
                     hover:from-accent-dark hover:to-accent transition-all duration-300 shadow-lg hover:shadow-xl 
                     transform hover:scale-105 active:scale-95"
          >
            Back to Lobby
          </button>
        </div>
      </div>
    );
  }
  
  // Show loading or waiting for opponent
  if (isLoading || players.length < 2) {
    const inviteLink = typeof window !== 'undefined' 
      ? `${window.location.origin}/game/${roomId}`
      : `http://localhost:5173/game/${roomId}`;
      
    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
            <div className="bg-surface-light rounded-3xl shadow-2xl p-8 md:p-12 max-w-md w-full text-center">
              {isLoading ? (
                <>
                  <FaSpinner className="text-6xl text-accent-light mx-auto mb-6 animate-spin" />
                  <h1 className="text-3xl font-bold text-accent-light mb-4 animate-pulse">
                    Loading game...
                  </h1>
                </>
              ) : (
                <>
                  <div className="mb-6">
                    <div className="relative inline-block">
                      <FaHandRock className="text-8xl text-accent-light animate-bounce" />
                      <div className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full animate-ping"></div>
                    </div>
                  </div>
                  <h1 className="text-3xl font-bold text-accent-light mb-2">
                    Waiting for Opponent...
                  </h1>
                  <p className="text-slate-400 mb-6">Share this link to invite someone:</p>
                  <div className="relative">
                    <input 
                      type="text" 
                      readOnly 
                      value={inviteLink} 
                      className="p-3 pr-12 bg-surface-medium rounded-lg w-full text-center text-sm text-slate-300 border-2 border-surface-dark focus:border-accent transition-colors" 
                      onClick={(e) => {
                        e.currentTarget.select();
                        navigator.clipboard.writeText(inviteLink).then(() => {
                          const button = e.currentTarget.nextElementSibling;
                          if (button) {
                            const originalText = button.textContent;
                            button.textContent = 'Copied!';
                            button.classList.add('bg-green-500');
                            setTimeout(() => {
                              button.textContent = originalText;
                              button.classList.remove('bg-green-500');
                            }, 2000);
                          }
                        });
                      }}
                    />
                    <button
                      onClick={(e) => {
                        navigator.clipboard.writeText(inviteLink);
                        e.target.textContent = 'Copied!';
                        e.target.classList.add('bg-green-500');
                        setTimeout(() => {
                          e.target.textContent = 'Copy';
                          e.target.classList.remove('bg-green-500');
                        }, 2000);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-accent text-white text-xs rounded hover:bg-accent-dark transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                </>
              )}
            </div>
        </div>
    );
  }

  // Calculate timer progress for circular timer
  const timerProgress = (timer / (ROUND_TIME / 1000)) * 100;
  const radius = 50; // radius for the circle
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (timerProgress / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-between min-h-screen p-4 md:p-8 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      
      {/* Score Board */}
      <div className="w-full max-w-4xl p-6 bg-surface-light rounded-2xl shadow-2xl mb-4">
        <div className="flex justify-center mb-4">
          <span className="px-4 py-1 bg-accent/20 text-accent-light rounded-full text-sm font-semibold">
            Round {round}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <div className="text-center flex-1">
            <div className="text-sm md:text-base font-medium text-slate-400 mb-2">
              {players[myPlayerIndex]?.username || 'You'}
            </div>
            <div className="text-4xl md:text-6xl font-bold text-player">{scores[myPlayerIndex]}</div>
          </div>
          
          <div className="text-2xl md:text-4xl text-slate-500 font-bold mx-4">VS</div>

          <div className="text-center flex-1">
            <div className="text-sm md:text-base font-medium text-slate-400 mb-2">
              {players[opponentPlayerIndex]?.username || 'Opponent'}
            </div>
            <div className="text-4xl md:text-6xl font-bold text-opponent">{scores[opponentPlayerIndex]}</div>
          </div>
        </div>
      </div>

      {/* Timer / Round Result */}
      <div className="flex flex-col items-center my-6 md:my-8">
        {roundResult ? (
          <div className="text-center animate-fade-in">
            <h2 className={`text-3xl md:text-5xl font-bold mb-4 ${
              roundResult.includes('Win') ? 'text-green-400' : 
              roundResult.includes('Lose') ? 'text-red-400' : 
              'text-warning'
            } animate-bounce`}>
              {roundResult}
            </h2>
            {postRoundTimer !== null && (
              <div className="mt-4 text-xl md:text-2xl text-slate-300">
                Next round starting in <span className="font-bold text-accent-light">{postRoundTimer}s</span>
              </div>
            )}
          </div>
        ) : (
          <div className="relative w-32 h-32 md:w-40 md:h-40">
            {/* Circular Timer */}
            <svg className="transform -rotate-90 w-full h-full" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r={radius}
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                className="text-surface-medium"
              />
              <circle
                cx="60"
                cy="60"
                r={radius}
                stroke="currentColor"
                strokeWidth="8"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className={`text-accent-light transition-all duration-300 ${
                  timer <= 3 ? 'text-red-400 animate-pulse' : ''
                }`}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={`text-4xl md:text-6xl font-bold ${
                timer <= 3 ? 'text-red-400 animate-pulse' : 'text-accent-light'
              }`}>
                {timer}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Moves Display */}
      <div className="flex justify-around w-full max-w-4xl items-center mb-6 md:mb-8">
        <div className="flex flex-col items-center flex-1">
          <span className="text-sm md:text-xl mb-2 md:mb-4 text-slate-400 font-medium">Your Move</span>
          <div className={`text-player transition-all duration-300 ${
            myMove ? 'scale-110' : 'opacity-50'
          }`}>
            {getMoveIcon(myMove)}
          </div>
          {myMove && (
            <div className="mt-2 px-3 py-1 bg-player/20 text-player rounded-full text-xs md:text-sm font-semibold animate-fade-in">
              {myMove.toUpperCase()}
            </div>
          )}
        </div>
        <div className="mx-4 text-slate-500 text-2xl md:text-4xl">VS</div>
        <div className="flex flex-col items-center flex-1">
          <span className="text-sm md:text-xl mb-2 md:mb-4 text-slate-400 font-medium">Opponent's Move</span>
          <div className={`text-opponent transition-all duration-300 ${
            roundResult ? 'scale-110' : 'opacity-30'
          }`}>
            {roundResult ? getMoveIcon(opponentMove) : (
              <div className="relative">
                {getMoveIcon(null)}
                {!myMove && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-opponent border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>
            )}
          </div>
          {roundResult && opponentMove && (
            <div className="mt-2 px-3 py-1 bg-opponent/20 text-opponent rounded-full text-xs md:text-sm font-semibold animate-fade-in">
              {opponentMove.toUpperCase()}
            </div>
          )}
        </div>
      </div>

      {/* Move Selection Buttons */}
      <div className="flex flex-col items-center mt-auto mb-6 md:mb-8">
        {!myMove && !roundResult && (
          <p className="text-slate-400 mb-4 text-sm md:text-base animate-pulse">
            Choose your move
          </p>
        )}
        <div className="flex space-x-4 md:space-x-8">
          <button
            onClick={() => handleMakeMove('rock')}
            disabled={!!myMove || !!roundResult}
            className={`relative p-6 md:p-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full 
                     transition-all duration-200 shadow-lg hover:shadow-xl transform 
                     ${myMove === 'rock' ? 'scale-110 ring-4 ring-blue-300' : 'hover:scale-110 active:scale-95'}
                     disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100
                     ${!myMove && !roundResult ? 'hover:from-blue-400 hover:to-blue-500' : ''}`}
            title="Rock"
          >
            <FaHandRock size={40} className="text-white" />
            {myMove === 'rock' && (
              <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center animate-bounce">
                <span className="text-white text-xs font-bold">✓</span>
              </div>
            )}
          </button>
          <button
            onClick={() => handleMakeMove('paper')}
            disabled={!!myMove || !!roundResult}
            className={`relative p-6 md:p-8 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full 
                     transition-all duration-200 shadow-lg hover:shadow-xl transform
                     ${myMove === 'paper' ? 'scale-110 ring-4 ring-emerald-300' : 'hover:scale-110 active:scale-95'}
                     disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100
                     ${!myMove && !roundResult ? 'hover:from-emerald-400 hover:to-emerald-500' : ''}`}
            title="Paper"
          >
            <FaHandPaper size={40} className="text-white" />
            {myMove === 'paper' && (
              <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center animate-bounce">
                <span className="text-white text-xs font-bold">✓</span>
              </div>
            )}
          </button>
          <button
            onClick={() => handleMakeMove('scissors')}
            disabled={!!myMove || !!roundResult}
            className={`relative p-6 md:p-8 bg-gradient-to-br from-red-500 to-red-600 rounded-full 
                     transition-all duration-200 shadow-lg hover:shadow-xl transform
                     ${myMove === 'scissors' ? 'scale-110 ring-4 ring-red-300' : 'hover:scale-110 active:scale-95'}
                     disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100
                     ${!myMove && !roundResult ? 'hover:from-red-400 hover:to-red-500' : ''}`}
            title="Scissors"
          >
            <FaHandScissors size={40} className="text-white" />
            {myMove === 'scissors' && (
              <div className="absolute -top-2 -right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center animate-bounce">
                <span className="text-white text-xs font-bold">✓</span>
              </div>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default GameRoom;

