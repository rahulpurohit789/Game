# SDK Integration Guide

This document explains how the 3x-auth-sdk is integrated into the Rock Paper Scissors game.

## Flow Overview

### 1. User Login (Game Selection)
- When user clicks "Rock Paper Scissors" in GameSelection component
- SDK login modal is shown via `authClient.login()`
- User authenticates through SDK
- User is redirected to main lobby

### 2. Find Random Match Flow

1. **User clicks "Find Random Match"**
   - Frontend calls `authClient.createSession('rock-paper-scissors')`
   - SDK creates a session and returns `sessionId`
   - Frontend stores `sessionId` in sessionStorage
   - Frontend sends `sessionId` to backend via socket `find-random-match` event

2. **Backend Matching**
   - Backend stores player's `sessionId` in matching queue
   - When two players are matched:
     - Backend uses **first player's sessionId** as the game sessionId
     - Both players receive the **same sessionId** in `match-found` event
   - Backend stores sessionId in game object

3. **Game Start**
   - Both players navigate to game room
   - Backend sends `game-start` event with `sessionId` to both players
   - Each player calls `authClient.participate(gameId, sessionId, amount)` with the **same sessionId**
   - Both players participate in the same session

4. **Game End**
   - When game ends, backend sends `game-over` event with winner info and `sessionId`
   - Winner (or both players) calls `authClient.declareWinner(gameId, sessionId, winnerUsername)`
   - SDK reports winner to backend API

## Important Notes

- **Shared SessionId**: When two players are matched, they both use the same `sessionId` (from the first player in the queue)
- **Participate API**: Both players call `participate()` with the shared `sessionId` when game starts
- **Winner API**: Winner is declared using the shared `sessionId` when game ends

## Session ID Flow

```
Player 1: createSession() → sessionId1
Player 2: createSession() → sessionId2

Backend matches them:
  → Uses sessionId1 as game sessionId
  → Sends sessionId1 to both players

Both players:
  → participate(gameId, sessionId1, amount)
  → declareWinner(gameId, sessionId1, winnerUsername)
```

## Environment Variables

Frontend needs:
- `VITE_API_URL` - SDK API URL (default: http://localhost:3000)
- `VITE_API_KEY` - SDK API Key (default: test-api-key-123)

## SDK Methods Used

1. `authClient.login()` - Show login modal and authenticate
2. `authClient.isAuthenticated()` - Check if user is logged in
3. `authClient.getCurrentUser()` - Get current user info
4. `authClient.createSession(gameId)` - Create game session
5. `authClient.participate(gameId, sessionId, amount)` - Lock stake amount
6. `authClient.declareWinner(gameId, sessionId, winnerUsername)` - Report winner
7. `authClient.logout()` - Logout user

