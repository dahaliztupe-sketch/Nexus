const { app, BrowserWindow, Menu, Tray, nativeImage } = require('electron');
const path = require('path');
const isDev = require('electron-is-dev');

let mainWindow;
let tray;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
    icon: path.join(__dirname, 'assets/icon.png'),
    title: 'Nexus Pharmacy System',
    show: false,
  });

  // Load the Next.js app URL
  const startUrl = isDev 
    ? 'http://localhost:3000' 
    : process.env.APP_URL || 'https://ais-dev-y2jmyktxfuuu57q2iyr5bc-152637699957.europe-west1.run.app';

  mainWindow.loadURL(startUrl);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (isDev) {
      mainWindow.webContents.openDevTools();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Custom Menu
  const template = [
    {
      label: 'Nexus',
      submenu: [
        { label: 'عن النظام', role: 'about' },
        { type: 'separator' },
        { label: 'إغلاق', role: 'quit' }
      ]
    },
    {
      label: 'عرض',
      submenu: [
        { label: 'إعادة تحميل', role: 'reload' },
        { label: 'تكبير الشاشة', role: 'togglefullscreen' }
      ]
    }
  ];
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// System Tray
function createTray() {
  const icon = nativeImage.createEmpty(); // Placeholder
  tray = new Tray(icon);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'فتح Nexus', click: () => mainWindow.show() },
    { label: 'إغلاق', click: () => app.quit() }
  ]);
  tray.setToolTip('Nexus Pharmacy System');
  tray.setContextMenu(contextMenu);
}

app.on('ready', () => {
  createWindow();
  createTray();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// Auto-launch on startup (optional)
app.setLoginItemSettings({
  openAtLogin: true,
  path: app.getPath('exe'),
});
