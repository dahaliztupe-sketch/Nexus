const { app, BrowserWindow } = require('electron');
const WebSocket = require('ws');
const ThermalPrinter = require('node-thermal-printer').printer;
const Types = require('node-thermal-printer').types;

const wss = new WebSocket.Server({ port: 8888 });

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    const data = JSON.parse(message);
    if (data.type === 'PRINT') {
      print(data.content);
    }
  });
});

function print(content) {
  let printer = new ThermalPrinter({
    type: Types.EPSON,
    interface: 'printer:USB',
  });
  printer.println(content);
  printer.cut();
  printer.execute();
}

app.on('ready', () => {
  console.log('Printer bridge running on port 8888');
});
