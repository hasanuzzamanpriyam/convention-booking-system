import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { socketService } from '@services/socket';
import { useAuth } from '@hooks/useAuth';

interface SocketContextType {
  isConnected: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [isConnected, setIsConnected] = useState(false);

  const connect = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      await socketService.connect();
      setIsConnected(true);
    } catch (err) {
      console.error('Socket connection failed:', err);
    }
  }, [isAuthenticated]);

  const disconnect = useCallback(() => {
    socketService.disconnect();
    setIsConnected(false);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      connect();
    } else {
      disconnect();
    }
    return () => disconnect();
  }, [isAuthenticated, connect, disconnect]);

  useEffect(() => {
    if (!isConnected) return;
    const unsub = socketService.on('connect', () => setIsConnected(true));
    const unsub2 = socketService.on('disconnect', () => setIsConnected(false));
    return () => { unsub(); unsub2(); };
  }, [isConnected]);

  return (
    <SocketContext.Provider value={{ isConnected, connect, disconnect }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within SocketProvider');
  return context;
}