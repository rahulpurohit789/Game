// client/lib/socket.js
import { io } from 'socket.io-client';

let socket = null;

export const getSocket = () => {
  if (socket?.connected) {
    return socket;
  }
  
  // Try to get token from localStorage (for backend JWT auth)
  // If using SDK only, we might need to handle this differently
  const token = localStorage.getItem('token');
  
  // If no token, try to create socket anyway - backend will handle auth
  // Note: Backend might need to be updated to work with SDK auth
  if (!token) {
    console.warn('No token found in localStorage. Socket connection may fail.');
    // Return null to prevent connection without auth
    return null;
  }
  
  // Disconnect old socket if it exists but isn't connected
  if (socket) {
    socket.disconnect();
  }
  
  socket = io('http://localhost:4000', { 
    auth: { token },
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5
  });
  
  socket.on('connect', () => {
    console.log('Socket connected:', socket.id);
  });
  
  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
  });
  
  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });
  
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

