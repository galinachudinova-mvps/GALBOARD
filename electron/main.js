import { app, BrowserWindow, ipcMain, net, protocol } from 'electron'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const distPath = path.join(__dirname, '../dist')
const appDataPath = path.join(process.env.APPDATA ?? app.getPath('appData'), 'GALBOARD')
const dataPath = path.join(appDataPath, 'galboard-data.json')
const logPath = path.join(appDataPath, 'startup.log')
const iconPath = app.isPackaged
  ? path.join(process.resourcesPath, 'build', 'icon.ico')
  : path.join(__dirname, '../build/icon.ico')
const preloadPath = path.join(__dirname, 'preload.cjs')
let mainWindow = null
let dataPromise = null
let writeQueue = Promise.resolve()
let backupDay = null

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
])

app.setName('GALBOARD')
app.setPath('userData', appDataPath)

function registerAppProtocol() {
  protocol.handle('app', (request) => {
    const url = new URL(request.url)
    const requestedPath = decodeURIComponent(url.pathname)
    const relativePath = requestedPath === '/' ? 'index.html' : requestedPath.slice(1)
    const filePath = path.normalize(path.join(distPath, relativePath))

    if (filePath !== distPath && !filePath.startsWith(`${distPath}${path.sep}`)) {
      return new Response('Not found', { status: 404 })
    }

    return net.fetch(pathToFileURL(filePath).toString())
  })
}

function readData() {
  if (!dataPromise) {
    dataPromise = loadData().catch((error) => {
      dataPromise = null
      throw error
    })
  }
  return dataPromise
}

async function loadData() {
  try {
    const text = await fs.readFile(dataPath, 'utf8')
    const data = JSON.parse(text)

    return {
      boards: Array.isArray(data.boards) ? data.boards : [],
      blocks: Array.isArray(data.blocks) ? data.blocks : [],
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error
    }

    return { boards: [], blocks: [] }
  }
}

async function writeData(data) {
  await fs.mkdir(appDataPath, { recursive: true })
  const day = new Date().toISOString().slice(0, 10)
  if (backupDay !== day) {
    const backupPath = path.join(appDataPath, 'backups')
    await fs.mkdir(backupPath, { recursive: true })
    try {
      await fs.copyFile(dataPath, path.join(backupPath, `galboard-${day}.json`), 1)
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'EEXIST') throw error
    }
    backupDay = day
  }
  const temporaryPath = `${dataPath}.tmp`
  await fs.writeFile(temporaryPath, JSON.stringify(data), 'utf8')
  await fs.rename(temporaryPath, dataPath)
}

async function writeStartupLog(message) {
  await fs.mkdir(appDataPath, { recursive: true })
  await fs.appendFile(logPath, `${new Date().toISOString()} ${message}\n`, 'utf8')
}

function updateData(updater) {
  const operation = writeQueue.then(async () => {
    const current = await readData()
    const data = { boards: [...current.boards], blocks: [...current.blocks] }
    const result = updater(data)
    await writeData(data)
    dataPromise = Promise.resolve(data)
    return result
  })
  writeQueue = operation.catch(() => {})
  return operation
}

function registerDatabaseHandlers() {
  ipcMain.handle('galboard-db', async (_event, { action, payload } = {}) => {
    switch (action) {
      case 'init':
        await readData()
        return true

      case 'getBoards':
        return (await readData()).boards

      case 'createBoard':
        return updateData((data) => {
          const now = Date.now()
          const board = {
            id: randomUUID(),
            name: payload.name,
            createdAt: now,
            updatedAt: now,
            offset: { x: 0, y: 0 },
          }

          data.boards.push(board)
          return board
        })

      case 'updateBoard':
        return updateData((data) => {
          const board = { ...payload.board, updatedAt: Date.now() }
          data.boards = data.boards.map((item) =>
            item.id === board.id ? board : item
          )
          return board
        })

      case 'deleteBoard':
        return updateData((data) => {
          data.boards = data.boards.filter((board) => board.id !== payload.boardId)
          data.blocks = data.blocks.filter((block) => block.boardId !== payload.boardId)
          return true
        })

      case 'getBlocks':
        return (await readData()).blocks.filter(
          (block) => block.boardId === payload.boardId
        )

      case 'createBlock':
        return updateData((data) => {
          const now = Date.now()
          const block = {
            ...payload.block,
            createdAt: payload.block.createdAt ?? now,
            updatedAt: payload.block.updatedAt ?? now,
          }

          data.blocks.push(block)
          return block
        })

      case 'updateBlock':
        return updateData((data) => {
          const block = { ...payload.block, updatedAt: Date.now() }
          data.blocks = data.blocks.map((item) =>
            item.id === block.id ? block : item
          )
          return block
        })

      case 'updateBlocks':
        return updateData((data) => {
          const now = Date.now()
          const updates = new Map(
            payload.blocks.map((block) => [
              block.id,
              { ...block, updatedAt: now },
            ])
          )

          data.blocks = data.blocks.map((block) => updates.get(block.id) ?? block)
          return true
        })

      case 'deleteBlocks':
        return updateData((data) => {
          const deleting = new Set(payload.blockIds)
          data.blocks = data.blocks.filter((block) => !deleting.has(block.id))
          return true
        })

      case 'clearBoard':
        return updateData((data) => {
          data.blocks = data.blocks.filter((block) => block.boardId !== payload.boardId)
          return true
        })

      default:
        throw new Error(`Unknown database action: ${action}`)
    }
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'GALBOARD',
    icon: iconPath,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#111111',
      symbolColor: '#f5f5f5',
      height: 32,
    },
    backgroundColor: '#111827',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.loadURL('app://galboard/index.html')
  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(() => {
  void writeStartupLog('GALBOARD startup').catch(console.error)
  registerAppProtocol()
  registerDatabaseHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
