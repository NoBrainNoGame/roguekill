const { app, BrowserWindow, ipcMain, screen, shell } = require("electron")
const path = require("node:path")
const { initSteam } = require("./steam.cjs")

const steam = initSteam()

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
  process.exit(0)
}

let mainWindow = null

function createWindow() {
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize
  const height = Math.max(640, Math.min(960, Math.floor(sh * 0.9)))
  const width = Math.max(380, Math.min(Math.floor(sw * 0.9), Math.round((height * 9) / 16)))

  const win = new BrowserWindow({
    width,
    height,
    minWidth: 360,
    minHeight: 600,
    backgroundColor: "#07070b",
    title: "RogueKill",
    autoHideMenuBar: true,
    useContentSize: true,
    icon: path.join(__dirname, "web", "icons", "icon-512.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: [`--rk-steam=${steam.available ? "1" : "0"}`],
    },
  })

  win.setMenuBarVisibility(false)

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url)
    return { action: "deny" }
  })

  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return
    if (input.key === "F11" || (input.alt && input.key === "Enter")) {
      event.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })

  if (process.env.RK_DEV_URL) {
    win.loadURL(process.env.RK_DEV_URL)
  } else {
    win.loadFile(path.join(__dirname, "web", "index.html"))
  }

  mainWindow = win
}

ipcMain.on("rk:steam-unlock", (_event, ids) => {
  if (steam.available) steam.unlock(ids)
})

ipcMain.on("rk:open-external", (_event, url) => {
  if (typeof url === "string" && /^https:\/\//.test(url)) shell.openExternal(url)
})

app.on("second-instance", () => {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
})

app.whenReady().then(() => {
  createWindow()
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit()
})
