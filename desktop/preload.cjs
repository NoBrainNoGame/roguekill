const { contextBridge, ipcRenderer } = require("electron")

const steamAvailable = process.argv.includes("--rk-steam=1")

contextBridge.exposeInMainWorld("rkDesktop", {
  platform: process.platform,
  openExternal: (url) => ipcRenderer.send("rk:open-external", url),
  steam: {
    available: steamAvailable,
    unlock: (ids) => {
      if (steamAvailable && Array.isArray(ids) && ids.length > 0) {
        ipcRenderer.send("rk:steam-unlock", ids)
      }
    },
  },
})
