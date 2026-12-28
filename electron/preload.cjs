const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('galboardDesktopDb', {
  request(action, payload = {}) {
    return ipcRenderer.invoke('galboard-db', { action, payload })
  },
})
