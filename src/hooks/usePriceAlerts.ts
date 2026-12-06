import { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PriceAlert, Stock } from '../types';

export type PriceAlertNotification = {
  ticker: string;
  price: number;
  condition: string;
};

export function usePriceAlerts(user: User | null, stocks: Stock[] = []) {
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [showAlerts, setShowAlerts] = useState<boolean>(false);
  const [preselectedTicker, setPreselectedTicker] = useState<string | null>(null);
  const [notification, setNotification] = useState<PriceAlertNotification | null>(null);
  const firedAlertIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user || !db) {
      setAlerts([]);
      firedAlertIdsRef.current.clear();
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'users', user.uid, 'priceAlerts'),
      (snap) => {
        setAlerts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PriceAlert)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/priceAlerts`);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Evaluate active price alerts against live stock quotes
  useEffect(() => {
    if (!alerts.length || !stocks.length) return;

    const priceByTicker = new Map(stocks.map((s) => [s.ticker.toUpperCase(), s.price]));
    for (const alert of alerts) {
      if (!alert.isActive || firedAlertIdsRef.current.has(alert.id)) continue;
      const livePrice = priceByTicker.get(alert.ticker.toUpperCase());
      if (livePrice === undefined) continue;

      const hit =
        (alert.condition === 'ABOVE' && livePrice >= alert.targetPrice) ||
        (alert.condition === 'BELOW' && livePrice <= alert.targetPrice);

      if (hit) {
        firedAlertIdsRef.current.add(alert.id);
        window.dispatchEvent(
          new CustomEvent<PriceAlertNotification>('price-alert', {
            detail: {
              ticker: alert.ticker,
              price: alert.targetPrice,
              condition: alert.condition,
            },
          })
        );
      }
    }
  }, [alerts, stocks]);

  useEffect(() => {
    let timerId: number | undefined;
    const handleAlert = (event: Event) => {
      const detail = (event as CustomEvent<PriceAlertNotification>).detail;
      if (!detail) return;
      setNotification(detail);
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => setNotification(null), 5000);
    };

    window.addEventListener('price-alert', handleAlert);
    return () => {
      window.removeEventListener('price-alert', handleAlert);
      if (timerId) window.clearTimeout(timerId);
    };
  }, []);

  const handleAddAlert = async (
    ticker: string,
    targetPrice: number,
    condition: 'ABOVE' | 'BELOW'
  ) => {
    if (!user || !db) return;
    try {
      await addDoc(collection(db, 'users', user.uid, 'priceAlerts'), {
        ticker,
        targetPrice,
        condition,
        isActive: true,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/priceAlerts`);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (!user || !db) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'priceAlerts', alertId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/priceAlerts/${alertId}`);
    }
  };

  const openAlertsForTicker = (ticker?: string) => {
    setPreselectedTicker(ticker || null);
    setShowAlerts(true);
  };

  const triggerToastNotification = (toast: PriceAlertNotification, timeoutMs: number = 3000) => {
    setNotification(toast);
    window.setTimeout(() => setNotification(null), timeoutMs);
  };

  return {
    alerts,
    showAlerts,
    setShowAlerts,
    preselectedTicker,
    openAlertsForTicker,
    notification,
    setNotification,
    handleAddAlert,
    handleDeleteAlert,
    triggerToastNotification,
  };
}
