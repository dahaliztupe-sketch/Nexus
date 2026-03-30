export const checkLocalStorageSpace = (): number => {
  let total = 0;
  for (const key in localStorage) {
    if (localStorage.hasOwnProperty(key)) {
      total += (localStorage[key].length + key.length) * 2;
    }
  }
  // Assuming 5MB limit for localStorage as a safe estimate
  const limit = 5 * 1024 * 1024;
  return (total / limit) * 100;
};

export const cleanupLocalStorage = () => {
  const usage = checkLocalStorageSpace();
  if (usage > 80) {
    console.warn('LocalStorage usage > 80%, cleaning up...');
    for (const key in localStorage) {
      if (key.startsWith('firestore/')) {
        localStorage.removeItem(key);
      }
    }
  }
};
