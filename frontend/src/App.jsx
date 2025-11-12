import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import Signup from './components/Signup';
import GameSelection from './components/GameSelection';
import Home from './components/Home';
import GameRoom from './components/GameRoom';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/game-selection" element={<GameSelection />} />
        <Route path="/" element={<Home />} />
        <Route path="/game/:roomId" element={<GameRoom />} />
        <Route path="*" element={<Navigate to="/game-selection" replace />} />
      </Routes>
    </Router>
  );
}

export default App;

