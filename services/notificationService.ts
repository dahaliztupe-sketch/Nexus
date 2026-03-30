export const requestNotificationPermission = async (): Promise<boolean> => {
  if (!('Notification' in window)) {
    console.warn('This browser does not support desktop notification');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
};

export const scheduleReminder = (
  title: string,
  body: string,
  scheduledTime: string | Date
) => {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }

  const timeUntil = new Date(scheduledTime).getTime() - new Date().getTime();
  
  if (timeUntil > 0) {
    // For phase 1, we use setTimeout. In a real app, this would be a Service Worker.
    setTimeout(() => {
      new Notification(title, {
        body,
        icon: '/favicon.ico',
        requireInteraction: true,
      });
    }, timeUntil);
  }
};
