# Rock Paper Scissors - MERN Stack

A real-time multiplayer Rock Paper Scissors game built with the MERN stack (MongoDB, Express, React, Node.js) and Socket.io.

## Features

- 🔐 User authentication (Signup/Login)
- 🎮 Real-time multiplayer gameplay
- 🎯 Random matchmaking
- 🏠 Private room creation
- 📊 Round-by-round scoring
- 🏆 First to 2 wins wins the game
- ⏱️ 8-second round timer
- 💾 Game history saved to MongoDB

## Tech Stack

### Backend
- **Node.js** with Express
- **MongoDB** with Mongoose
- **Socket.io** for real-time communication
- **JWT** for authentication
- **bcryptjs** for password hashing

### Frontend
- **React** with Vite
- **React Router** for navigation
- **Socket.io Client** for real-time communication
- **Tailwind CSS** for styling
- **React Icons** for icons

## Project Structure

```
Game/
├── backend/
│   ├── models/
│   │   ├── User.js
│   │   └── Game.js
│   ├── routes/
│   │   └── auth.js
│   ├── server.js
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Login.jsx
    │   │   ├── Signup.jsx
    │   │   ├── GameSelection.jsx
    │   │   ├── Home.jsx
    │   │   └── GameRoom.jsx
    │   ├── lib/
    │   │   └── socket.js
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── package.json
    └── vite.config.js
```

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (local or MongoDB Atlas)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd Game/backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the backend directory:
```env
PORT=4000
MONGO_URI=mongodb://localhost:27017/rock-paper-scissors
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
CLIENT_URL=http://localhost:5173
```

4. Start the backend server:
```bash
npm run dev
```

The backend server will run on `http://localhost:4000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd Game/frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## How to Play

1. **Sign Up/Login**: Create an account or log in with existing credentials
2. **Choose Game**: Navigate to the game selection page
3. **Main Lobby**: Choose between:
   - **Find Random Match**: Get matched with a random opponent
   - **Create Private Room**: Create a room and share the link with a friend
4. **Play**: Make your move (Rock, Paper, or Scissors) within 8 seconds
5. **Win**: First player to win 2 rounds wins the game!

## Game Rules

- Each round lasts 8 seconds
- Players must make their move within the time limit
- If a player doesn't make a move, they lose that round
- First to 2 wins wins the game
- Rock beats Scissors, Scissors beats Paper, Paper beats Rock

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Create a new user account
- `POST /api/auth/login` - Login and get JWT token

## Socket Events

### Client to Server
- `create-room` - Create a private game room
- `join-room` - Join a private game room
- `find-random-match` - Find a random opponent
- `make-move` - Submit a move (rock, paper, or scissors)

### Server to Client
- `room-created` - Room created successfully
- `match-found` - Random match found
- `waiting-for-match` - Waiting for opponent
- `game-start` - Game started
- `new-round` - New round started
- `round-result` - Round result with scores
- `game-over` - Game finished with winner
- `opponent-left` - Opponent disconnected
- `error` - Error occurred

## Environment Variables

### Backend `.env`
- `PORT` - Server port (default: 4000)
- `MONGO_URI` - MongoDB connection string
- `JWT_SECRET` - Secret key for JWT tokens
- `CLIENT_URL` - Frontend URL for CORS

## License

ISC

