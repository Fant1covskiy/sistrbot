import { useEffect, useState, useCallback, useRef } from 'react';

export function useTelegram() {
  const [isAvailable, setIsAvailable] = useState(false);
  const [user, setUser] = useState(null);
  const [initData, setInitData] = useState('');
  const [themeParams, setThemeParams] = useState({});

  const mainButtonCallbackRef = useRef(null);
  const backButtonCallbackRef = useRef(null);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg && tg.initData) {
      setIsAvailable(true);
      setInitData(tg.initData);
      setUser(tg.initDataUnsafe?.user || null);
      setThemeParams(tg.themeParams || {});
      tg.ready();
      tg.expand();
    } else {
      // Running in standard browser / development mode
      setIsAvailable(false);
      setInitData(localStorage.getItem('dev_initData') || '');
      setUser({
        id: 123456789,
        first_name: 'Ержан',
        username: 'yerzhan_kz'
      });
    }
  }, []);

  // Haptic Feedback API
  const haptics = {
    light: useCallback(() => {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light');
    }, []),
    medium: useCallback(() => {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('medium');
    }, []),
    selection: useCallback(() => {
      window.Telegram?.WebApp?.HapticFeedback?.selectionChanged();
    }, []),
    success: useCallback(() => {
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success');
    }, []),
    error: useCallback(() => {
      window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('error');
    }, [])
  };

  // MainButton manager
  const showMainButton = useCallback((text, onClick, isProgress = false) => {
    const tg = window.Telegram?.WebApp;
    if (tg?.MainButton) {
      if (mainButtonCallbackRef.current) {
        tg.MainButton.offClick(mainButtonCallbackRef.current);
      }
      mainButtonCallbackRef.current = onClick;
      tg.MainButton.setText(text);
      if (isProgress) {
        tg.MainButton.showProgress();
      } else {
        tg.MainButton.hideProgress();
      }
      tg.MainButton.onClick(onClick);
      tg.MainButton.show();
    }
  }, []);

  const hideMainButton = useCallback(() => {
    const tg = window.Telegram?.WebApp;
    if (tg?.MainButton) {
      if (mainButtonCallbackRef.current) {
        tg.MainButton.offClick(mainButtonCallbackRef.current);
        mainButtonCallbackRef.current = null;
      }
      tg.MainButton.hide();
    }
  }, []);

  // BackButton manager
  const showBackButton = useCallback((onClick) => {
    const tg = window.Telegram?.WebApp;
    if (tg?.BackButton) {
      if (backButtonCallbackRef.current) {
        tg.BackButton.offClick(backButtonCallbackRef.current);
      }
      backButtonCallbackRef.current = onClick;
      tg.BackButton.onClick(onClick);
      tg.BackButton.show();
    }
  }, []);

  const hideBackButton = useCallback(() => {
    const tg = window.Telegram?.WebApp;
    if (tg?.BackButton) {
      if (backButtonCallbackRef.current) {
        tg.BackButton.offClick(backButtonCallbackRef.current);
        backButtonCallbackRef.current = null;
      }
      tg.BackButton.hide();
    }
  }, []);

  const close = useCallback(() => {
    window.Telegram?.WebApp?.close();
  }, []);

  return {
    isAvailable,
    user,
    initData,
    themeParams,
    haptics,
    showMainButton,
    hideMainButton,
    showBackButton,
    hideBackButton,
    close,
    tg: window.Telegram?.WebApp
  };
}
